import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class ListMembersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filtro parcial por email ou nome (case-insensitive)',
    minLength: 2,
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  search?: string;
}
