import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Injectable, Logger } from '@nestjs/common';

import { resolveProductAccess } from '../common/access/access.rules';
import { CurseducaService } from '../integrations/curseduca/curseduca.service';
import { PrismaService } from '../prisma/prisma.service';

import { AccessByProduct, compareAccess, expectedAccess, toCsv } from './audit-access.rules';
import { CurseducaAccessLoader } from './curseduca-access.loader';
import { coursesOfGroup, describeGroup } from './seed-products.service';

const REPORTS_DIR = 'reports';

/** Compara os acessos da dobro-api com os da Curseduca. Só lê, não corrige nada. */
@Injectable()
export class AuditAccessService {
  private readonly logger = new Logger(AuditAccessService.name);

  constructor(
    private readonly loader: CurseducaAccessLoader,
    private readonly curseduca: CurseducaService,
    private readonly prisma: PrismaService,
  ) {}

  async run() {
    const [snapshot, contents, products] = await Promise.all([
      this.loader.load(),
      this.curseduca.listAllContents(),
      this.prisma.product.findMany({
        include: {
          externalRefs: { where: { source: 'CURSEDUCA' } },
          courses: { include: { course: { select: { slug: true } } } },
        },
      }),
    ]);
    if (snapshot.failedGroups.length > 0) {
      const names = snapshot.failedGroups.map(describeGroup).join(', ');
      throw new Error(`Relatório não gerado: não foi possível ler as turmas ${names}`);
    }

    const productsByGroup = new Map<string, string[]>();
    const coursesByProduct = new Map<string, string[]>();
    for (const product of products) {
      coursesByProduct.set(
        product.slug,
        product.courses.map(({ course }) => course.slug ?? ''),
      );
      for (const { externalId } of product.externalRefs) {
        productsByGroup.set(externalId, [...(productsByGroup.get(externalId) ?? []), product.slug]);
      }
    }

    const expected = expectedAccess(snapshot, productsByGroup);
    const divergences = compareAccess(expected, await this.actualAccess());

    const groups = snapshot.groups.map(({ group, links }) => {
      const slugs = productsByGroup.get(String(group.id)) ?? [];
      const here = new Set(slugs.flatMap((slug) => coursesByProduct.get(slug) ?? []));
      const there = coursesOfGroup(contents, group.id);
      return {
        turma: group.id,
        nome: group.name.trim(),
        com_acesso: links.filter((link) => link.hasAccess).length,
        produtos: slugs.join(' ') || 'SEM PRODUTO',
        cursos_que_perderia: there.filter((slug) => !here.has(slug)).join(' '),
        cursos_que_ganharia: [...here].filter((slug) => !there.includes(slug)).join(' '),
      };
    });

    const count = (type: string) => divergences.filter((d) => d.type === type).length;
    const summary = {
      alunosComAcessoNaCurseduca: expected.size,
      // Só têm turmas fora do catálogo. Não aparecem em faltaAcesso.
      alunosSemNenhumProduto: [...expected.values()].filter((p) => p.size === 0).length,
      faltaAcesso: count('FALTA_ACESSO'),
      acessoAMais: count('ACESSO_A_MAIS'),
      dataDiferente: count('DATA_DIFERENTE'),
      turmasSemProduto: groups.filter((g) => g.produtos === 'SEM PRODUTO').length,
      turmasQuePerderiamCursos: groups.filter((g) => g.cursos_que_perderia).length,
      turmasQueGanhariamCursos: groups.filter((g) => g.cursos_que_ganharia).length,
    };

    await mkdir(REPORTS_DIR, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const files = [
      [
        `acessos-${stamp}.csv`,
        toCsv(divergences, ['type', 'email', 'product', 'curseduca', 'dobro', 'groups']),
      ],
      [
        `turmas-${stamp}.csv`,
        toCsv(groups, [
          'turma',
          'nome',
          'com_acesso',
          'produtos',
          'cursos_que_perderia',
          'cursos_que_ganharia',
        ]),
      ],
    ];
    for (const [name, content] of files) {
      const path = join(REPORTS_DIR, name);
      await writeFile(path, content, 'utf8');
      this.logger.log(`Relatório salvo em ${path}`);
    }
    return summary;
  }

  /** Acessos daqui que vieram da Curseduca. Compras da Hubla etc. não são divergência. */
  private async actualAccess(): Promise<Map<string, AccessByProduct>> {
    const members = await this.prisma.member.findMany({
      select: {
        email: true,
        status: true,
        accessGrants: {
          where: { source: 'CURSEDUCA' },
          include: { product: { select: { slug: true } } },
        },
      },
    });

    return new Map(
      members.map((member) => {
        const slugs = new Map(member.accessGrants.map((g) => [g.productId, g.product.slug]));
        const access = resolveProductAccess(member, member.accessGrants).map(
          ({ productId, expiresAt }) => [slugs.get(productId)!, { expiresAt }] as const,
        );
        return [member.email, new Map(access)];
      }),
    );
  }
}
