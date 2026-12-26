import type { CurseducaContent } from '../integrations/curseduca/curseduca.types';

import { PRODUCT_CATALOG } from './products.catalog';
import { resolveCourseSlugs } from './seed-products.service';

const contents = [
  { slug: 'a', groups: [{ id: 1, name: 'g1' }] },
  {
    slug: 'b',
    groups: [
      { id: 1, name: 'g1' },
      { id: 2, name: 'g2' },
    ],
  },
  { slug: 'c' },
] as unknown as CurseducaContent[];

describe('resolveCourseSlugs', () => {
  const base = { slug: 'p', name: 'P', groups: [1] };

  it('soma as turmas sem repetir, tira as exceções e inclui os extras', () => {
    const product = { ...base, coursesFromGroups: [1, 2], exceptCourses: ['a'], courses: ['c'] };
    expect(resolveCourseSlugs(product, contents)).toEqual(['b', 'c']);
  });

  it('segue a ordem dos conteúdos, e não a das turmas', () => {
    const product = { ...base, coursesFromGroups: [2, 1], courses: ['c'] };
    expect(resolveCourseSlugs(product, [...contents].reverse())).toEqual(['c', 'b', 'a']);
  });

  it('falha se um produto com turma ficar sem curso', () => {
    expect(() => resolveCourseSlugs({ ...base, coursesFromGroups: [99] }, contents)).toThrow(
      'nenhum curso',
    );
  });
});

describe('PRODUCT_CATALOG', () => {
  it('não repete slug de produto nem turma dentro do mesmo produto', () => {
    const slugs = PRODUCT_CATALOG.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const { groups } of PRODUCT_CATALOG) expect(new Set(groups).size).toBe(groups.length);
    for (const { hubla = [], tmb = [] } of PRODUCT_CATALOG) {
      expect(new Set(hubla.map((o) => o.id)).size).toBe(hubla.length);
      expect(new Set(tmb.map((o) => o.id)).size).toBe(tmb.length);
    }
  });
});
