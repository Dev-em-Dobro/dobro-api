import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';

import { ListMembersQueryDto } from './dto/list-members-query.dto';
import { MemberDto, MemberListResponseDto } from './dto/member.dto';
import { MembersService } from './members.service';

@ApiTags('Members')
@ApiSecurity('api-key')
@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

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

  @Get(':id')
  @ApiOperation({ summary: 'Detalhes de um aluno pelo id local' })
  @ApiParam({ name: 'id', description: 'ID local na dobro-api' })
  @ApiOkResponse({ type: MemberDto })
  async getById(@Param('id', ParseIntPipe) id: number): Promise<MemberDto> {
    return this.membersService.getById(id);
  }
}
