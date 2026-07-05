import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module';

import { LessonSubtitlesService } from './lesson-subtitles.service';
import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';

@Module({
  imports: [PrismaModule],
  controllers: [LessonsController],
  providers: [LessonsService, LessonSubtitlesService],
})
export class LessonsModule {}
