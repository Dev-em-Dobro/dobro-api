import { VideoProvider } from '../generated/prisma/enums';
import type { CurseducaLesson } from '../integrations/curseduca/curseduca.types';

import { PANDA_VIDEOS } from './panda-videos';

// Como a própria Curseduca descreve uma aula com vídeo do Panda.
const PANDA_TYPE = { id: 11, identifier: 'Vídeo - Panda' };
const PANDA_CDN = 'https://b-vz-77c52f03-dc6.tv.pandavideo.com.br';
const PLAIN_UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type VideoSource = Pick<CurseducaLesson, 'type' | 'filePath'>;

/**
 * Campos de vídeo da aula. Um vídeo hospedado na Curseduca que já foi copiado
 * entra com o endereço do Panda, para a aula continuar no ar sem a Curseduca.
 */
export function lessonVideoFields({ type, filePath }: VideoSource) {
  const pandaId = PANDA_VIDEOS[filePath?.trim().toLowerCase() ?? ''];
  if (!pandaId) return { typeId: type?.id, typeIdentifier: type?.identifier, filePath };
  return {
    typeId: PANDA_TYPE.id,
    typeIdentifier: PANDA_TYPE.identifier,
    filePath: `${PANDA_CDN}/${pandaId}/playlist.m3u8`,
    videoProvider: VideoProvider.PANDA,
    videoExternalId: pandaId,
  };
}

/** O vídeo só existe na Curseduca: a aula para se ela for cancelada. */
export function isOnlyOnCurseduca(lesson: VideoSource): boolean {
  // Vídeo da Curseduca é só um id. O tipo não serve: há aula marcada como Panda por engano.
  return PLAIN_UUID.test(lessonVideoFields(lesson).filePath?.trim() ?? '');
}
