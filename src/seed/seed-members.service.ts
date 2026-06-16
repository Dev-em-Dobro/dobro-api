import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '../config/env.service';
import { CurseducaService } from '../integrations/curseduca/curseduca.service';
import type {
  CurseducaGroupMember,
  CurseducaMember,
} from '../integrations/curseduca/curseduca.types';
import { PrismaService } from '../prisma/prisma.service';

export interface SeedMembersStats {
  membersFromList: number;
  membersFromGroups: number;
  groupsScanned: number;
  activeAfterFilter: number;
  resolvedWithCurseducaId: number;
  withoutCurseducaId: number;
  upserted: number;
  skippedMissingEmail: number;
  dryRun: boolean;
}

// Aluno consolidado (já normalizado por email) pronto para upsert.
interface ConsolidatedMember {
  email: string;
  name: string;
  curseducaId?: number;
  uuid?: string;
  createdAtCurseduca?: Date;
}

// A Curseduca usa diferentes "vocabulários" para indicar membro ativo
// em vários endpoints/relatórios. Tratamos ACTIVE e variações sinônimas
// como ativo. Tudo o que for inactive/blocked/cancelled/removed é
// descartado.
const ACTIVE_SITUATIONS = new Set(['ACTIVE', 'ACTIVATED', 'ATIVO']);

@Injectable()
export class SeedMembersService {
  private readonly logger = new Logger(SeedMembersService.name);

