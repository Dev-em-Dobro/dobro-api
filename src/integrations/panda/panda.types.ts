export interface PandaSubtitleInfo {
  srclang: string;
  label?: string;
  transcription?: boolean;
  auto_detected?: boolean;
  translation?: boolean;
}

export interface PandaSubtitleInfosResponse {
  subtitles?: PandaSubtitleInfo[];
}

export interface PandaVideoProperties {
  id: string;
  video_external_id?: string;
  title?: string;
  subtitles?: Array<{ srclang: string; label?: string; transcription?: boolean }>;
}
