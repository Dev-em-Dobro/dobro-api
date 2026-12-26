import type { AccessGrant, Member, ProductExternalRef } from '../../generated/prisma/client';
import type { AccessStatus } from '../../generated/prisma/enums';
import { ProductAccess, resolveProductAccess } from '../../common/access/access.rules';
import { isSamePurchase, pickRefs } from '../../modules/webhooks/purchase-access.service';
import { addDays } from '../../modules/webhooks/purchase-event';

import { HISTORY_REASON_PREFIX, HistoricPurchase } from './history.types';

export type Finding =
  // Entram sem conferência
  | 'SEM_MUDANCA'
  | 'SO_REGISTRO'
  | 'BUILDERS'
  // Mudam o acesso do aluno
  | 'GANHA_ACESSO'
  | 'GANHA_PRAZO'
  | 'CONTA_NOVA'
  // Ficam como estão, para você decidir
  | 'EM_ATRASO_COM_ACESSO'
  | 'EM_ATRASO_SEM_ACESSO'
  | 'ENCERRADA_COM_ACESSO'
  | 'ALUNO_INATIVO'
  | 'SEM_CADASTRO'
  | 'MENSAL'
  | 'SEM_EMAIL'
  // Nada a fazer
  | 'ENCERRADA'
  | 'NAO_PAGA'
  | 'JA_NO_WEBHOOK';

export interface Context {
  refs: Pick<ProductExternalRef, 'externalId' | 'productId' | 'plan'>[];
  // Produtos que alguma turma da Curseduca libera: só neles dá para comparar.
  comparableProducts: Set<number>;
  member?: Pick<Member, 'status'>;
  curseducaGrants: AccessGrant[];
  // Acessos já gravados para esta mesma compra.
  current: AccessGrant[];
  now: Date;
}

export interface DesiredGrant {
  productId: number;
  plan: string | null;
  status: AccessStatus;
  statusReason: string;
  startsAt: Date;
  expiresAt: Date | null;
}

export interface Plan {
  finding: Finding;
  grants: DesiredGrant[];
  expiresAt?: Date | null;
  // Acesso atual pela Curseduca. undefined = não tem.
  curseduca?: ProductAccess;
}

// Diferença de horário entre a compra e a entrada na turma não é ganho de prazo.
const TOLERANCE_DAYS = 7;

/**
 * O que fazer com uma compra antiga.
 *
 * A importação só acrescenta. Quem está em atraso ou foi reembolsado continua como
 * está na Curseduca e aparece no relatório.
 */
export function planPurchase(purchase: HistoricPurchase, context: Context): Plan {
  const { situation, purchasedAt, accessDays } = purchase;
  const { member, current, now } = context;
  const nothing = (finding: Finding): Plan => ({ finding, grants: [] });

  if (situation === 'UNPAID') return nothing('NAO_PAGA');
  // O webhook sabe mais do que o arquivo.
  if (current.some((g) => !g.statusReason?.startsWith(HISTORY_REASON_PREFIX))) {
    return nothing('JA_NO_WEBHOOK');
  }

  const refs = pickRefs(context.refs, purchase);
  const compared = refs.filter((ref) => context.comparableProducts.has(ref.productId));
  const access = member ? resolveProductAccess(member, context.curseducaGrants, now) : [];
  const curseduca = access.find((a) => compared.some((ref) => ref.productId === a.productId));
  const grantsWith = (status: AccessStatus, expiresAt: Date | null): DesiredGrant[] =>
    refs.map(({ productId, plan }) => ({
      productId,
      plan,
      status,
      statusReason: `${HISTORY_REASON_PREFIX}${REASONS[status]}`,
      startsAt: purchasedAt,
      expiresAt,
    }));

  if (situation === 'ENDED') {
    const stillOpen = context.curseducaGrants.some(
      (grant) =>
        access.some((a) => a.productId === grant.productId) &&
        compared.some((ref) => ref.productId === grant.productId) &&
        grant.status === 'ACTIVE' &&
        (grant.expiresAt === null || grant.expiresAt > now) &&
        isSamePurchase(grant.startsAt, purchasedAt),
    );
    return {
      finding: stillOpen ? 'ENCERRADA_COM_ACESSO' : 'ENCERRADA',
      // Só se uma importação anterior a trouxe como paga.
      grants: current.length > 0 ? grantsWith('REVOKED', current[0].expiresAt) : [],
      curseduca,
    };
  }

  if (refs.length === 0) return nothing('SEM_CADASTRO');
  if (situation === 'RECURRING') return nothing('MENSAL');
  if (accessDays === undefined) return nothing('SEM_CADASTRO');
  if (!purchase.email) return nothing('SEM_EMAIL');

  const expiresAt = accessDays === null ? null : addDays(purchasedAt, accessDays);
  const inEffect = expiresAt === null || expiresAt > now;
  const plan = (finding: Finding, status?: AccessStatus): Plan => ({
    finding,
    grants: status ? grantsWith(status, expiresAt) : [],
    expiresAt,
    curseduca,
  });

  if (situation === 'OVERDUE') {
    // Fica gravada como suspensa para que, ao regularizar, volte com o prazo da
    // compra. Isso não mexe no acesso que o aluno já tem pela Curseduca.
    const finding = curseduca ? 'EM_ATRASO_COM_ACESSO' : 'EM_ATRASO_SEM_ACESSO';
    return plan(finding, member ? 'SUSPENDED' : undefined);
  }
  if (!member) return inEffect ? plan('CONTA_NOVA', 'ACTIVE') : plan('SO_REGISTRO');
  if (member.status === 'INACTIVE') return plan(inEffect ? 'ALUNO_INATIVO' : 'SO_REGISTRO');
  if (!inEffect) return plan('SO_REGISTRO', 'ACTIVE');
  if (compared.length === 0) return plan('BUILDERS', 'ACTIVE');

  const missing = compared.some((ref) => !access.some((a) => a.productId === ref.productId));
  if (missing) return plan('GANHA_ACESSO', 'ACTIVE');
  const extended =
    curseduca!.expiresAt !== null &&
    (expiresAt === null || expiresAt > addDays(curseduca!.expiresAt, TOLERANCE_DAYS));
  return plan(extended ? 'GANHA_PRAZO' : 'SEM_MUDANCA', 'ACTIVE');
}

const REASONS: Record<AccessStatus, string> = {
  ACTIVE: 'paga',
  SUSPENDED: 'em-atraso',
  REVOKED: 'encerrada',
};

/** Prazo que a Curseduca deu para esta compra, em anos. undefined = turma não encontrada. */
export function curseducaYears(
  purchase: HistoricPurchase,
  grants: AccessGrant[],
  productIds: number[],
): string | undefined {
  const grant = grants.find(
    (g) => productIds.includes(g.productId) && isSamePurchase(g.startsAt, purchase.purchasedAt),
  );
  if (!grant) return undefined;
  return formatDays(
    grant.expiresAt && (grant.expiresAt.getTime() - grant.startsAt.getTime()) / 86_400_000,
  );
}

export function formatDays(days: number | null): string {
  if (days === null) return 'vitalício';
  if (days < 360) return `${Math.round(days / 30)} meses`;
  const years = Math.round((days / 365) * 10) / 10;
  return years === 1 ? '1 ano' : `${String(years).replace('.', ',')} anos`;
}
