import {
  TEXT_LESSON,
  filesOnCurseduca,
  isSameContent,
  publishedContents,
} from './lesson-content.rules';

const video = { uuid: 'a', type: 11 };
const file = 'https://files.curseduca.com/x/codigo.zip';

describe('publishedContents', () => {
  it('traz o texto e os materiais na ordem da Curseduca', () => {
    const contents = publishedContents({
      modules: [
        {
          lessons: [
            {
              ...video,
              id: 1,
              description: '<p>Oi</p>',
              lessonComplementary: [
                { title: 'B', path: file },
                { title: 'A', path: 'https://www.figma.com/x' },
              ],
            },
          ],
        },
        {},
        { lessons: [{ ...video, id: 2, description: ' ' }] },
      ],
    });
    expect(contents.get(1)).toEqual({
      content: '<p>Oi</p>',
      materials: [
        { title: 'B', url: file },
        { title: 'A', url: 'https://www.figma.com/x' },
      ],
    });
    expect(contents.get(2)).toEqual({ content: null, materials: [] });
  });

  it('junta o texto principal com a descrição, sem repetir', () => {
    const read = (main: string | null, description: string | null) => {
      const lesson = { id: 1, uuid: 'a', type: TEXT_LESSON, description };
      return publishedContents({ modules: [{ lessons: [lesson] }] }, new Map([[1, main]])).get(1);
    };
    expect(read('<p>Exercício</p>', '')?.content).toBe('<p>Exercício</p>');
    expect(read('<p>Exercício</p>', '<p>Dica</p>')?.content).toBe('<p>Exercício</p>\n<p>Dica</p>');
    expect(read('<p>Um  dois</p>', '<b>dois</b>')?.content).toBe('<p>Um  dois</p>');
    expect(read('<p>dois</p>', '<b>Um dois</b>')?.content).toBe('<b>Um dois</b>');
    expect(read('<p></p>', '<p>&nbsp;</p>')?.content).toBeNull();
    expect(read('<p><img src="https://x.test/a.png"></p>', '')?.content).toContain('a.png');
    expect(read(null, '<p>Dica</p>')).toEqual({ content: '<p>Dica</p>', materials: [] });
  });

  it('avisa quando não deu para ler o texto principal', () => {
    const lesson = { id: 1, uuid: 'a', type: TEXT_LESSON, description: '<p>Dica</p>' };
    const view = { modules: [{ lessons: [lesson] }] };
    expect(publishedContents(view, new Map([[1, undefined]])).get(1)?.isTextPartial).toBe(true);
  });

  it('completa o endereço das imagens antigas', () => {
    const lesson = {
      ...video,
      id: 1,
      description: '<img src="/application/images/uploads/a.png">',
    };
    expect(publishedContents({ modules: [{ lessons: [lesson] }] }).get(1)?.content).toBe(
      '<img src="https://files.curseduca.com/devquest/application/images/uploads/a.png">',
    );
  });

  it('ignora material sem endereço e dá nome ao que veio sem título', () => {
    const contents = publishedContents({
      modules: [
        {
          lessons: [
            {
              ...video,
              id: 1,
              description: null,
              lessonComplementary: [
                { title: 'Vazio', path: null },
                { title: null, path: file },
              ],
            },
          ],
        },
      ],
    });
    expect(contents.get(1)?.materials).toEqual([{ title: 'Material da aula', url: file }]);
  });
});

it('isSameContent percebe mudança no texto, no material e na ordem', () => {
  const a = { title: 'A', url: 'https://x.test/a' };
  const b = { title: 'B', url: 'https://x.test/b' };
  const lesson = { content: 'oi', materials: [a, b] };
  expect(isSameContent(lesson, { content: 'oi', materials: [{ ...a }, { ...b }] })).toBe(true);
  expect(isSameContent(lesson, { content: 'oi!', materials: [a, b] })).toBe(false);
  expect(isSameContent(lesson, { content: 'oi', materials: [b, a] })).toBe(false);
  expect(isSameContent(lesson, { content: 'oi', materials: [a] })).toBe(false);
});

it('filesOnCurseduca junta materiais e imagens do texto, sem repetir', () => {
  const image = 'https://files.curseduca.com/x/foto.png';
  const files = filesOnCurseduca([
    { content: `<img src="${image}">`, materials: [{ title: 'A', url: file }] },
    { content: null, materials: [{ title: 'A', url: file }] },
    { content: null, materials: [{ title: 'Figma', url: 'https://www.figma.com/x' }] },
  ]);
  expect([...files].sort()).toEqual([file, image]);
});
