import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiSecurity, ApiTags } from '@nestjs/swagger';

import { LessonSubtitleDto } from './dto/lesson-subtitle.dto';
import { LessonDto } from './dto/lesson.dto';
import { LessonSubtitlesService } from './lesson-subtitles.service';
import { LessonsService } from './lessons.service';

@ApiTags('Lessons')
@ApiSecurity('api-key')
@Controller('lessons')
export class LessonsController {
  constructor(
    private readonly lessonsService: LessonsService,
    private readonly lessonSubtitlesService: LessonSubtitlesService,
  ) {}

  @Get(':id/subtitles')
  @ApiOperation({ summary: 'Legendas/transcrições persistidas da aula' })
  @ApiParam({ name: 'id', description: 'ID local da aula' })
  @ApiOkResponse({ type: LessonSubtitleDto, isArray: true })
  async getSubtitles(@Param('id', ParseIntPipe) id: number): Promise<LessonSubtitleDto[]> {
    return this.lessonSubtitlesService.listByLessonId(id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhes de uma aula (com módulo e curso aninhados)' })
  @ApiParam({ name: 'id', description: 'ID local da aula' })
  @ApiOkResponse({ type: LessonDto })
  async getById(@Param('id', ParseIntPipe) id: number): Promise<LessonDto> {
    return this.lessonsService.getById(id);
  }
}
