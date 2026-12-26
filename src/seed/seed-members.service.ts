import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '../config/env.service';
import type { AccessGrant, Member, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

import { HISTORY_REASON_PREFIX } from './history/history.types';
import { CurseducaAccessLoader, CurseducaAccessSnapshot } from './curseduca-access.loader';
import {
  consolidateMembers,
  CurseducaGrant,
  CurseducaMemberData,
  normalizeEmail,
  preferGrant,
  toGrant,
  toMemberStatus,
} from './curseduca-access.rules';

export interface SeedMembersStats {
  members: { received: number; skipped: number; created: number; updated: number };
  // Alunos cujo e-mail novo já pertence a outro cadastro. Precisam de análise.
  memberConflicts: number;
  groups: { read: number; failed: number; withoutProduct: number };
  grants: { created: number; updated: number; unchanged: number };
  // Vínculos com aluno que não veio em /members.
  linksWithoutMember: number;
  dryRun: boolean;
}

interface DesiredGrant extends CurseducaGrant {
  memberId: number;
  productId: number;
  externalId: string;
  plan: string | null;
}

const CREATE_BATCH = 1000;
// Igual ao tamanho padrão do pool de conexões do `pg`.
const UPDATE_CONCURRENCY = 10;

@Injectable()
export class SeedMembersService {
  private readonly logger = new Logger(SeedMembersService.name);

  constructor(
    private readonly loader: CurseducaAccessLoader,
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  async run(): Promise<SeedMembersStats> {
    const dryRun = this.env.dryRun;
    this.logger.log(`Iniciando seed de alunos e acessos${dryRun ? ' (DRY_RUN)' : ''}`);

    const snapshot = await this.loader.load();
    const { members, skipped } = consolidateMembers(snapshot.members);

    const stats: SeedMembersStats = {
      members: { received: snapshot.members.length, skipped, created: 0, updated: 0 },
      memberConflicts: 0,
      groups: {
        read: snapshot.groups.length,
        failed: snapshot.failedGroups.length,
        withoutProduct: 0,
      },
      grants: { created: 0, updated: 0, unchanged: 0 },
      linksWithoutMember: 0,
      dryRun,
    };

    await this.syncMembers(members, stats);
    await this.syncGrants(snapshot, stats);

    if (stats.groups.failed > 0) {
      // O que foi lido já está gravado. O erro faz o comando (e o cron) falhar
      // para que a falta dessas turmas não passe despercebida.
      throw new Error(
        `${stats.groups.failed} turma(s) não lida(s); rode de novo. Parcial: ${JSON.stringify(stats)}`,
      );
    }
    return stats;
  }

  private async syncMembers(incoming: CurseducaMemberData[], stats: SeedMembersStats) {
    const existing = await this.prisma.member.findMany();
    const byEmail = new Map(existing.map((m) => [m.email, m]));
    const byCurseducaId = new Map(
      existing.flatMap((m) => (m.curseducaId === null ? [] : [[m.curseducaId, m] as const])),
    );

    // Quem tem compra fora da Curseduca não pode ser bloqueado pela situação de lá.
    // O histórico não conta: é anterior, e o bloqueio pode ter vindo depois da compra.
    const otherAccess = new Set(
      (
        await this.prisma.accessGrant.findMany({
          where: {
            source: { not: 'CURSEDUCA' },
            status: 'ACTIVE',
            OR: [
              { statusReason: null },
              { NOT: { statusReason: { startsWith: HISTORY_REASON_PREFIX } } },
            ],
          },
          select: { memberId: true },
        })
      ).map((grant) => grant.memberId),
    );

    const toCreate: Prisma.MemberCreateManyInput[] = [];
    const toUpdate: { id: number; data: Prisma.MemberUpdateInput }[] = [];

    for (const member of incoming) {
      const sameEmail = byEmail.get(member.email);
      // O id vem primeiro: quem troca de e-mail na Curseduca continua sendo o mesmo aluno.
      const current =
        (member.curseducaId !== undefined && byCurseducaId.get(member.curseducaId)) || sameEmail;

      if (!current) {
        toCreate.push(member);
        continue;
      }
      if (sameEmail && sameEmail.id !== current.id) {
        stats.memberConflicts += 1;
        this.logger.warn(
          `Aluno id=${current.id} mudou para o e-mail do aluno id=${sameEmail.id}. Nada foi alterado.`,
        );
        continue;
      }
      const status = otherAccess.has(current.id) ? current.status : member.status;
      const data = memberChanges(current, { ...member, status });
      if (data) toUpdate.push({ id: current.id, data });
    }

    stats.members.created = toCreate.length;
    stats.members.updated = toUpdate.length;
    this.logger.log(`Alunos: ${toCreate.length} novos, ${toUpdate.length} alterados`);
    if (stats.dryRun) return;

    for (const data of chunk(toCreate, CREATE_BATCH)) {
      await this.prisma.member.createMany({ data });
    }
    await inParallel(toUpdate, ({ id, data }) =>
      this.prisma.member.update({ where: { id }, data }),
    );
  }

  private async syncGrants(snapshot: CurseducaAccessSnapshot, stats: SeedMembersStats) {
    const desired = await this.buildDesiredGrants(snapshot, stats);
    const existing = new Map(
      (await this.prisma.accessGrant.findMany({ where: { source: 'CURSEDUCA' } })).map((g) => [
        grantKey(g),
        g,
      ]),
    );

    const toCreate: Prisma.AccessGrantCreateManyInput[] = [];
    const toUpdate: { id: number; data: Prisma.AccessGrantUpdateInput }[] = [];

    for (const [key, grant] of desired) {
      const current = existing.get(key);
      if (!current) {
        toCreate.push({ ...grant, source: 'CURSEDUCA' });
      } else {
        const data = grantChanges(current, grant);
        if (data) toUpdate.push({ id: current.id, data });
        else stats.grants.unchanged += 1;
      }
    }

    stats.grants.created = toCreate.length;
    stats.grants.updated = toUpdate.length;
    this.logger.log(`Acessos: ${toCreate.length} novos, ${toUpdate.length} alterados`);
    if (stats.dryRun) return;

    for (const data of chunk(toCreate, CREATE_BATCH)) {
      await this.prisma.accessGrant.createMany({ data });
    }
    await inParallel(toUpdate, ({ id, data }) =>
      this.prisma.accessGrant.update({ where: { id }, data }),
    );
  }

  private async buildDesiredGrants(
    snapshot: CurseducaAccessSnapshot,
    stats: SeedMembersStats,
  ): Promise<Map<string, DesiredGrant>> {
    const now = new Date();
    const refs = await this.prisma.productExternalRef.findMany({ where: { source: 'CURSEDUCA' } });
    const findMemberId = await this.memberFinder(snapshot);
    const desired = new Map<string, DesiredGrant>();
    const activeIds = new Set(
      snapshot.members.filter((m) => toMemberStatus(m.situation) === 'ACTIVE').map((m) => m.id),
    );

    for (const { group, links } of snapshot.groups) {
      const externalId = String(group.id);
      const targets = refs.filter((ref) => ref.externalId === externalId);
      if (targets.length === 0) {
        stats.groups.withoutProduct += 1;
        this.logger.warn(
          `Turma ${group.id} (${group.name}) sem produto: ${links.length} vínculo(s) ignorado(s)`,
        );
        continue;
      }

      for (const link of links) {
        const memberId = findMemberId(link.id, link.email);
        if (memberId === undefined) {
          stats.linksWithoutMember += 1;
          continue;
        }
        const grant = toGrant(group, link, now, activeIds.has(link.id));
        for (const { productId, plan } of targets) {
          const next = { ...grant, memberId, productId, externalId, plan };
          const key = grantKey(next);
          const previous = desired.get(key);
          desired.set(key, previous ? { ...next, ...preferGrant(previous, grant) } : next);
        }
      }
    }
    return desired;
  }

  /** Acha o aluno local pelo id da Curseduca ou, se for conta repetida, pelo e-mail dela. */
  private async memberFinder(snapshot: CurseducaAccessSnapshot) {
    const local = await this.prisma.member.findMany({
      select: { id: true, email: true, curseducaId: true },
    });
    const byEmail = new Map(local.map((m) => [m.email, m.id]));
    const byCurseducaId = new Map(local.map((m) => [m.curseducaId, m.id]));
    const known = new Set(snapshot.members.map((m) => m.id));

    if (this.env.dryRun) {
      // Os alunos novos não foram gravados. Um id provisório (negativo) permite
      // contar os acessos que eles receberiam.
      consolidateMembers(snapshot.members).members.forEach((m, index) => {
        if (!byEmail.has(m.email)) byEmail.set(m.email, -(index + 1));
      });
    }

    return (curseducaId: number, email: string): number | undefined =>
      known.has(curseducaId)
        ? (byCurseducaId.get(curseducaId) ?? byEmail.get(normalizeEmail(email)))
        : undefined;
  }
}

function grantKey(g: Pick<AccessGrant, 'memberId' | 'productId' | 'externalId'>): string {
  return `${g.memberId}:${g.productId}:${g.externalId}`;
}

function memberChanges(
  current: Member,
  next: CurseducaMemberData,
): Prisma.MemberUpdateInput | undefined {
  const data = {
    email: next.email,
    name: next.name,
    status: next.status,
    curseducaId: next.curseducaId ?? current.curseducaId,
    uuid: next.uuid ?? current.uuid,
    createdAtCurseduca: next.createdAtCurseduca ?? current.createdAtCurseduca,
  };
  return differs(current, data) ? data : undefined;
}

function grantChanges(
  current: AccessGrant,
  next: DesiredGrant,
): Prisma.AccessGrantUpdateInput | undefined {
  // Suspenso por atraso na Hubla ou na TMB, o que a Curseduca não sabe.
  const overdue = current.status === 'SUSPENDED' && next.status === 'ACTIVE';
  const { status, statusReason } = overdue ? current : next;
  const data = {
    status,
    statusReason,
    startsAt: next.startsAt ?? current.startsAt,
    expiresAt: next.expiresAt,
    plan: next.plan,
  };
  if (!differs(current, data)) return undefined;
  if (current.status === status) return data;
  return { ...data, statusChangedAt: next.statusChangedAt ?? new Date() };
}

function differs<T extends object>(current: T, next: Partial<T>): boolean {
  return (Object.keys(next) as (keyof T)[]).some(
    (key) => comparable(current[key]) !== comparable(next[key]),
  );
}

function comparable(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

async function inParallel<T>(items: T[], run: (item: T) => Promise<unknown>): Promise<void> {
  for (const batch of chunk(items, UPDATE_CONCURRENCY)) await Promise.all(batch.map(run));
}
