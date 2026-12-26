import { Injectable, Logger } from '@nestjs/common';

import type {
  AccessGrant,
  Member,
  Prisma,
  ProductExternalRef,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { HUBLA_OFFERS_WITHOUT_ACCESS } from '../../seed/products.catalog';

import { addDays, InstallmentEvent, PurchaseEvent } from './purchase-event';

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
      const current = await this.lockPurchase(tx, event);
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

      const wasSuspended = current.some((grant) => grant.status === 'SUSPENDED');
      const purchase: CurseducaPurchase = {
        key: `${event.source} ${event.externalId}`,
        memberId: member.id,
        productIds: refs.map((ref) => ref.productId),
        purchasedAt: current[0]?.startsAt ?? event.purchasedAt,
      };
      let detail = '';
      if (event.refunded) {
        detail = await this.closeCurseducaAccess(tx, purchase, 'REVOKED', event.reason);
      } else if (event.status === 'SUSPENDED' && !wasSuspended) {
        detail = await this.closeCurseducaAccess(tx, purchase, 'SUSPENDED');
      } else if (event.status === 'ACTIVE' && wasSuspended && event.source !== 'HUBLA') {
        await this.restoreCurseducaAccess(tx, purchase);
      }
      return { applied: true, detail: `${event.reason}${detail}` };
    });
  }

  /** Parcela em atraso suspende a compra; em dia, devolve. Nunca reabre uma encerrada. */
  async applyInstallment(event: InstallmentEvent): Promise<PurchaseResult> {
    const { overdue, reason, version } = event;

    return this.prisma.$transaction(async (tx) => {
      const current = await this.lockPurchase(tx, event);
      if (current.length === 0) return { applied: false, detail: 'compra sem acesso registrado' };
      const open = current.filter((grant) => grant.status !== 'REVOKED');
      if (open.length === 0) return { applied: false, detail: 'compra já encerrada' };
      if (
        version !== undefined &&
        open.some((g) => g.installmentVersion !== null && version < g.installmentVersion)
      ) {
        return { applied: false, detail: 'aviso antigo ou repetido' };
      }

      const status = overdue ? 'SUSPENDED' : 'ACTIVE';
      const changed = open.filter((grant) => grant.status !== status);
      await tx.accessGrant.updateMany({
        where: { id: { in: open.map((grant) => grant.id) } },
        data: { installmentVersion: version },
      });
      if (changed.length === 0) return { applied: true, detail: reason };

      await tx.accessGrant.updateMany({
        where: { id: { in: changed.map((grant) => grant.id) } },
        data: { status, statusReason: reason, statusChangedAt: new Date() },
      });
      const purchase: CurseducaPurchase = {
        key: `${event.source} ${event.externalId}`,
        memberId: changed[0].memberId,
        productIds: changed.map((grant) => grant.productId),
        purchasedAt: changed[0].startsAt,
      };
      if (!overdue) {
        await this.restoreCurseducaAccess(tx, purchase);
        return { applied: true, detail: reason };
      }
      const detail = await this.closeCurseducaAccess(tx, purchase, 'SUSPENDED');
      return { applied: true, detail: `${reason}${detail}` };
    });
  }

  /** A plataforma manda vários avisos da mesma compra ao mesmo tempo. */
  private async lockPurchase(
    tx: Tx,
    { source, externalId }: Pick<PurchaseEvent, 'source' | 'externalId'>,
  ): Promise<AccessGrant[]> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${source}:${externalId}`}))`;
    return tx.accessGrant.findMany({ where: { source, externalId } });
  }

  private async findRefs(event: PurchaseEvent): Promise<ProductExternalRef[]> {
    const { source, offerIds, productIds } = event;
    const refs = await this.prisma.productExternalRef.findMany({
      where: { source, externalId: { in: [...offerIds, ...productIds] } },
    });
    return pickRefs(refs, event);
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
      // Na Hubla, quem suspende é o parcelamento, e só ele devolve o acesso.
      const overdue = source === 'HUBLA' && status === 'ACTIVE' && grant.status === 'SUSPENDED';
      await tx.accessGrant.update({
        where: { id: grant.id },
        data: {
          ...(!overdue && { status, statusReason }),
          ...(!overdue && grant.status !== status && { statusChangedAt: new Date() }),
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
   * Sem fechá-lo, o aluno reembolsado ou em atraso continuaria entrando.
   *
   * Não há código em comum entre as duas: ligamos pela data de entrada na turma.
   * Se nenhuma bater, não arriscamos tirar outro acesso do aluno e deixamos registrado.
   */
  private async closeCurseducaAccess(
    tx: Tx,
    purchase: CurseducaPurchase,
    status: 'SUSPENDED' | 'REVOKED',
    reason = suspensionReason(purchase),
  ): Promise<string> {
    const { memberId, productIds, purchasedAt } = purchase;
    const grants = await tx.accessGrant.findMany({
      where: {
        memberId,
        source: 'CURSEDUCA',
        productId: { in: productIds },
        AND: [
          { OR: [{ status: 'ACTIVE' }, { statusReason: suspensionReason(purchase) }] },
          { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
        ],
      },
    });
    if (grants.length === 0) return '';

    const groups = grants
      .filter((g) => purchasedAt && isSamePurchase(g.startsAt, purchasedAt))
      .map((g) => g.externalId);
    if (groups.length === 0) {
      this.logger.warn(
        `${purchase.key}: ${status}, mas o aluno id=${memberId} ainda tem acesso pela Curseduca`,
      );
      return '; CONFERIR: ainda tem acesso pela Curseduca';
    }

    // A turma pode liberar mais de um produto: fecha todos. O que já estava encerrado
    // por outro motivo fica como está.
    await tx.accessGrant.updateMany({
      where: {
        memberId,
        source: 'CURSEDUCA',
        externalId: { in: groups },
        status: { not: 'REVOKED' },
      },
      data: { status, statusReason: reason, statusChangedAt: new Date() },
    });
    const action = status === 'REVOKED' ? 'encerrada' : 'suspensa';
    return `; turma(s) da Curseduca ${action}(s): ${[...new Set(groups)].join(', ')}`;
  }

  /** Devolve só o que esta mesma compra suspendeu. */
  private async restoreCurseducaAccess(tx: Tx, purchase: CurseducaPurchase): Promise<void> {
    await tx.accessGrant.updateMany({
      where: {
        memberId: purchase.memberId,
        source: 'CURSEDUCA',
        status: 'SUSPENDED',
        statusReason: suspensionReason(purchase),
      },
      data: { status: 'ACTIVE', statusReason: null, statusChangedAt: new Date() },
    });
  }
}

interface CurseducaPurchase {
  // Plataforma e número da compra.
  key: string;
  memberId: number;
  productIds: number[];
  purchasedAt?: Date;
}

const suspensionReason = (purchase: CurseducaPurchase) => `em atraso: ${purchase.key}`;

/** A entrada na turma da Curseduca acontece logo depois da compra. */
export function isSamePurchase(enteredAt: Date, purchasedAt: Date): boolean {
  return enteredAt >= addDays(purchasedAt, -1) && enteredAt <= addDays(purchasedAt, 3);
}

/** A oferta comprada decide. Sem ela no cadastro, vale o produto inteiro. */
export function pickRefs<T extends Pick<ProductExternalRef, 'externalId' | 'productId' | 'plan'>>(
  refs: T[],
  { source, offerIds, productIds }: Pick<PurchaseEvent, 'source' | 'offerIds' | 'productIds'>,
): T[] {
  // Sem isto, a oferta herdaria o acesso do produto a que pertence.
  if (
    source === 'HUBLA' &&
    offerIds.length > 0 &&
    offerIds.every((id) => HUBLA_OFFERS_WITHOUT_ACCESS.includes(id))
  ) {
    return [];
  }
  const byOffer = refs.filter((ref) => offerIds.includes(ref.externalId));
  // Cadastro com nível (pro, elite) vale só para aquela oferta: uma oferta nova
  // não pode herdar o nível da oferta principal do produto.
  const found =
    byOffer.length > 0
      ? byOffer
      : refs.filter((ref) => productIds.includes(ref.externalId) && ref.plan === null);
  return [...new Map(found.map((ref) => [ref.productId, ref])).values()];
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
