import type { PurchaseEvent } from '../../modules/webhooks/purchase-event';

/** Marca os acessos criados pela importação. Só estes podem ser alterados por ela. */
export const HISTORY_REASON_PREFIX = 'historico:';

export type PurchaseSituation =
  | 'PAID'
  | 'OVERDUE'
  // Reembolsada, contestada ou cancelada.
  | 'ENDED'
  // Nunca paga: não é uma compra.
  | 'UNPAID'
  // Assinatura mensal: o arquivo não diz se ela continua ativa.
  | 'RECURRING';

/** Uma compra lida do arquivo de uma plataforma. */
export interface HistoricPurchase {
  source: PurchaseEvent['source'];
  // O mesmo código que o webhook usa: assinatura (Hubla) ou pedido (TMB).
  externalId: string;
  situation: PurchaseSituation;
  // "Produto / Oferta"
  label: string;
  offerIds: string[];
  productIds: string[];
  email?: string;
  name?: string;
  purchasedAt: Date;
  // null = vitalício. undefined = prazo desconhecido.
  accessDays?: number | null;
}
