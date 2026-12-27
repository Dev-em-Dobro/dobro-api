import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { CourseDto } from './course.dto';

export class LessonInTreeDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  curseducaId!: number;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional()
  link?: string | null;

  @ApiProperty()
  order!: number;

  @ApiPropertyOptional()
  typeIdentifier?: string | null;

  @ApiProperty()
  isQuizEnabled!: boolean;

  @ApiPropertyOptional()
  filePath?: string | null;

  @ApiProperty({ description: 'false = rascunho: não mostre ao aluno' })
  isPublished!: boolean;
}

export class ModuleInTreeDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ description: 'ID sintético do módulo (ver ADR-0004)' })
  curseducaId!: number;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  order!: number;

  @ApiProperty({ type: () => [LessonInTreeDto] })
  lessons!: LessonInTreeDto[];
}

export class CourseTreeDto extends CourseDto {
  @ApiProperty({ type: () => [ModuleInTreeDto] })
  modules!: ModuleInTreeDto[];
}
