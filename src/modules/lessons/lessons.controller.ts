import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiSecurity, ApiTags } from '@nestjs/swagger';

import { LessonDto } from './dto/lesson.dto';
import { LessonsService } from './lessons.service';

@ApiTags('Lessons')
@ApiSecurity('api-key')
@Controller('lessons')
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Detalhes de uma aula (com módulo e curso aninhados)' })
  @ApiParam({ name: 'id', description: 'ID local da aula' })
  @ApiOkResponse({ type: LessonDto })
  async getById(@Param('id', ParseIntPipe) id: number): Promise<LessonDto> {
    return this.lessonsService.getById(id);
  }
}
