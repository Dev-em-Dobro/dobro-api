import { z } from 'zod';

import type { AccessStatus } from '../../generated/prisma/enums';

import { Interpretation, normalizeEmail } from './purchase-event';

// Formato observado na Comunidade Builders Club, que já recebe estes avisos.
const text = z.coerce.string().nullish().catch(undefined);
const saleSchema = z.object({
  pedido: text,
  id: text,
  email: text,
  cliente: text,
  code: text,
  status_pedido: text,
  status_financeiro: text,
});

const CANCELED = ['cancelad', 'estornad', 'reembolsad'];

export function interpretTmb(payload: unknown): Interpretation {
  const parsed = saleSchema.safeParse(unwrap(payload));
  if (!parsed.success) return { ignored: 'formato desconhecido' };
  const sale = parsed.data;

  const externalId = sale.pedido || sale.id;
  if (!externalId) return { ignored: 'sem número do pedido' };
  if (!sale.code) return { ignored: 'sem código da oferta' };

  const order = normalize(sale.status_pedido);
  const financial = normalize(sale.status_financeiro);
  const status = toStatus(order, financial);
  if (!status) return { ignored: `status sem efeito no acesso: ${order}/${financial}` };

  return {
    event: {
      source: 'TMB',
      externalId,
      status,
      reason: `tmb:${order}/${financial}`,
      refunded: status === 'REVOKED',
      email: normalizeEmail(sale.email),
      name: sale.cliente?.trim() || undefined,
      offerIds: [sale.code.trim().toUpperCase()],
      productIds: [],
    },
  };
}

function toStatus(order: string, financial: string): AccessStatus | undefined {
  if (CANCELED.some((prefix) => order.startsWith(prefix))) return 'REVOKED';
  // Reversível: ao regularizar, a TMB avisa e o acesso volta.
  if (financial.startsWith('inadimplen')) return 'SUSPENDED';
  if (order === 'efetivado' && financial === 'adimplente') return 'ACTIVE';
  return undefined;
}

/** A venda pode vir na raiz ou dentro de um envelope. */
function unwrap(payload: unknown): unknown {
  if (typeof payload !== 'object' || payload === null || 'code' in payload) return payload;
  const root = payload as Record<string, unknown>;
  return root.data ?? root.venda ?? root.pedido ?? root.event ?? payload;
}

function normalize(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}
