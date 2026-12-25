import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { PaginationMetadataDto } from '../../../common/dto/pagination.dto';
import { MemberStatus } from '../../../generated/prisma/enums';

export class MemberDto {
  @ApiProperty({ description: 'ID local na dobro-api' })
  id!: number;

  @ApiPropertyOptional({ description: 'ID original na Curseduca (quando disponível)' })
  curseducaId?: number | null;

  @ApiPropertyOptional({ description: 'UUID na Curseduca (quando disponível)' })
  uuid?: string | null;

  @ApiProperty({ description: 'E-mail do aluno (chave única, normalizado em lower-case)' })
  email!: string;

  @ApiProperty({ description: 'Nome do aluno' })
  name!: string;

  @ApiProperty({ enum: MemberStatus, description: 'INACTIVE bloqueia todos os acessos' })
  status!: MemberStatus;

  @ApiPropertyOptional({ description: 'Data em que o aluno foi criado na Curseduca' })
  createdAtCurseduca?: Date | null;

  @ApiProperty({ description: 'Data em que o registro foi criado na dobro-api' })
  createdAt!: Date;

  @ApiProperty({ description: 'Data da última atualização do registro na dobro-api' })
  updatedAt!: Date;
}

export class MemberListResponseDto {
  @ApiProperty({ type: () => PaginationMetadataDto })
  metadata!: PaginationMetadataDto;

  @ApiProperty({ type: () => [MemberDto] })
  data!: MemberDto[];
}
