import { ApiProperty } from '@nestjs/swagger';

import { AccessSource, MemberStatus } from '../../../generated/prisma/enums';

export class AccessMemberDto {
  @ApiProperty({ description: 'ID local na dobro-api' })
  id!: number;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: MemberStatus, description: 'INACTIVE bloqueia todos os acessos' })
  status!: MemberStatus;
}

export class AccessGrantDto {
  @ApiProperty({ enum: AccessSource, description: 'Plataforma de onde veio o acesso' })
  source!: AccessSource;

  @ApiProperty({ description: 'Turma ou compra na plataforma de origem' })
  externalId!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Nome da turma, quando conhecido' })
  name!: string | null;

  @ApiProperty({ type: Date, nullable: true, description: 'null = sem expiração' })
  expiresAt!: Date | null;
}

export class AccessCourseDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ type: String, nullable: true })
  slug!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Projetos',
    description: 'Seção da vitrine. Os cursos vêm em ordem, com os da mesma seção juntos',
  })
  section!: string | null;
}

export class ProductAccessDto {
  @ApiProperty({ example: 'devquest' })
  slug!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'false = mostrar o card com cadeado e link para salesUrl' })
  hasAccess!: boolean;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Quando o acesso termina. Com hasAccess=true, null = sem expiração',
  })
  expiresAt!: Date | null;

  @ApiProperty({ type: [String], description: 'Níveis liberados, ex.: ["elite"]' })
  plans!: string[];

  @ApiProperty({ type: String, nullable: true, description: 'Página de vendas' })
  salesUrl!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Plataforma própria do produto. null = os cursos são abertos aqui',
  })
  platformUrl!: string | null;

  @ApiProperty({ type: () => [AccessGrantDto], description: 'Turmas e compras valendo agora' })
  grants!: AccessGrantDto[];

  @ApiProperty({ type: () => [AccessCourseDto], description: 'Cursos que o produto inclui' })
  courses!: AccessCourseDto[];
}

export class MemberAccessDto {
  @ApiProperty({ type: () => AccessMemberDto })
  member!: AccessMemberDto;

  @ApiProperty({ type: () => [ProductAccessDto] })
  products!: ProductAccessDto[];
}
