import type { CurseducaLesson, CurseducaShowcase } from '../integrations/curseduca/curseduca.types';

import { groupModules, showcaseSections, sortByShowcase } from './course-order.rules';

const lesson = (id: number, title: string, order: number) =>
  ({ id, section: { title, order } }) as unknown as CurseducaLesson;

describe('groupModules', () => {
  it('separa módulos com o mesmo título e mantém a chave do primeiro', () => {
    const modules = groupModules([
      lesson(3, 'Flexbox', 13),
      lesson(1, 'Flexbox', 12),
      lesson(4, 'Grid', 14),
      lesson(2, 'Flexbox', 12),
    ]);
    expect(modules.map((m) => [m.key, m.title, m.order, m.lessons.map((l) => l.id)])).toEqual([
      ['Flexbox', 'Flexbox', 12, [1, 2]],
      ['Flexbox (2)', 'Flexbox', 13, [3]],
      ['Grid', 'Grid', 14, [4]],
    ]);
  });
});

describe('ordem da vitrine', () => {
  const showcase = {
    content: [
      { id: 2, name: 'Projetos', order: 9, contents: [{ contentId: 30, order: 1 }] },
      {
        id: 1,
        name: 'DevQuest',
        order: 2,
        contents: [
          { contentId: 20, order: 2 },
          { contentId: 10, order: 1 },
        ],
      },
      { id: 3, name: 'Repetido', order: 12, contents: [{ contentId: 10, order: 1 }] },
    ],
  } as CurseducaShowcase;

  it('segue as seções e, dentro delas, os cursos', () => {
    expect([...showcaseSections(showcase)]).toEqual([
      [10, 'DevQuest'],
      [20, 'DevQuest'],
      [30, 'Projetos'],
    ]);
  });

  it('deixa no fim o curso que não está na vitrine', () => {
    const sorted = sortByShowcase([99, 30, 98, 10], showcaseSections(showcase), (id) => id);
    expect(sorted).toEqual([10, 30, 99, 98]);
  });
});
