import type { AccessSource, AccessStatus } from '../../generated/prisma/enums';

/** Situação de uma compra, no mesmo formato para qualquer plataforma. */
export interface PurchaseEvent {
  source: Extract<AccessSource, 'HUBLA' | 'TMB'>;
  // Assinatura (Hubla) ou pedido (TMB).
  externalId: string;
  status: AccessStatus;
  reason: string;
  // Reembolso ou chargeback: encerra também o acesso que a compra deu na Curseduca.
  refunded: boolean;
  // Contador da plataforma. Permite descartar um aviso antigo que chegou atrasado.
  version?: number;
  // E-mail digitado na compra: é com ele que a pessoa vai entrar.
  email?: string;
  name?: string;
  purchasedAt?: Date;
  // undefined = a plataforma não informa; vale o prazo do cadastro (`accessDays`).
  expiresAt?: Date | null;
  offerIds: string[];
  productIds: string[];
}

/** Situação das parcelas de uma compra. Só na Hubla: a TMB informa isso na própria venda. */
export interface InstallmentEvent {
  source: 'HUBLA';
  externalId: string;
  overdue: boolean;
  reason: string;
  // Contador do parcelamento, que não é o mesmo da assinatura.
  version?: number;
}

export type Interpretation =
  { event: PurchaseEvent } | { installment: InstallmentEvent } | { ignored: string };

export function normalizeEmail(raw: string | null | undefined): string | undefined {
  const email = (raw ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
