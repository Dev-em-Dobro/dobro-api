import type { CurseducaLesson, CurseducaShowcase } from '../integrations/curseduca/curseduca.types';

export interface CourseModule {
  // Identifica o módulo dentro do curso: o título, com um número quando ele se repete.
  key: string;
  title: string;
  order: number;
  lessons: CurseducaLesson[];
}

/**
 * Separa as aulas de um curso em módulos. A Curseduca aceita dois módulos com o
 * mesmo título no mesmo curso: só a ordem mostra que são diferentes. Juntar os
 * dois embaralharia as aulas.
 */
export function groupModules(lessons: CurseducaLesson[]): CourseModule[] {
  const groups = new Map<string, CourseModule>();
  for (const lesson of lessons) {
    const { title } = lesson.section;
    const order = lesson.section.order ?? 0;
    const id = JSON.stringify([title, order]);
    const group = groups.get(id) ?? { key: title, title, order, lessons: [] };
    group.lessons.push(lesson);
    groups.set(id, group);
  }

  const modules = [...groups.values()].sort((a, b) => a.order - b.order);
  const seen = new Map<string, number>();
  for (const module of modules) {
    const count = (seen.get(module.title) ?? 0) + 1;
    seen.set(module.title, count);
    // O primeiro fica só com o título, para manter o id que já está no banco.
    if (count > 1) module.key = `${module.title} (${count})`;
  }
  return modules;
}

/** Seção de cada curso (por id), na ordem da vitrine: seção por seção, de cima para baixo. */
export function showcaseSections(showcase: CurseducaShowcase): Map<number, string> {
  const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;
  const sections = new Map<number, string>();
  for (const { name, contents = [] } of [...showcase.content].sort(byOrder)) {
    for (const { contentId } of [...contents].sort(byOrder)) {
      // Um curso pode estar em mais de uma seção: vale a primeira.
      if (!sections.has(contentId)) sections.set(contentId, name.trim());
    }
  }
  return sections;
}

/** Ordena pela vitrine. Curso que não está nela vai para o fim, sem mudar de posição entre si. */
export function sortByShowcase<T>(
  items: T[],
  sections: Map<number, string>,
  idOf: (item: T) => number,
): T[] {
  const position = new Map([...sections.keys()].map((id, index) => [id, index]));
  const of = (item: T) => position.get(idOf(item)) ?? position.size;
  return [...items].sort((a, b) => of(a) - of(b));
}
