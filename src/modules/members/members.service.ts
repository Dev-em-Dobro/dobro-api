import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import { ListMembersQueryDto } from './dto/list-members-query.dto';
import { MemberDto, MemberListResponseDto } from './dto/member.dto';

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListMembersQueryDto): Promise<MemberListResponseDto> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const where = this.buildWhere(query.search);

    const [totalCount, data] = await this.prisma.$transaction([
      this.prisma.member.count({ where }),
      this.prisma.member.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ name: 'asc' }],
      }),
    ]);

    return {
      metadata: {
        totalCount,
        hasMore: offset + data.length < totalCount,
        limit,
        offset,
      },
      data: data as MemberDto[],
    };
  }

  async getByEmail(email: string): Promise<MemberDto> {
    const normalized = email.trim().toLowerCase();
    const member = await this.prisma.member.findUnique({
      where: { email: normalized },
    });
    if (!member) {
      throw new NotFoundException(`Aluno com email="${normalized}" não encontrado`);
    }
    return member as MemberDto;
  }

  async getById(id: number): Promise<MemberDto> {
    const member = await this.prisma.member.findUnique({ where: { id } });
    if (!member) {
      throw new NotFoundException(`Aluno com id=${id} não encontrado`);
    }
    return member as MemberDto;
  }

  private buildWhere(search?: string): Prisma.MemberWhereInput | undefined {
    if (!search) return undefined;
    const trimmed = search.trim();
    if (!trimmed) return undefined;
    return {
      OR: [
        { email: { contains: trimmed, mode: 'insensitive' } },
        { name: { contains: trimmed, mode: 'insensitive' } },
      ],
    };
  }
}
