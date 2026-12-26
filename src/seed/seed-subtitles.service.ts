import { Injectable, Logger } from '@nestjs/common';
import { VideoProvider } from '../generated/prisma/client';
import { isAxiosError } from 'axios';

import { inferSubtitleFormat, normalizeSubtitleLanguage } from '../common/subtitles/subtitle.util';
import { detectVideoFromLesson } from '../common/video/video-provider.util';
import { EnvService } from '../config/env.service';
import { CurseducaService } from '../integrations/curseduca/curseduca.service';
import { PandaVideoService } from '../integrations/panda/panda.service';
import { PrismaService } from '../prisma/prisma.service';

export interface SubtitleSyncStats {
  lessonsProcessed: number;
  subtitlesSaved: number;
  skippedNoVideo: number;
  skippedUnsupported: number;
  skippedNoSubtitles: number;
  errors: number;
}

@Injectable()
export class SeedSubtitlesService {
  private readonly logger = new Logger(SeedSubtitlesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
    private readonly curseduca: CurseducaService,
    private readonly pandaVideo: PandaVideoService,
  ) {}

  async run(): Promise<SubtitleSyncStats> {
    if (!this.env.pandaVideoApiKey) {
      this.logger.warn('PANDA_VIDEO_API_KEY não configurada — aulas Panda Video serão ignoradas');
    }

    return this.syncAll({ dryRun: this.env.dryRun });
  }

