import { detectVideoFromLesson } from '../common/video/video-provider.util';

import { isOnlyOnCurseduca, lessonVideoFields } from './lesson-video.rules';
import { PANDA_VIDEOS } from './panda-videos';

const [[curseducaId, pandaId]] = Object.entries(PANDA_VIDEOS);
const internal = { id: 20, identifier: 'Vídeo - Curseduca' };
const panda = { id: 11, identifier: 'Vídeo - Panda' };

describe('lessonVideoFields', () => {
  it('troca o vídeo copiado pelo do Panda, mesmo com o tipo errado', () => {
    for (const type of [internal, panda]) {
      const fields = lessonVideoFields({ type, filePath: curseducaId });
      expect(fields).toMatchObject({ typeIdentifier: 'Vídeo - Panda', videoExternalId: pandaId });
      expect(detectVideoFromLesson(fields)).toEqual({ provider: 'PANDA', externalId: pandaId });
      expect(isOnlyOnCurseduca({ type, filePath: curseducaId })).toBe(false);
    }
  });

  it('não mexe nas outras aulas', () => {
    const filePath = 'https://b-vz-00000000-000.tv.pandavideo.com.br/x/playlist.m3u8';
    expect(lessonVideoFields({ type: panda, filePath })).toEqual({
      typeId: 11,
      typeIdentifier: 'Vídeo - Panda',
      filePath,
    });
    expect(isOnlyOnCurseduca({ type: { id: 9, identifier: 'Texto' }, filePath: null })).toBe(false);
  });

  it('avisa quando o vídeo ainda não foi copiado', () => {
    const filePath = '00000000-0000-4000-8000-000000000000';
    expect(isOnlyOnCurseduca({ type: internal, filePath })).toBe(true);
  });
});

it('cada vídeo da Curseduca tem o seu no Panda', () => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const entries = Object.entries(PANDA_VIDEOS);
  expect(entries).toHaveLength(112);
  expect(new Set(Object.values(PANDA_VIDEOS)).size).toBe(112);
  for (const pair of entries) for (const id of pair) expect(id).toMatch(uuid);
});
