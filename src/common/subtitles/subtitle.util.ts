export function inferSubtitleFormat(content: string, fileUrl?: string): string {
  const trimmed = content.trim();
  if (trimmed.startsWith('WEBVTT')) {
    return 'vtt';
  }
  if (/^\d+\s*\n\d{2}:\d{2}:\d{2}/m.test(trimmed)) {
    return 'srt';
  }
  if (fileUrl?.toLowerCase().endsWith('.vtt')) {
    return 'vtt';
  }
  if (fileUrl?.toLowerCase().endsWith('.srt')) {
    return 'srt';
  }
  return 'text';
}

/** PT_BR → pt-BR, EN → en (compatível com chaves usadas pela Panda). */
export function normalizeSubtitleLanguage(language: string): string {
  const normalized = language.trim().replaceAll('_', '-').toLowerCase();
  if (normalized === 'pt-br' || normalized === 'pt') {
    return 'pt-BR';
  }
  if (normalized === 'en-us' || normalized === 'en') {
    return 'en';
  }
  if (normalized === 'es-es' || normalized === 'es') {
    return 'es';
  }
  return language.trim();
}
