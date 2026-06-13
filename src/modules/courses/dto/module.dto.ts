import { ApiProperty } from '@nestjs/swagger';

export class ModuleDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ description: 'ID sintético (ver ADR-0004)' })
  curseducaId!: number;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  order!: number;

  @ApiProperty()
  courseId!: number;

  @ApiProperty({ description: 'Quantidade de aulas neste módulo' })
  lessonsCount!: number;
}