  private async syncAll(options: { dryRun: boolean }): Promise<SubtitleSyncStats> {
    const stats: SubtitleSyncStats = {
      lessonsProcessed: 0,
      subtitlesSaved: 0,
      skippedNoVideo: 0,
      skippedUnsupported: 0,
      skippedNoSubtitles: 0,
      errors: 0,
    };

    const lessons = await this.prisma.lesson.findMany({
      where: {
        OR: [
          { typeIdentifier: { contains: 'Vídeo', mode: 'insensitive' } },
          { typeIdentifier: { contains: 'video', mode: 'insensitive' } },
          { filePath: { contains: 'pandavideo', mode: 'insensitive' } },
          { link: { contains: 'pandavideo', mode: 'insensitive' } },
          { link: { contains: 'curseduca', mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        title: true,
        link: true,
        filePath: true,
        typeIdentifier: true,
        videoProvider: true,
        videoExternalId: true,
      },
    });

    this.logger.log(`Sincronizando legendas de ${lessons.length} aula(s) de vídeo`);

    for (const lesson of lessons) {
      stats.lessonsProcessed += 1;

      try {
        const saved = await this.syncLesson(lesson, options.dryRun);
        stats.subtitlesSaved += saved.saved;
        if (saved.reason === 'no_video') stats.skippedNoVideo += 1;
        if (saved.reason === 'unsupported') stats.skippedUnsupported += 1;
        if (saved.reason === 'no_subtitles') stats.skippedNoSubtitles += 1;
      } catch (error) {
        stats.errors += 1;
        this.logger.error(
          `Erro ao sincronizar legendas da aula id=${lesson.id} (${lesson.title})`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    return stats;
  }

  private async syncLesson(
    lesson: {
      id: number;
      title: string;
      link: string | null;
      filePath: string | null;
      typeIdentifier: string | null;
      videoProvider: VideoProvider | null;
      videoExternalId: string | null;
    },
    dryRun: boolean,
  ): Promise<{ saved: number; reason?: 'no_video' | 'unsupported' | 'no_subtitles' }> {
    const detected = detectVideoFromLesson({
      link: lesson.link,
      filePath: lesson.filePath,
      typeIdentifier: lesson.typeIdentifier,
    });
    const provider = detected.provider;
    const externalId = detected.externalId;

    if (provider === VideoProvider.UNKNOWN || !externalId) {
      this.logger.debug(
        `Aula id=${lesson.id}: vídeo não identificado (link=${lesson.link}, filePath=${lesson.filePath})`,
      );
      return { saved: 0, reason: 'no_video' };
    }

    if (!dryRun) {
      await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: {
          videoProvider: provider,
          videoExternalId: externalId,
        },
      });
    }

    if (provider === VideoProvider.CURSEDUCA) {
      return this.syncCurseducaLesson(lesson.id, externalId, dryRun);
    }

    if (provider === VideoProvider.PANDA) {
      return this.syncPandaLesson(lesson.id, externalId, dryRun);
    }

    return { saved: 0, reason: 'unsupported' };
  }

  private async syncCurseducaLesson(
    lessonId: number,
    videoUuid: string,
    dryRun: boolean,
  ): Promise<{ saved: number; reason?: 'no_video' | 'unsupported' | 'no_subtitles' }> {
    let video;
    try {
      video = await this.curseduca.getPlayerVideo(videoUuid);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) {
        this.logger.debug(`Aula id=${lessonId}: vídeo Curseduca ${videoUuid} não encontrado (404)`);
        return { saved: 0, reason: 'no_subtitles' };
      }
      throw error;
    }

    const captions = this.curseduca.listPlayerCaptions(video);
    if (captions.length === 0) {
      this.logger.debug(`Aula id=${lessonId}: vídeo Curseduca ${videoUuid} sem captions`);
      return { saved: 0, reason: 'no_subtitles' };
    }

    let saved = 0;
    const syncedAt = new Date();

    for (const caption of captions) {
      const language = normalizeSubtitleLanguage(caption.language);
      const content = await this.curseduca.downloadCaptionFile(caption.file);

      if (dryRun) {
        this.logger.log(
          `[DRY_RUN] Aula id=${lessonId}: salvaria legenda Curseduca ${language} (${content.length} chars)`,
        );
        saved += 1;
        continue;
      }

      await this.prisma.lessonSubtitle.upsert({
        where: {
          lessonId_language: {
            lessonId,
            language,
          },
        },
        create: {
          lessonId,
          language,
          format: inferSubtitleFormat(content, caption.file),
          content,
          label: caption.title ?? null,
          source: VideoProvider.CURSEDUCA,
          syncedAt,
        },
        update: {
          format: inferSubtitleFormat(content, caption.file),
          content,
          label: caption.title ?? null,
          source: VideoProvider.CURSEDUCA,
          syncedAt,
        },
      });

      saved += 1;
    }

    this.logger.log(`Aula id=${lessonId}: ${saved} legenda(s) Curseduca sincronizada(s)`);
    return { saved };
  }

  private async syncPandaLesson(
    lessonId: number,
    videoExternalId: string,
    dryRun: boolean,
  ): Promise<{ saved: number; reason?: 'no_video' | 'unsupported' | 'no_subtitles' }> {
    if (!this.env.pandaVideoApiKey) {
      this.logger.warn(
        `Aula id=${lessonId}: Panda Video ${videoExternalId} — PANDA_VIDEO_API_KEY ausente`,
      );
      return { saved: 0, reason: 'unsupported' };
    }

    const internalVideoId = await this.pandaVideo.resolveInternalVideoId(videoExternalId);
    if (!internalVideoId) {
      this.logger.debug(
        `Aula id=${lessonId}: Panda video external_id=${videoExternalId} não encontrado na conta`,
      );
      return { saved: 0, reason: 'no_video' };
    }

    let subtitleInfos;
    try {
      subtitleInfos = await this.pandaVideo.listSubtitleInfos(internalVideoId);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) {
        this.logger.debug(`Aula id=${lessonId}: Panda video ${internalVideoId} sem legendas (404)`);
        return { saved: 0, reason: 'no_subtitles' };
      }
      throw error;
    }

    if (subtitleInfos.length === 0) {
      return { saved: 0, reason: 'no_subtitles' };
    }

    let saved = 0;
    const syncedAt = new Date();

    for (const info of subtitleInfos) {
      const content = await this.pandaVideo.getSubtitleContent(internalVideoId, info.srclang);

      if (dryRun) {
        this.logger.log(
          `[DRY_RUN] Aula id=${lessonId}: salvaria legenda Panda ${info.srclang} (${content.length} chars)`,
        );
        saved += 1;
        continue;
      }

      await this.prisma.lessonSubtitle.upsert({
        where: {
          lessonId_language: {
            lessonId,
            language: info.srclang,
          },
        },
        create: {
          lessonId,
          language: info.srclang,
          format: inferSubtitleFormat(content),
          content,
          label: info.label ?? null,
          source: VideoProvider.PANDA,
          syncedAt,
        },
        update: {
          format: inferSubtitleFormat(content),
          content,
          label: info.label ?? null,
          source: VideoProvider.PANDA,
          syncedAt,
        },
      });

      saved += 1;
    }

    this.logger.log(`Aula id=${lessonId}: ${saved} legenda(s) Panda sincronizada(s)`);
    return { saved };
  }
}
