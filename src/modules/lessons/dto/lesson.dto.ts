import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class LessonModuleRefDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  order!: number;
}

class LessonCourseRefDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional()
  slug?: string | null;
}

class LessonMaterialDto {
  @ApiProperty({ example: 'Código da aula' })
  title!: string;

  @ApiProperty({ example: 'https://...' })
  url!: string;
}

export class LessonDto {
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
  typeId?: number | null;

  @ApiPropertyOptional()
  typeIdentifier?: string | null;

  @ApiPropertyOptional()
  filePath?: string | null;

  @ApiProperty()
  isQuizEnabled!: boolean;

  @ApiPropertyOptional()
  quizBlockDate?: Date | null;

  @ApiPropertyOptional()
  createdAtCurseduca?: Date | null;

  @ApiProperty({ description: 'false = rascunho: não mostre ao aluno' })
  isPublished!: boolean;

  @ApiPropertyOptional({ description: 'Texto da aula em HTML. Limpe antes de exibir.' })
  content?: string | null;

  @ApiProperty({ type: [LessonMaterialDto] })
  materials!: LessonMaterialDto[];

  @ApiProperty({ type: LessonModuleRefDto })
  module!: LessonModuleRefDto;

  @ApiProperty({ type: LessonCourseRefDto })
  course!: LessonCourseRefDto;
}
