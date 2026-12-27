import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '../config/env.service';
import { CurseducaService } from '../integrations/curseduca/curseduca.service';
import type {
  CurseducaContent,
  CurseducaCourseView,
  CurseducaLesson,
} from '../integrations/curseduca/curseduca.types';
import { PrismaService } from '../prisma/prisma.service';

import { CourseModule, groupModules } from './course-order.rules';
import {
  LessonContent,
  TEXT_LESSON,
  filesOnCurseduca,
  isSameContent,
  publishedContents,
} from './lesson-content.rules';
import { isOnlyOnCurseduca, lessonVideoFields } from './lesson-video.rules';

interface SeedStats {
  courses: number;
  modules: number;
  lessons: number;
  tags: number;
  orphanLessons: number;
  // Aulas cujo vídeo ainda não foi copiado para o Panda: param sem a Curseduca.
  videosOnlyOnCurseduca: number;
  // Aulas com texto, materiais ou situação diferentes do que está no banco.
  contentsChanged: number;
  // Materiais e imagens ainda guardados na Curseduca: param sem ela.
  filesOnlyOnCurseduca: number;
  dryRun: boolean;
}

function chunks<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );
}

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly curseduca: CurseducaService,
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  async run(): Promise<SeedStats> {
    const dryRun = this.env.dryRun;
    this.logger.log(`Iniciando seed${dryRun ? ' (DRY_RUN)' : ''}`);

    const [contents, lessons] = await Promise.all([
      this.curseduca.listAllContents(),
      this.curseduca.listAllLessons(),
    ]);

    this.logger.log(`Cursos recebidos: ${contents.length}`);
    this.logger.log(`Aulas recebidas: ${lessons.length}`);

    const contentBySlug = new Map<string, CurseducaContent>();
    for (const content of contents) {
      contentBySlug.set(content.slug, content);
    }

    // Lido antes de gravar: se a Curseduca falhar aqui, nada muda no banco.
    const published = await this.loadPublishedContents(contents);

    const grouped = this.groupLessonsByCourseAndModule(lessons);
    const stats: SeedStats = {
      courses: 0,
      modules: 0,
      lessons: 0,
      tags: 0,
      orphanLessons: 0,
      videosOnlyOnCurseduca: 0,
      contentsChanged: 0,
      filesOnlyOnCurseduca: 0,
      dryRun,
    };

    const onlyOnCurseduca = lessons.filter(isOnlyOnCurseduca);
    stats.videosOnlyOnCurseduca = onlyOnCurseduca.length;
    if (onlyOnCurseduca.length > 0) {
      this.logger.warn(
        `Aulas com vídeo só na Curseduca: ${onlyOnCurseduca.map((l) => l.id).join(', ')}`,
      );
    }

    for (const [courseSlug, modules] of grouped.entries()) {
      const cursedudaContent = contentBySlug.get(courseSlug);

      if (!cursedudaContent) {
        const lessonsCount = modules.reduce((sum, m) => sum + m.lessons.length, 0);
        stats.orphanLessons += lessonsCount;
        this.logger.warn(
          `Curso slug="${courseSlug}" não encontrado em /api/reports/contents — ${lessonsCount} aula(s) ignorada(s)`,
        );
        continue;
      }

      if (dryRun) {
        stats.courses += 1;
        for (const { lessons: lessonsOfModule } of modules) {
          stats.modules += 1;
          stats.lessons += lessonsOfModule.length;
          for (const lesson of lessonsOfModule) {
            stats.tags += lesson.tags.length;
          }
        }
        continue;
      }

      await this.persistCourse(cursedudaContent, modules, stats);
    }

    stats.filesOnlyOnCurseduca = filesOnCurseduca([...published.values()]).size;
    stats.contentsChanged = await this.syncContents(published, dryRun);

    this.logger.log(
      `Seed finalizado — cursos=${stats.courses}, modulos=${stats.modules}, aulas=${stats.lessons}, tags=${stats.tags}, orfãs=${stats.orphanLessons}`,
    );
    return stats;
  }

  private async loadPublishedContents(
    contents: CurseducaContent[],
  ): Promise<Map<number, LessonContent>> {
    const published = new Map<number, LessonContent>();
    for (const batch of chunks(contents, 4)) {
      const views = await Promise.all(batch.map(({ id }) => this.curseduca.getCourseView(id)));
      for (const view of views) {
        const mainTexts = await this.loadMainTexts(view);
        for (const [id, content] of publishedContents(view, mainTexts)) published.set(id, content);
      }
    }

    const partial = [...published].filter(([, { isTextPartial }]) => isTextPartial);
    if (partial.length > 0) {
      const ids = partial.map(([id]) => id).join(', ');
      this.logger.warn(`Aulas de texto que a chave da Curseduca não pode ler: ${ids}`);
    }
    return published;
  }

  private async loadMainTexts(
    view: CurseducaCourseView,
  ): Promise<Map<number, string | null | undefined>> {
    const lessons = view.modules
      .flatMap((m) => m.lessons ?? [])
      .filter(({ type }) => type === TEXT_LESSON);
    const texts = new Map<number, string | null | undefined>();
    for (const batch of chunks(lessons, 5)) {
      const read = batch.map(async ({ id, uuid }) =>
        texts.set(id, await this.curseduca.getLessonText(uuid)),
      );
      await Promise.all(read);
    }
    return texts;
  }

  /** Grava só o que mudou: são quase 2 mil aulas, e quase nenhuma muda de uma semana para outra. */
  private async syncContents(
    published: Map<number, LessonContent>,
    dryRun: boolean,
  ): Promise<number> {
    const lessons = await this.prisma.lesson.findMany({
      select: {
        id: true,
        curseducaId: true,
        content: true,
        isPublished: true,
        materials: { orderBy: { order: 'asc' }, select: { title: true, url: true } },
        module: { select: { courseId: true } },
      },
    });

    // Curso que voltou sem nenhuma aula parece falha da Curseduca. Não escondemos tudo por isso.
    const coursesWithLessons = new Set(
      lessons.filter((l) => published.has(l.curseducaId)).map((l) => l.module.courseId),
    );
    const doubtful = lessons.filter((l) => !coursesWithLessons.has(l.module.courseId));
    if (doubtful.length > 0) {
      const ids = new Set(doubtful.map((l) => l.module.courseId));
      this.logger.warn(
        `Cursos sem nenhuma aula publicada, mantidos como estão: ${[...ids].join(', ')}`,
      );
    }

    type Change = { id: number; next: LessonContent | null };
    const changes = lessons.flatMap((lesson): Change[] => {
      if (!coursesWithLessons.has(lesson.module.courseId)) return [];
      const read = published.get(lesson.curseducaId);
      const next = read?.isTextPartial
        ? { ...read, content: lesson.content ?? read.content }
        : read;
      // Virou rascunho: esconde, mas guarda o texto e os materiais.
      if (!next) return lesson.isPublished ? [{ id: lesson.id, next: null }] : [];
      return lesson.isPublished && isSameContent(lesson, next) ? [] : [{ id: lesson.id, next }];
    });
    if (dryRun) return changes.length;

    for (const batch of chunks(changes, 5)) {
      await Promise.all(batch.map(({ id, next }) => this.persistContent(id, next)));
    }
    return changes.length;
  }

  private async persistContent(lessonId: number, next: LessonContent | null): Promise<void> {
    if (!next) {
      await this.prisma.lesson.update({ where: { id: lessonId }, data: { isPublished: false } });
      return;
    }
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        isPublished: true,
        content: next.content,
        materials: {
          deleteMany: {},
          createMany: { data: next.materials.map((m, order) => ({ ...m, order })) },
        },
      },
    });
  }

  private groupLessonsByCourseAndModule(lessons: CurseducaLesson[]): Map<string, CourseModule[]> {
    const byCourse = new Map<string, CurseducaLesson[]>();

    for (const lesson of lessons) {
      const courseSlug = lesson.section?.content?.slug;
      const moduleTitle = lesson.section?.title;
      if (!courseSlug || !moduleTitle) {
        this.logger.warn(
          `Aula curseducaId=${lesson.id} sem section.content.slug ou section.title — ignorada`,
        );
        continue;
      }

      byCourse.set(courseSlug, [...(byCourse.get(courseSlug) ?? []), lesson]);
    }

    return new Map([...byCourse].map(([slug, list]) => [slug, groupModules(list)]));
  }

  private async persistCourse(
    content: CurseducaContent,
    modules: CourseModule[],
    stats: SeedStats,
  ): Promise<void> {
    // O timeout padrão de transação interativa do Prisma é 5s. Em cursos
    // grandes (centenas de aulas + tags) extrapola fácil. Ajustamos:
    //   timeout  — tempo total da transação interativa
    //   maxWait  — tempo aguardando uma conexão livre do pool antes de iniciar
    const TRANSACTION_OPTS = { timeout: 120_000, maxWait: 15_000 } as const;

    await this.prisma.$transaction(async (tx) => {
      const course = await tx.course.upsert({
        where: { curseducaId: content.id },
        create: {
          curseducaId: content.id,
          uuid: content.uuid,
          title: content.title,
          slug: content.slug,
          imageUrl: content.images?.[0]?.url,
          categoryName: content.category?.name,
          categorySlug: content.category?.slug,
          typeName: content.type?.name,
          permission: content.permission,
          situation: content.situation,
          createdAtCurseduca: content.createdAt ? new Date(content.createdAt) : null,
        },
        update: {
          uuid: content.uuid,
          title: content.title,
          slug: content.slug,
          imageUrl: content.images?.[0]?.url,
          categoryName: content.category?.name,
          categorySlug: content.category?.slug,
          typeName: content.type?.name,
          permission: content.permission,
          situation: content.situation,
          createdAtCurseduca: content.createdAt ? new Date(content.createdAt) : null,
        },
      });
      stats.courses += 1;

      for (const module of modules) {
        const { title: moduleTitle, order: moduleOrder, lessons: lessonsOfModule } = module;
        // A API não expõe um ID estável para a section. Usamos um derivado determinístico:
        // (courseId * 1_000_000) + hash do título — substituído por uma chave previsível com base no menor lesson id do módulo.
        const syntheticModuleId = this.buildModuleSyntheticId(course.id, module.key);

        const moduleRecord = await tx.module.upsert({
          where: { curseducaId: syntheticModuleId },
          create: {
            curseducaId: syntheticModuleId,
            title: moduleTitle,
            order: moduleOrder,
            courseId: course.id,
          },
          update: {
            title: moduleTitle,
            order: moduleOrder,
            courseId: course.id,
          },
        });
        stats.modules += 1;

        for (const lesson of lessonsOfModule) {
          const lessonData = {
            title: lesson.title,
            link: lesson.link,
            order: lesson.order ?? 0,
            ...lessonVideoFields(lesson),
            isQuizEnabled: lesson.quizConfig?.isEnableRanking ?? false,
            quizBlockDate: lesson.quizConfig?.dateBlockQuiz
              ? new Date(lesson.quizConfig.dateBlockQuiz)
              : null,
            moduleId: moduleRecord.id,
            createdAtCurseduca: lesson.createdAt ? new Date(lesson.createdAt) : null,
          };

          const lessonRecord = await tx.lesson.upsert({
            where: { curseducaId: lesson.id },
            create: { curseducaId: lesson.id, ...lessonData },
            update: lessonData,
            select: { id: true },
          });
          stats.lessons += 1;

          for (const tag of lesson.tags ?? []) {
            const tagRecord = await tx.tag.upsert({
              where: { curseducaId: tag.id },
              create: { curseducaId: tag.id, title: tag.title },
              update: { title: tag.title },
              select: { id: true },
            });

            await tx.lessonTag.upsert({
              where: { lessonId_tagId: { lessonId: lessonRecord.id, tagId: tagRecord.id } },
              create: { lessonId: lessonRecord.id, tagId: tagRecord.id },
              update: {},
            });
            stats.tags += 1;
          }
        }
      }
    }, TRANSACTION_OPTS);
  }

  // Gera um ID sintético estável para a Section (módulo) já que a API
  // não retorna o ID do módulo no endpoint /api/reports/lessons.
  // Usamos (courseId << 24) | hash32(title) e mantemos dentro de Int32.
  private buildModuleSyntheticId(courseId: number, title: string): number {
    let hash = 2166136261;
    for (let i = 0; i < title.length; i += 1) {
      hash ^= title.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const low = hash >>> 8; // 24 bits
    const high = courseId & 0x7f; // 7 bits, suporta até 127 cursos sem colisão direta
    const id = ((high << 24) | low) >>> 0;
    // Garantir que cabe em Int positivo (Prisma Int = Int32 signed)
    return id & 0x7fffffff;
  }
}
