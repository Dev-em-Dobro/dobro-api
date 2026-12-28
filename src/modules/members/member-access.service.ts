import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';

import {
  isGrantInEffect,
  resolveProductAccess,
  withBuildersClubAnswer,
} from '../../common/access/access.rules';
import { PrismaService } from '../../prisma/prisma.service';

import { BuildersAccessService } from './builders-access.service';
import { MemberAccessDto } from './dto/member-access.dto';

@Injectable()
export class MemberAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly buildersAccess: BuildersAccessService,
  ) {}

  /** O que o aluno vê em "Treinamentos": o que ele tem e o que está à venda. */
  async getByEmail(email: string): Promise<MemberAccessDto> {
    const normalized = email.trim().toLowerCase();
    const buildersAnswered = await this.buildersAccess.refresh(normalized);
    const member = await this.prisma.member.findUnique({
      where: { email: normalized },
      include: { accessGrants: true },
    });
    if (!member) {
      // Pode ser um membro só do Builders: na dúvida, não dizemos que ele não existe.
      if (!buildersAnswered) {
        throw new ServiceUnavailableException('Builders Club não respondeu. Tente de novo.');
      }
      throw new NotFoundException(`Aluno com email="${normalized}" não encontrado`);
    }

    const now = new Date();
    const memberGrants = withBuildersClubAnswer(member.accessGrants);
    const access = new Map(
      resolveProductAccess(member, memberGrants, now).map((a) => [a.productId, a]),
    );
    const products = await this.prisma.product.findMany({
      where: { OR: [{ isListed: true }, { id: { in: [...access.keys()] } }] },
      include: {
        externalRefs: true,
        courses: {
          include: { course: { select: { id: true, slug: true, title: true } } },
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { order: 'asc' },
    });

    return {
      member: { id: member.id, email: member.email, name: member.name, status: member.status },
      products: products.map((product) => {
        const current = access.get(product.id);
        const grants = current
          ? memberGrants.filter((g) => g.productId === product.id && isGrantInEffect(g, now))
          : [];
        return {
          slug: product.slug,
          name: product.name,
          hasAccess: current !== undefined,
          expiresAt: current?.expiresAt ?? null,
          plans: current?.plans ?? [],
          salesUrl: product.salesUrl,
          platformUrl: product.platformUrl,
          grants: grants.map(({ source, externalId, expiresAt }) => ({
            source,
            externalId,
            name:
              product.externalRefs.find((r) => r.source === source && r.externalId === externalId)
                ?.label ?? null,
            expiresAt,
          })),
          courses: product.courses.map(({ course, section }) => ({ ...course, section })),
        };
      }),
    };
  }
}
