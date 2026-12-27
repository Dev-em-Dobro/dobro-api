import { Injectable } from '@nestjs/common';

import { BuildersClubService } from '../../integrations/builders-club/builders-club.service';
import { PrismaService } from '../../prisma/prisma.service';
import { BUILDERS_CLUB_SLUG } from '../../seed/products.catalog';

const SOURCE = 'BUILDERS_CLUB';
// Cada aluno tem uma situação só no Builders, e não uma por compra.
const EXTERNAL_ID = 'membership';
// Navegar pelas aulas não pode virar uma consulta ao Builders por página.
const FRESH_MS = 60_000;
const MAX_REMEMBERED = 5_000;

/** Mantém no banco a última resposta do Builders Club sobre cada aluno. */
@Injectable()
export class BuildersAccessService {
  private readonly checkedAt = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly builders: BuildersClubService,
  ) {}

  /** false = o Builders não respondeu, e vale o que já estava gravado. */
  async refresh(email: string): Promise<boolean> {
    if (!this.builders.isEnabled) return true;
    if (Date.now() - (this.checkedAt.get(email) ?? 0) < FRESH_MS) return true;

    const membership = await this.builders.getMembership(email);
    if (!membership) return false;

    if (membership.isMember) await this.grant(email, membership.plan, membership.name);
    else await this.revoke(email);

    if (this.checkedAt.size >= MAX_REMEMBERED) this.checkedAt.clear();
    this.checkedAt.set(email, Date.now());
    return true;
  }

  private async grant(email: string, plan: string | null, name: string | null): Promise<void> {
    const product = await this.findProduct();
    if (!product) return;

    // Quem só tem o Builders nunca passou pela Curseduca: o cadastro nasce aqui.
    const member = await this.prisma.member.upsert({
      where: { email },
      create: { email, name: name ?? email },
      update: {},
      include: { accessGrants: { where: { source: SOURCE, productId: product.id } } },
    });
    const [current] = member.accessGrants;
    if (current?.status === 'ACTIVE' && current.plan === plan) return;

    await this.save(member.id, product.id, { plan, status: 'ACTIVE', statusReason: null });
  }

  private async revoke(email: string): Promise<void> {
    // Sem nenhum acesso ao Builders aqui, não há o que encerrar.
    const grants = await this.prisma.accessGrant.findMany({
      where: { member: { email }, product: { slug: BUILDERS_CLUB_SLUG } },
    });
    if (grants.length === 0) return;
    if (grants.find((g) => g.source === SOURCE)?.status === 'REVOKED') return;

    const [{ memberId, productId }] = grants;
    await this.save(memberId, productId, {
      status: 'REVOKED',
      statusReason: 'não é membro no Builders Club',
    });
  }

  private async save(
    memberId: number,
    productId: number,
    data: { plan?: string | null; status: 'ACTIVE' | 'REVOKED'; statusReason: string | null },
  ): Promise<void> {
    const key = { memberId, productId, source: SOURCE, externalId: EXTERNAL_ID } as const;
    await this.prisma.accessGrant.upsert({
      where: { memberId_productId_source_externalId: key },
      create: { ...key, ...data },
      update: { ...data, statusChangedAt: new Date() },
    });
  }

  private findProduct() {
    return this.prisma.product.findUnique({
      where: { slug: BUILDERS_CLUB_SLUG },
      select: { id: true },
    });
  }
}
