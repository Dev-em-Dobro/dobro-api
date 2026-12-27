import type { CurseducaCourseView } from '../integrations/curseduca/curseduca.types';

export interface LessonContent {
  content: string | null;
  materials: Array<{ title: string; url: string }>;
  /** Não deu para ler o texto principal: o que já está no banco vale mais. */
  isTextPartial?: boolean;
}

/** Tipo da aula sem vídeo, com um texto no lugar dele. */
export const TEXT_LESSON = 9;

// Imagem antiga vem sem o site na frente. A Curseduca serve daqui.
const OLD_IMAGE = /(\ssrc=")(?=\/application\/images\/)/g;
const OLD_IMAGE_HOST = 'https://files.curseduca.com/devquest';
const CURSEDUCA_FILE = /https:\/\/files\.curseduca\.com\/[^"'\s<>]+/g;

/** O que o aluno lê, sem as tags, para comparar textos. */
function visibleText(html: string): string {
  return html.replace(/<(?!img\b)[^>]*>|&nbsp;|\s/gi, '');
}

/** Texto principal e, abaixo, a descrição. Muitas aulas repetem um dentro do outro. */
function joinTexts(main: string, description: string): string | null {
  const [a, b] = [visibleText(main), visibleText(description)];
  if (a.includes(b)) return a ? main : null;
  return b.includes(a) ? description : `${main}\n${description}`;
}

/**
 * Texto e materiais das aulas publicadas, pelo id da aula. Rascunho não aparece aqui.
 * `mainTexts` traz o texto principal das aulas de texto (undefined = não deu para ler).
 */
export function publishedContents(
  view: CurseducaCourseView,
  mainTexts: ReadonlyMap<number, string | null | undefined> = new Map(),
): Map<number, LessonContent> {
  const contents = new Map<number, LessonContent>();
  for (const lesson of view.modules.flatMap((m) => m.lessons ?? [])) {
    contents.set(lesson.id, {
      content:
        joinTexts(mainTexts.get(lesson.id) ?? '', lesson.description ?? '')?.replace(
          OLD_IMAGE,
          `$1${OLD_IMAGE_HOST}`,
        ) ?? null,
      materials: (lesson.lessonComplementary ?? []).flatMap(({ title, path }) => {
        const url = path?.trim();
        // Sem endereço não há o que abrir.
        return url ? [{ title: title?.trim() || 'Material da aula', url }] : [];
      }),
      ...(mainTexts.has(lesson.id) && mainTexts.get(lesson.id) === undefined
        ? { isTextPartial: true }
        : {}),
    });
  }
  return contents;
}

export function isSameContent(a: LessonContent, b: LessonContent): boolean {
  return (
    a.content === b.content &&
    a.materials.length === b.materials.length &&
    a.materials.every(({ title, url }, i) => {
      const other = b.materials[i];
      return title === other.title && url === other.url;
    })
  );
}

/** Endereços de arquivos que só existem na Curseduca. */
export function filesOnCurseduca(contents: LessonContent[]): Set<string> {
  const texts = contents.flatMap(({ content, materials }) => [
    content ?? '',
    ...materials.map((m) => m.url),
  ]);
  return new Set(texts.flatMap((text) => text.match(CURSEDUCA_FILE) ?? []));
}
