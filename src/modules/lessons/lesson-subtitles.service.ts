import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

import { LessonSubtitleDto } from './dto/lesson-subtitle.dto';

@Injectable()
export class LessonSubtitlesService {
  constructor(private readonly prisma: PrismaService) {}

  async listByLessonId(lessonId: number): Promise<LessonSubtitleDto[]> {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true },
    });

    if (!lesson) {
      throw new NotFoundException(`Aula com id=${lessonId} não encontrada`);
    }

    const subtitles = await this.prisma.lessonSubtitle.findMany({
      where: { lessonId },
      orderBy: { language: 'asc' },
    });

    return subtitles.map((subtitle) => ({
      id: subtitle.id,
      language: subtitle.language,
      format: subtitle.format,
      label: subtitle.label,
      source: subtitle.source,
      syncedAt: subtitle.syncedAt,
      content: subtitle.content,
    }));
  }
}
