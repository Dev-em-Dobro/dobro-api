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

  @ApiProperty({ type: LessonModuleRefDto })
  module!: LessonModuleRefDto;

  @ApiProperty({ type: LessonCourseRefDto })
  course!: LessonCourseRefDto;
}
