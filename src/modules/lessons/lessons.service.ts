import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

import { LessonDto } from './dto/lesson.dto';

@Injectable()
export class LessonsService {
  constructor(private readonly prisma: PrismaService) {}

  async getById(id: number): Promise<LessonDto> {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        materials: { orderBy: { order: 'asc' }, select: { title: true, url: true } },
        module: {
          select: {
            id: true,
            title: true,
            order: true,
            course: { select: { id: true, title: true, slug: true } },
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException(`Aula com id=${id} não encontrada`);
    }

    const { module: lessonModule, ...lessonBase } = lesson;
    const { course, ...moduleBase } = lessonModule;

    return {
      ...lessonBase,
      module: moduleBase,
      course,
    };
  }
}
