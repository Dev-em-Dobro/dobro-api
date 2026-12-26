import { VideoProvider } from '../../generated/prisma/client';

const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

export interface DetectedVideo {
  provider: VideoProvider;
  externalId: string | null;
}

export interface LessonVideoSource {
  link?: string | null;
  filePath?: string | null;
  typeIdentifier?: string | null;
}

export function detectVideoFromLesson(source: LessonVideoSource): DetectedVideo {
  const type = source.typeIdentifier?.toLowerCase() ?? '';

  if (type.includes('panda')) {
    return {
      provider: VideoProvider.PANDA,
      externalId: extractPandaVideoId(source.filePath) ?? extractPandaVideoId(source.link),
    };
  }

  if (type.includes('curseduca')) {
    return {
      provider: VideoProvider.CURSEDUCA,
      externalId:
        extractPlainUuid(source.filePath) ??
        extractCurseducaVideoId(source.link) ??
        extractCurseducaVideoId(source.filePath),
    };
  }

  const fromFilePath = detectFromFilePath(source.filePath);
  if (fromFilePath.externalId) {
    return fromFilePath;
  }

  return detectVideoFromLessonLink(source.link);
}

/** @deprecated Prefira detectVideoFromLesson com link + filePath + typeIdentifier */
export function detectVideoFromLessonLink(link: string | null | undefined): DetectedVideo {
  if (!link?.trim()) {
    return { provider: VideoProvider.UNKNOWN, externalId: null };
  }

  const normalized = link.trim().toLowerCase();

  if (normalized.includes('pandavideo')) {
    return {
      provider: VideoProvider.PANDA,
      externalId: extractPandaVideoId(link),
    };
  }

  if (
    normalized.includes('curseduca') ||
    normalized.includes('cplayer') ||
    normalized.includes('clas.curseduca')
  ) {
    return {
      provider: VideoProvider.CURSEDUCA,
      externalId: extractCurseducaVideoId(link),
    };
  }

  return { provider: VideoProvider.UNKNOWN, externalId: null };
}

function detectFromFilePath(filePath: string | null | undefined): DetectedVideo {
  if (!filePath?.trim()) {
    return { provider: VideoProvider.UNKNOWN, externalId: null };
  }

  const normalized = filePath.trim().toLowerCase();

  if (normalized.includes('pandavideo')) {
    return {
      provider: VideoProvider.PANDA,
      externalId: extractPandaVideoId(filePath),
    };
  }

  const plainUuid = extractPlainUuid(filePath);
  if (plainUuid) {
    return { provider: VideoProvider.CURSEDUCA, externalId: plainUuid };
  }

  return { provider: VideoProvider.UNKNOWN, externalId: null };
}

function extractPlainUuid(value: string | null | undefined): string | null {
  if (!value?.trim()) {
    return null;
  }
  const trimmed = value.trim();
  if (UUID_PATTERN.test(trimmed) && trimmed.match(UUID_PATTERN)?.[0] === trimmed) {
    return trimmed;
  }
  return null;
}

function extractPandaVideoId(link: string | null | undefined): string | null {
  if (!link?.trim()) {
    return null;
  }

  try {
    const url = new URL(link);
    const fromQuery = url.searchParams.get('v');
    if (fromQuery && UUID_PATTERN.test(fromQuery)) {
      return fromQuery;
    }
  } catch {
    // filePath ou link relativo — tentamos regex abaixo
  }

  const vParam = link.match(/[?&]v=([0-9a-f-]{36})/i);
  if (vParam?.[1]) {
    return vParam[1];
  }

  const pathMatch = link.match(UUID_PATTERN);
  return pathMatch?.[0] ?? null;
}

function extractCurseducaVideoId(link: string | null | undefined): string | null {
  if (!link?.trim()) {
    return null;
  }

  const plain = extractPlainUuid(link);
  if (plain) {
    return plain;
  }

  const pathUuid = link.match(UUID_PATTERN);
  if (pathUuid?.[0]) {
    return pathUuid[0];
  }

  try {
    const url = new URL(link);
    for (const key of ['videoId', 'video_id', 'id', 'v']) {
      const value = url.searchParams.get(key);
      if (value && UUID_PATTERN.test(value)) {
        return value;
      }
    }
  } catch {
    // link relativo da Curseduca (/m/lessons/...)
  }

  return null;
}
