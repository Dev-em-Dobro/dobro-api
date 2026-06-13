import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { PaginationMetadataDto } from '../../../common/dto/pagination.dto';

export class CourseDto {
  @ApiProperty({ description: 'ID local na dobro-api' })
  id!: number;

  @ApiProperty({ description: 'ID original na Curseduca' })
  curseducaId!: number;

  @ApiPropertyOptional({ description: 'UUID na Curseduca' })
  uuid?: string | null;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ description: 'Slug do curso (chave principal para consulta)' })
  slug?: string | null;

  @ApiPropertyOptional()
  imageUrl?: string | null;

  @ApiPropertyOptional()
  categoryName?: string | null;

  @ApiPropertyOptional()
  categorySlug?: string | null;

  @ApiPropertyOptional()
  typeName?: string | null;

  @ApiPropertyOptional()
  workload?: string | null;

  @ApiPropertyOptional()
  permission?: number | null;

  @ApiPropertyOptional()
  situation?: number | null;

  @ApiPropertyOptional()
  createdAtCurseduca?: Date | null;
}

export class CourseListResponseDto {
  @ApiProperty({ type: () => PaginationMetadataDto })
  metadata!: PaginationMetadataDto;

  @ApiProperty({ type: () => [CourseDto] })
  data!: CourseDto[];
}
