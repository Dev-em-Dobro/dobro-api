import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

import { CourseTreeDto } from './dto/course-tree.dto';
import { CourseDto, CourseListResponseDto } from './dto/course.dto';
import { ModuleDto } from './dto/module.dto';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(limit: number, offset: number): Promise<CourseListResponseDto> {
    const [totalCount, data] = await this.prisma.$transaction([
      this.prisma.course.count(),
      this.prisma.course.findMany({
        skip: offset,
        take: limit,
        orderBy: [{ title: 'asc' }],
      }),
    ]);

    return {
      metadata: {
        totalCount,
        hasMore: offset + data.length < totalCount,
        limit,
        offset,
      },
      data: data as CourseDto[],
    };
  }

  async getBySlug(slug: string): Promise<CourseDto> {
    const course = await this.prisma.course.findUnique({ where: { slug } });
    if (!course) {
      throw new NotFoundException(`Curso com slug="${slug}" não encontrado`);
    }
    return course as CourseDto;
  }

  async getTreeBySlug(slug: string): Promise<CourseTreeDto> {
    const course = await this.prisma.course.findUnique({
      where: { slug },
      include: {
        modules: {
          orderBy: [{ order: 'asc' }, { title: 'asc' }],
          include: {
            lessons: {
              orderBy: [{ order: 'asc' }, { title: 'asc' }],
              select: {
                id: true,
                curseducaId: true,
                title: true,
                link: true,
                order: true,
                typeIdentifier: true,
                isQuizEnabled: true,
                filePath: true,
                isPublished: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException(`Curso com slug="${slug}" não encontrado`);
    }

    const { modules, ...courseBase } = course;
    return {
      ...(courseBase as CourseDto),
      modules: modules.map((m) => ({
        id: m.id,
        curseducaId: m.curseducaId,
        title: m.title,
        order: m.order,
        lessons: m.lessons,
      })),
    };
  }

  async getModulesBySlug(slug: string): Promise<ModuleDto[]> {
    const course = await this.prisma.course.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!course) {
      throw new NotFoundException(`Curso com slug="${slug}" não encontrado`);
    }

    const modules = await this.prisma.module.findMany({
      where: { courseId: course.id },
      orderBy: [{ order: 'asc' }, { title: 'asc' }],
      include: {
        _count: { select: { lessons: true } },
      },
    });

    return modules.map((m) => ({
      id: m.id,
      curseducaId: m.curseducaId,
      title: m.title,
      order: m.order,
      courseId: m.courseId,
      lessonsCount: m._count.lessons,
    }));
  }
}
