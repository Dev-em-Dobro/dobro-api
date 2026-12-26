import { normalizeEmail } from '../../modules/webhooks/purchase-event';
import { PRODUCT_CATALOG } from '../products.catalog';

import type { HistoricPurchase, PurchaseSituation } from './history.types';
import { parseDate, Row, toRows } from './spreadsheet';

const COLUMNS = {
  orderId: 'ID do Pedido',
  product: 'Nome do Produto',
  offer: 'Nome da Oferta',
  name: 'Nome do Cliente',
  email: 'E-mail do Cliente',
  status: 'Status Pedido',
  cancellation: 'Status Cancelamento',
  situation: 'Situação',
  confirmedAt: 'Data Efetivado',
};
const OVERDUE = ['Em Atraso', 'Negativado', 'Protestado'];

const normalize = (label: string) => label.replace(/\s+/g, ' ').trim().toLowerCase();

// O arquivo não traz o código da oferta: achamos pelo nome do produto e da oferta.
const OFFERS = new Map(
  PRODUCT_CATALOG.flatMap((product) => product.tmb ?? []).flatMap((offer) =>
    offer.label ? [[normalize(offer.label), offer] as const] : [],
  ),
);

/** Relatório de pedidos da TMB. */
export function readTmb(table: unknown[][], file: string): HistoricPurchase[] {
  return toRows(table, Object.values(COLUMNS), file).map((row) => {
    const externalId = row[COLUMNS.orderId];
    const purchasedAt = parseDate(row[COLUMNS.confirmedAt]);
    if (!externalId || !purchasedAt) {
      throw new Error(`${file}: pedido "${externalId}" sem número ou sem data`);
    }
    const label = `${row[COLUMNS.product]} / ${row[COLUMNS.offer]}`;
    const offer = OFFERS.get(normalize(label));
    return {
      source: 'TMB' as const,
      externalId,
      situation: situationOf(row, file),
      label,
      offerIds: offer ? [offer.id] : [],
      productIds: [],
      email: normalizeEmail(row[COLUMNS.email]),
      name: row[COLUMNS.name] || undefined,
      purchasedAt,
      // Oferta cadastrada sem prazo não expira, como no webhook.
      accessDays: offer ? (offer.accessDays ?? null) : undefined,
    };
  });
}

function situationOf(row: Row, file: string): PurchaseSituation {
  const status = row[COLUMNS.status];
  const canceled =
    status === 'Cancelado' ||
    row[COLUMNS.cancellation] !== '' ||
    row[COLUMNS.situation] === 'Cancelado';
  if (canceled) return 'ENDED';
  if (status === 'Em Dia') return 'PAID';
  if (OVERDUE.includes(status)) return 'OVERDUE';
  throw new Error(`${file}: status de pedido desconhecido: ${status}`);
}