  constructor(
    private readonly curseduca: CurseducaService,
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  async run(): Promise<SeedMembersStats> {
    const dryRun = this.env.dryRun;
    this.logger.log(`Iniciando seed de alunos${dryRun ? ' (DRY_RUN)' : ''}`);

    const stats: SeedMembersStats = {
      membersFromList: 0,
      membersFromGroups: 0,
      groupsScanned: 0,
      activeAfterFilter: 0,
      resolvedWithCurseducaId: 0,
      withoutCurseducaId: 0,
      upserted: 0,
      skippedMissingEmail: 0,
      dryRun,
    };

    // 1) Lista completa via /members (traz nome + email + createdAt, mas
    //    o exemplo do swagger não retorna `id`).
    const rawMembers = await this.curseduca.listAllMembers();
    stats.membersFromList = rawMembers.length;
    this.logger.log(`Membros recebidos de /members: ${rawMembers.length}`);

    // 2) Cruzar com /groups/{id}/members para descobrir o id Curseduca e
    //    o uuid quando disponível.
    const idIndex = await this.collectIdIndexFromGroups(stats);

    // 3) Filtrar somente ativos. /members traz `situation` como string;
    //    quando o campo não vier preenchido em algum payload, aceitamos
    //    o registro (a Curseduca às vezes omite o campo em planos novos).
    const filtered = rawMembers.filter((m) => this.isActive(m));
    stats.activeAfterFilter = filtered.length;
    this.logger.log(`Ativos após filtro de situation: ${filtered.length}`);

    // 4) Consolidar (dedupe por email normalizado, juntando id/uuid).
    const consolidated = this.consolidate(filtered, idIndex, stats);
    this.logger.log(`Alunos consolidados prontos para upsert: ${consolidated.length}`);

    if (dryRun) {
      this.logSamples(consolidated);
      return stats;
    }

    for (const member of consolidated) {
      await this.upsertMember(member);
      stats.upserted += 1;
    }

    this.logger.log(
      `Seed de alunos finalizado — ativos=${stats.activeAfterFilter}, ` +
        `upserted=${stats.upserted}, comId=${stats.resolvedWithCurseducaId}, ` +
        `semId=${stats.withoutCurseducaId}`,
    );
    return stats;
  }

  private async collectIdIndexFromGroups(
    stats: SeedMembersStats,
  ): Promise<Map<string, CurseducaGroupMember>> {
    const groups = await this.curseduca.listAllGroups();
    stats.groupsScanned = groups.length;
    this.logger.log(`Grupos a varrer: ${groups.length}`);

    const index = new Map<string, CurseducaGroupMember>();

    for (const group of groups) {
      try {
        const groupMembers = await this.curseduca.listMembersOfGroup(group.id);
        stats.membersFromGroups += groupMembers.length;
        for (const gm of groupMembers) {
          const email = this.normalizeEmail(gm.email);
          if (!email) continue;
          // Primeiro grupo "ganha". Como o id Curseduca é estável por
          // membro, qualquer entrada serve para enriquecer.
          if (!index.has(email)) {
            index.set(email, gm);
          }
        }
      } catch (error) {
        this.logger.warn(
          `Falha ao varrer membros do grupo ${group.id} (${group.name}): ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    this.logger.log(
      `Índice de id Curseduca montado: ${index.size} emails únicos a partir de ${stats.membersFromGroups} associações`,
    );
    return index;
  }

  private consolidate(
    members: CurseducaMember[],
    idIndex: Map<string, CurseducaGroupMember>,
    stats: SeedMembersStats,
  ): ConsolidatedMember[] {
    const byEmail = new Map<string, ConsolidatedMember>();

    for (const m of members) {
      const email = this.normalizeEmail(m.email);
      if (!email) {
        stats.skippedMissingEmail += 1;
        continue;
      }

      const enriched = idIndex.get(email);
      const existing = byEmail.get(email);
      const consolidated: ConsolidatedMember = {
        email,
        name: (m.name ?? existing?.name ?? '').trim(),
        curseducaId: m.id ?? enriched?.id ?? existing?.curseducaId,
        uuid: m.uuid ?? enriched?.uuid ?? existing?.uuid,
        createdAtCurseduca: m.createdAt
          ? new Date(m.createdAt)
          : existing?.createdAtCurseduca,
      };

      byEmail.set(email, consolidated);
    }

    // Importante: NÃO incluímos emails que só aparecem em /groups/{id}/members
    // sem terem passado pelo filtro de ATIVOS de /members. Alunos
    // INACTIVE/BLOCKED costumam continuar listados em grupos antigos, e
    // adicioná-los aqui burlaria o filtro acima. /members é a única
    // fonte de verdade para o `situation`.

    const list = Array.from(byEmail.values()).filter((c) => c.name.length > 0);
    for (const c of list) {
      if (c.curseducaId) stats.resolvedWithCurseducaId += 1;
      else stats.withoutCurseducaId += 1;
    }
    return list;
  }

  private async upsertMember(member: ConsolidatedMember): Promise<void> {
    const data = {
      name: member.name,
      curseducaId: member.curseducaId,
      uuid: member.uuid,
      createdAtCurseduca: member.createdAtCurseduca ?? null,
    };

    await this.prisma.member.upsert({
      where: { email: member.email },
      create: { email: member.email, ...data },
      update: data,
    });
  }

  private isActive(member: CurseducaMember): boolean {
    if (!member.situation) {
      // Sem campo situation: aceitamos para não perder ativos legítimos.
      return true;
    }
    return ACTIVE_SITUATIONS.has(String(member.situation).toUpperCase());
  }

  private normalizeEmail(email: string | undefined | null): string {
    if (!email) return '';
    return email.trim().toLowerCase();
  }

  private logSamples(list: ConsolidatedMember[]): void {
    const sampleSize = Math.min(5, list.length);
    if (sampleSize === 0) {
      this.logger.warn('Nenhum aluno consolidado para amostra (DRY_RUN).');
      return;
    }
    this.logger.log(`Amostra (${sampleSize} de ${list.length}):`);
    for (const m of list.slice(0, sampleSize)) {
      this.logger.log(
        `  - ${m.email} | ${m.name} | curseducaId=${m.curseducaId ?? '-'} | ` +
          `createdAt=${m.createdAtCurseduca?.toISOString() ?? '-'}`,
      );
    }
  }
}
