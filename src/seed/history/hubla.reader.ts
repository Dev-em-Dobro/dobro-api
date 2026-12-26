import { addDays, normalizeEmail } from '../../modules/webhooks/purchase-event';

import type { HistoricPurchase, PurchaseSituation } from './history.types';
import { HUBLA_OFFER_INFO } from './hubla-offers';
import { parseDate, Row, toRows } from './spreadsheet';

const COLUMNS = {
  invoiceId: 'ID da fatura',
  status: 'Status da fatura',
  createdAt: 'Data de criação',
  paidAt: 'Data de pagamento',
  product: 'Nome do produto',
  offer: 'Nome da oferta',
  // Apesar do nome, a coluna traz o id da oferta.
  offerId: 'ID do produto',
  name: 'Nome do cliente',
  email: 'Email do cliente',
  subscriptionId: 'ID da assinatura',
  plan: 'Plano de assinatura',
  installment: 'Parcela do parcelamento inteligente',
};
const STATUSES = ['Paga', 'Não paga', 'Reembolsada', 'Chargeback'];

/** Relatório "Exportar faturas" da Hubla. Uma compra pode ter várias faturas. */
export function readHubla(
  tables: { file: string; table: unknown[][] }[],
  now: Date,
): HistoricPurchase[] {
  // Os períodos exportados podem se sobrepor.
  const invoices = new Map<string, Row>();
  for (const { file, table } of tables) {
    for (const row of toRows(table, Object.values(COLUMNS), file)) {
      if (!STATUSES.includes(row[COLUMNS.status])) {
        throw new Error(`${file}: status de fatura desconhecido: ${row[COLUMNS.status]}`);
      }
      if (!row[COLUMNS.subscriptionId]) throw new Error(`${file}: fatura sem assinatura`);
      invoices.set(row[COLUMNS.invoiceId], row);
    }
  }

  const bySubscription = new Map<string, Row[]>();
  for (const row of invoices.values()) {
    const key = row[COLUMNS.subscriptionId];
    bySubscription.set(key, [...(bySubscription.get(key) ?? []), row]);
  }

  return [...bySubscription].map(([externalId, rows]) => {
    const sorted = rows
      .map((row) => ({ row, at: dateOf(row, COLUMNS.createdAt) }))
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .map(({ row }) => row);
    const firstPaid = sorted.find((row) => row[COLUMNS.status] === 'Paga');
    const row = firstPaid ?? sorted[0];
    const offerId = row[COLUMNS.offerId];
    const info = HUBLA_OFFER_INFO.get(offerId);
    return {
      source: 'HUBLA' as const,
      externalId,
      situation: situationOf(sorted, now),
      label: `${row[COLUMNS.product]} / ${row[COLUMNS.offer]}`,
      offerIds: [offerId],
      productIds: info ? [info.productId] : [],
      email: normalizeEmail(row[COLUMNS.email]),
      name: row[COLUMNS.name] || undefined,
      purchasedAt: dateOf(row, firstPaid ? COLUMNS.paidAt : COLUMNS.createdAt),
      accessDays: info?.accessDays,
    };
  });
}

function situationOf(rows: Row[], now: Date): PurchaseSituation {
  const has = (...statuses: string[]) => rows.some((row) => statuses.includes(row[COLUMNS.status]));
  if (has('Reembolsada', 'Chargeback')) return 'ENDED';
  if (!has('Paga')) return 'UNPAID';
  if (rows.some((row) => row[COLUMNS.plan] === 'Mensal')) return 'RECURRING';
  return hasOverdueInstallment(rows, now) ? 'OVERDUE' : 'PAID';
}

function hasOverdueInstallment(rows: Row[], now: Date): boolean {
  const installments = rows.filter((row) => row[COLUMNS.installment] !== '');
  const numbers = (status: string) =>
    installments
      .filter((row) => row[COLUMNS.status] === status)
      .map((row) => Number(row[COLUMNS.installment]));
  const paid = new Set(numbers('Paga'));
  return numbers('Não paga').some((number) => {
    if (paid.has(number)) return false;
    // Tentativa de adiantar uma parcela futura não é atraso.
    const dueAt = addDays(dateOf(installments[0], COLUMNS.createdAt), (number - 1) * 30);
    return dueAt <= now;
  });
}

function dateOf(row: Row, column: string): Date {
  const date = parseDate(row[column]);
  if (!date) throw new Error(`Fatura ${row[COLUMNS.invoiceId]}: "${column}" inválida`);
  return date;
}
