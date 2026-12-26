import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '../config/env.service';
import { CurseducaService } from '../integrations/curseduca/curseduca.service';
import type { CurseducaContent, CurseducaGroup } from '../integrations/curseduca/curseduca.types';
import { PrismaService } from '../prisma/prisma.service';

import { showcaseSections, sortByShowcase } from './course-order.rules';
import { CatalogProduct, PRODUCT_CATALOG } from './products.catalog';

export interface SeedProductsStats {
  products: number;
  courses: number;
  groups: number;
  groupsOutsideCatalog: string[];
  // Cursos das turmas que não estão no banco, em geral por ainda não terem aulas.
  coursesNotImported: string[];
  // Cursos sem posição na vitrine da Curseduca: ficam no fim do produto.
  coursesOutsideShowcase: string[];
  dryRun: boolean;
}

@Injectable()
export class SeedProductsService {
  private readonly logger = new Logger(SeedProductsService.name);

  constructor(
    private readonly curseduca: CurseducaService,
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  async run(catalog: CatalogProduct[] = PRODUCT_CATALOG): Promise<SeedProductsStats> {
    const dryRun = this.env.dryRun;
    const [allContents, groups, showcase] = await Promise.all([
      this.curseduca.listAllContents(),
      this.curseduca.listAllGroups(),
      this.curseduca.getShowcase(),
    ]);
    const sections = showcaseSections(showcase);
    // Sem a vitrine, todos os produtos perderiam a ordem.
    if (sections.size === 0) throw new Error('A vitrine da Curseduca veio vazia');
    const contents = sortByShowcase(allContents, sections, (c) => c.id);
    const courseIds = new Map(
      (await this.prisma.course.findMany({ select: { id: true, slug: true } })).map((c) => [
        c.slug,
        c.id,
      ]),
    );

    // Resolve tudo antes de gravar: um erro no catálogo não deixa nada pela metade.
    const notImported = new Set<string>();
    const resolved = catalog.map((product) => ({
      product,
      courseIds: this.findCourseIds(product, contents, courseIds, notImported),
      refs: product.groups.map((id) => ({
        externalId: String(id),
        label: groups.find((g) => g.id === id)?.name ?? null,
      })),
    }));

    const inCatalog = new Set(catalog.flatMap((p) => p.groups));
    const sectionOf = new Map(
      contents.map((c) => [courseIds.get(c.slug), sections.get(c.id) ?? null]),
    );
    const linked = new Set(resolved.flatMap((r) => r.courseIds));
    const stats: SeedProductsStats = {
      products: resolved.length,
      courses: resolved.reduce((sum, r) => sum + r.courseIds.length, 0),
      groups: resolved.reduce((sum, r) => sum + r.refs.length, 0),
      groupsOutsideCatalog: groups.filter((g) => !inCatalog.has(g.id)).map(describeGroup),
      coursesNotImported: [...notImported],
      coursesOutsideShowcase: contents
        .filter((c) => !sections.has(c.id) && linked.has(courseIds.get(c.slug) ?? -1))
        .map((c) => c.slug),
      dryRun,
    };
    if (stats.groupsOutsideCatalog.length > 0) {
      this.logger.warn(`Turmas fora do catálogo: ${stats.groupsOutsideCatalog.join(', ')}`);
    }
    if (notImported.size > 0) {
      this.logger.warn(`Cursos fora do banco, sem ligação: ${stats.coursesNotImported.join(', ')}`);
    }
    if (dryRun) return stats;

    // Turmas são regravadas. Ofertas da Hubla e da TMB são só acrescentadas ou
    // atualizadas: as cadastradas direto no banco ficam como estão.
    await this.prisma.$transaction(
      async (tx) => {
        for (const [order, item] of resolved.entries()) {
          const { product } = item;
          const data = {
            name: product.name,
            isListed: product.listed ?? false,
            salesUrl: product.salesUrl ?? null,
            platformUrl: product.platformUrl ?? null,
            order,
          };
          const { id: productId } = await tx.product.upsert({
            where: { slug: product.slug },
            create: { slug: product.slug, ...data },
            update: data,
          });

          await tx.productCourse.deleteMany({ where: { productId } });
          await tx.productCourse.createMany({
            data: item.courseIds.map((courseId, order) => ({
              productId,
              courseId,
              order,
              section: sectionOf.get(courseId) ?? null,
            })),
          });
          await tx.productExternalRef.deleteMany({ where: { productId, source: 'CURSEDUCA' } });
          await tx.productExternalRef.createMany({
            data: item.refs.map((ref) => ({ ...ref, productId, source: 'CURSEDUCA' as const })),
          });
          for (const source of ['HUBLA', 'TMB'] as const) {
            const offers = (source === 'HUBLA' ? product.hubla : product.tmb) ?? [];
            for (const { id: externalId, plan = null, accessDays = null, label = null } of offers) {
              await tx.productExternalRef.upsert({
                where: { source_externalId_productId: { source, externalId, productId } },
                create: { source, externalId, productId, plan, accessDays, label },
                update: { plan, accessDays, label },
              });
            }
          }
        }
      },
      { timeout: 60_000, maxWait: 15_000 },
    );
    return stats;
  }

  private findCourseIds(
    product: CatalogProduct,
    contents: CurseducaContent[],
    courseIds: Map<string | null, number>,
    notImported: Set<string>,
  ): number[] {
    const slugs = resolveCourseSlugs(product, contents);
    const found = slugs.flatMap((slug) => courseIds.get(slug) ?? []);
    const missing = slugs.filter((slug) => !courseIds.has(slug));

    // Curso citado pelo nome no catálogo tem que existir. Os que vêm das turmas
    // podem faltar: `pnpm seed` só importa cursos com aulas.
    const required = missing.filter((slug) => product.courses?.includes(slug));
    if (required.length > 0 || (slugs.length > 0 && found.length === 0)) {
      throw new Error(
        `${product.slug}: curso(s) fora do banco: ${missing.join(', ')}. Rode \`pnpm seed\` antes.`,
      );
    }
    missing.forEach((slug) => notImported.add(slug));
    return found;
  }
}

/** Slugs dos cursos que uma turma libera na Curseduca. */
export function coursesOfGroup(contents: CurseducaContent[], groupId: number): string[] {
  return contents.filter((c) => c.groups?.some((g) => g.id === groupId)).map((c) => c.slug);
}

/** Slugs dos cursos do produto, na mesma ordem de `contents`. */
export function resolveCourseSlugs(
  product: CatalogProduct,
  contents: CurseducaContent[],
): string[] {
  const except = new Set(product.exceptCourses);
  const wanted = new Set(
    (product.coursesFromGroups ?? [])
      .flatMap((id) => coursesOfGroup(contents, id))
      .filter((slug) => !except.has(slug)),
  );
  product.courses?.forEach((slug) => wanted.add(slug));
  const inOrder = contents.map((c) => c.slug).filter((slug) => wanted.has(slug));
  const slugs = [...new Set([...inOrder, ...wanted])];

  if (product.groups.length > 0 && slugs.length === 0) {
    throw new Error(`${product.slug}: nenhum curso encontrado nas turmas informadas`);
  }
  return slugs;
}

export function describeGroup(group: Pick<CurseducaGroup, 'id' | 'name'>): string {
  return `${group.id} (${group.name.trim()})`;
}
