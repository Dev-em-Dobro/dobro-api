import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiSecurity, ApiTags } from '@nestjs/swagger';

import { ListMembersQueryDto } from './dto/list-members-query.dto';
import { MemberAccessDto } from './dto/member-access.dto';
import { MemberDto, MemberListResponseDto } from './dto/member.dto';
import { MemberAccessService } from './member-access.service';
import { MembersService } from './members.service';

@ApiTags('Members')
@ApiSecurity('api-key')
@Controller('members')
export class MembersController {
  constructor(
    private readonly membersService: MembersService,
    private readonly memberAccessService: MemberAccessService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lista alunos (paginado, com busca opcional por nome/email)',
  })
  @ApiOkResponse({ type: MemberListResponseDto })
  async list(@Query() query: ListMembersQueryDto): Promise<MemberListResponseDto> {
    return this.membersService.list(query);
  }

  @Get('by-email/:email')
  @ApiOperation({ summary: 'Detalhes de um aluno pelo email' })
  @ApiParam({ name: 'email', example: 'aluno@exemplo.com' })
  @ApiOkResponse({ type: MemberDto })
  async getByEmail(@Param('email') email: string): Promise<MemberDto> {
    return this.membersService.getByEmail(email);
  }

  @Get('by-email/:email/access')
  @ApiOperation({
    summary: 'Produtos do aluno, com turmas, expiração e cursos, mais os que estão à venda',
  })
  @ApiParam({ name: 'email', example: 'aluno@exemplo.com' })
  @ApiOkResponse({ type: MemberAccessDto })
  async getAccess(@Param('email') email: string): Promise<MemberAccessDto> {
    return this.memberAccessService.getByEmail(email);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhes de um aluno pelo id local' })
  @ApiParam({ name: 'id', description: 'ID local na dobro-api' })
  @ApiOkResponse({ type: MemberDto })
  async getById(@Param('id', ParseIntPipe) id: number): Promise<MemberDto> {
    return this.membersService.getById(id);
  }
}
