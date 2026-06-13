import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Número de registros a retornar',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Número de registros a pular',
    minimum: 0,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

export class PaginationMetadataDto {
  @ApiProperty({ description: 'Total de registros disponíveis' })
  totalCount!: number;

  @ApiProperty({ description: 'Há mais páginas após esta' })
  hasMore!: boolean;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  offset!: number;
}
