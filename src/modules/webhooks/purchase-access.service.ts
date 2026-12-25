import { Injectable, Logger } from '@nestjs/common';

import type {
  AccessGrant,
  Member,
  Prisma,
  ProductExternalRef,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { HUBLA_OFFERS_WITHOUT_ACCESS } from '../../seed/products.catalog';

import { addDays, PurchaseEvent } from './purchase-event';

export interface PurchaseResult {
  applied: boolean;
  detail: string;
}

type Tx = Prisma.TransactionClient;

/** Aplica nos acessos do aluno o que aconteceu com uma compra. */
@Injectable()
export class PurchaseAccessService {
  private readonly logger = new Logger(PurchaseAccessService.name);

  constructor(private readonly prisma: PrismaService) {}

  async apply(event: PurchaseEvent): Promise<PurchaseResult> {
    const refs = await this.findRefs(event);

    return this.prisma.$transaction(async (tx) => {
      // A plataforma manda vários avisos da mesma compra ao mesmo tempo.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${event.source}:${event.externalId}`}))`;

      const current = await tx.accessGrant.findMany({
        where: { source: event.source, externalId: event.externalId },
      });
      if (refs.length === 0 && current.length === 0) {
        const ids = [...event.offerIds, ...event.productIds].join(', ');
        this.logger.warn(`${event.source}: oferta sem acesso cadastrado (${ids})`);
        return { applied: false, detail: `oferta sem acesso cadastrado: ${ids}` };
      }
      if (current.length > 0 && current.every((grant) => isOutdated(grant, event))) {
        return { applied: false, detail: 'aviso antigo ou repetido' };
      }

      const member = await this.findOrCreateMember(tx, event, current);
      if (!member) return { applied: false, detail: 'sem e-mail válido' };

      await this.saveGrants(tx, event, member.id, refs, current);
      if (event.status === 'ACTIVE' && member.status === 'INACTIVE') {
        await tx.member.update({ where: { id: member.id }, data: { status: 'ACTIVE' } });
      }

      const detail = event.refunded
        ? await this.endCurseducaAccess(tx, event, member.id, refs, current)
        : '';
      return { applied: true, detail: `${event.reason}${detail}` };
    });
  }

  /** A oferta comprada decide. Sem ela no cadastro, vale o produto inteiro. */
  private async findRefs(event: PurchaseEvent): Promise<ProductExternalRef[]> {
    const { source, offerIds, productIds } = event;
    // Sem isto, a oferta herdaria o acesso do produto a que pertence.
    if (
      source === 'HUBLA' &&
      offerIds.length > 0 &&
      offerIds.every((id) => HUBLA_OFFERS_WITHOUT_ACCESS.includes(id))
    ) {
      return [];
    }
    const refs = await this.prisma.productExternalRef.findMany({
      where: { source, externalId: { in: [...offerIds, ...productIds] } },
    });
    const byOffer = refs.filter((ref) => offerIds.includes(ref.externalId));
    // Cadastro com nível (pro, elite) vale só para aquela oferta: uma oferta nova
    // não pode herdar o nível da oferta principal do produto.
    const found = byOffer.length > 0 ? byOffer : refs.filter((ref) => ref.plan === null);
    return [...new Map(found.map((ref) => [ref.productId, ref])).values()];
  }

  private async findOrCreateMember(
    tx: Tx,
    event: PurchaseEvent,
    current: AccessGrant[],
  ): Promise<Member | null> {
    if (current.length > 0) {
      return tx.member.findUnique({ where: { id: current[0].memberId } });
    }
    const { email } = event;
    if (!email) return null;
    return tx.member.upsert({
      where: { email },
      create: { email, name: event.name ?? email },
      update: {},
    });
  }

  private async saveGrants(
    tx: Tx,
    event: PurchaseEvent,
    memberId: number,
    refs: ProductExternalRef[],
    current: AccessGrant[],
  ): Promise<void> {
    const { source, externalId, status, reason: statusReason, version } = event;

    for (const grant of current) {
      const ref = refs.find((r) => r.productId === grant.productId);
      await tx.accessGrant.update({
        where: { id: grant.id },
        data: {
          status,
          statusReason,
          ...(grant.status === status ? {} : { statusChangedAt: new Date() }),
          sourceVersion: version ?? grant.sourceVersion,
          ...(status === 'ACTIVE' && {
            plan: ref ? ref.plan : grant.plan,
            // Sem data da plataforma, mantém a da compra: regularizar não estende o prazo.
            expiresAt: event.expiresAt === undefined ? grant.expiresAt : event.expiresAt,
          }),
        },
      });
    }

    const known = new Set(current.map((grant) => grant.productId));
    const startsAt = event.purchasedAt ?? new Date();
    await tx.accessGrant.createMany({
      data: refs
        .filter((ref) => !known.has(ref.productId))
        .map((ref) => ({
          memberId,
          productId: ref.productId,
          source,
          externalId,
          plan: ref.plan,
          status,
          statusReason,
          sourceVersion: version,
          startsAt,
          expiresAt:
            event.expiresAt !== undefined
              ? event.expiresAt
              : ref.accessDays
                ? addDays(startsAt, ref.accessDays)
                : null,
        })),
    });
  }

  /**
   * A mesma compra também deu acesso na Curseduca, e ele foi importado como turma.
   * Sem encerrá-lo, o aluno reembolsado continuaria entrando.
   *
   * Não há código em comum entre as duas: ligamos pela data de entrada na turma.
   * Se nenhuma bater, não arriscamos tirar outro acesso do aluno e deixamos registrado.
   */
  private async endCurseducaAccess(
    tx: Tx,
    event: PurchaseEvent,
    memberId: number,
    refs: ProductExternalRef[],
    current: AccessGrant[],
  ): Promise<string> {
    const grants = await tx.accessGrant.findMany({
      where: {
        memberId,
        source: 'CURSEDUCA',
        status: 'ACTIVE',
        productId: { in: refs.map((ref) => ref.productId) },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
    if (grants.length === 0) return '';

    const purchasedAt = current[0]?.startsAt ?? event.purchasedAt;
    const from = purchasedAt && addDays(purchasedAt, -1);
    const to = purchasedAt && addDays(purchasedAt, 3);
    const groups = grants
      .filter((g) => from && to && g.startsAt >= from && g.startsAt <= to)
      .map((g) => g.externalId);
    if (groups.length === 0) {
      this.logger.warn(
        `${event.source} ${event.externalId}: reembolso, mas o aluno id=${memberId} ainda tem acesso pela Curseduca`,
      );
      return '; CONFERIR: ainda tem acesso pela Curseduca';
    }

    // A turma pode liberar mais de um produto: encerra todos.
    await tx.accessGrant.updateMany({
      where: { memberId, source: 'CURSEDUCA', externalId: { in: groups } },
      data: { status: 'REVOKED', statusReason: event.reason, statusChangedAt: new Date() },
    });
    return `; turma(s) da Curseduca encerrada(s): ${[...new Set(groups)].join(', ')}`;
  }
}

function isOutdated(grant: AccessGrant, event: PurchaseEvent): boolean {
  const reopening = grant.status === 'REVOKED' && event.status !== 'REVOKED';
  // Sem contador não dá para saber a ordem: compra encerrada continua encerrada.
  if (event.version === undefined) return reopening;
  if (grant.sourceVersion === null) return false;
  return (
    event.version < grant.sourceVersion || (event.version === grant.sourceVersion && reopening)
  );
}
