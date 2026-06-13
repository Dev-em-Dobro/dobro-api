import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';

import { PaginationQueryDto } from '../../common/dto/pagination.dto';

import { CoursesService } from './courses.service';
import { CourseTreeDto } from './dto/course-tree.dto';
import { CourseDto, CourseListResponseDto } from './dto/course.dto';
import { ModuleDto } from './dto/module.dto';

@ApiTags('Courses')
@ApiSecurity('api-key')
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista cursos (paginado)' })
  @ApiOkResponse({ type: CourseListResponseDto })
  async list(@Query() query: PaginationQueryDto): Promise<CourseListResponseDto> {
    return this.coursesService.list(query.limit ?? 20, query.offset ?? 0);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Detalhes de um curso pelo slug (sem aninhar)' })
  @ApiParam({ name: 'slug', example: 'curso-x' })
  @ApiOkResponse({ type: CourseDto })
  async getBySlug(@Param('slug') slug: string): Promise<CourseDto> {
    return this.coursesService.getBySlug(slug);
  }

  @Get(':slug/tree')
  @ApiOperation({
    summary: 'Árvore completa do curso (módulos + aulas aninhados)',
    description:
      'Endpoint pesado — devolve o curso, todos os módulos e todas as aulas em uma única chamada.',
  })
  @ApiParam({ name: 'slug', example: 'curso-x' })
  @ApiOkResponse({ type: CourseTreeDto })
  async getTreeBySlug(@Param('slug') slug: string): Promise<CourseTreeDto> {
    return this.coursesService.getTreeBySlug(slug);
  }

  @Get(':slug/modules')
  @ApiOperation({ summary: 'Lista os módulos de um curso' })
  @ApiParam({ name: 'slug', example: 'curso-x' })
  @ApiOkResponse({ type: [ModuleDto] })
  async getModulesBySlug(@Param('slug') slug: string): Promise<ModuleDto[]> {
    return this.coursesService.getModulesBySlug(slug);
  }
}
