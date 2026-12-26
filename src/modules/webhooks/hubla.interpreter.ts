import { z } from 'zod';

import { addDays, Interpretation, normalizeEmail } from './purchase-event';

// Só o que usamos, e tudo opcional: a Hubla avisa que pode mandar valores e
// campos novos sem mudar a versão. https://hubla.gitbook.io/docs/webhooks/eventos
const id = z.string().nullish().catch(undefined);
const text = z.string().nullish().catch(undefined);
const person = z
  .object({ email: text, firstName: text, lastName: text })
  .nullish()
  .catch(undefined);
const product = z.object({
  id,
  offers: z.array(z.object({ id })).nullish().catch(undefined),
});

const payloadSchema = z.object({
  type: z.string(),
  event: z.object({
    product: z.object({ id }).nullish().catch(undefined),
    products: z.array(product).nullish().catch(undefined),
    user: person,
    subscription: z
      .object({
        id,
        type: text,
        status: text,
        credits: z.number().nullish().catch(undefined),
        version: z.number().int().nullish().catch(undefined),
        activatedAt: text,
        modifiedAt: text,
        payer: person,
        lastInvoice: z.object({ status: text }).nullish().catch(undefined),
      })
      .nullish()
      .catch(undefined),
    smartInstallment: z
      .object({
        subscriptionId: id,
        status: text,
        version: z.number().int().nullish().catch(undefined),
      })
      .nullish()
      .catch(undefined),
    invoice: z
      .object({ subscriptionId: id, saleDate: text, payer: person })
      .nullish()
      .catch(undefined),
  }),
});

type HublaEvent = z.infer<typeof payloadSchema>['event'];
type HublaSubscription = NonNullable<HublaEvent['subscription']>;

const SUBSCRIPTION_EVENTS = new Set([
  'subscription.activated',
  'subscription.deactivated',
  'customer.member_added',
  'customer.member_removed',
]);
const REFUND_STATUSES = new Set(['refunded', 'chargeback']);
// Criado, falhou e cancelado ficam de fora: quem encerra a compra é o aviso da assinatura.
const INSTALLMENT_OVERDUE = new Map([
  ['off_schedule', true],
  ['on_schedule', false],
  ['completed', false],
]);

export function interpretHubla(payload: unknown): Interpretation {
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) return { ignored: 'formato desconhecido' };
  const { type, event } = parsed.data;

  if (type === 'invoice.refunded') return interpretRefund(event);
  if (type.startsWith('smart_installment.')) return interpretInstallment(event);
  if (!SUBSCRIPTION_EVENTS.has(type)) return { ignored: `evento não tratado: ${type}` };

  const { subscription } = event;
  if (!subscription?.id) return { ignored: 'sem id da assinatura' };
  // O status diz a situação real, mesmo que o aviso chegue atrasado.
  if (subscription.status !== 'active' && subscription.status !== 'inactive') {
    return { ignored: `status desconhecido: ${subscription.status}` };
  }

  const active = subscription.status === 'active';
  const refunded = !active && REFUND_STATUSES.has(subscription.lastInvoice?.status ?? '');
  return {
    event: {
      ...common(event, subscription.payer),
      externalId: subscription.id,
      status: active ? 'ACTIVE' : 'REVOKED',
      reason: `hubla:${refunded ? subscription.lastInvoice?.status : type}`,
      refunded,
      version: subscription.version ?? undefined,
      purchasedAt: toDate(subscription.activatedAt),
      expiresAt: expiration(subscription),
    },
  };
}

function interpretInstallment({ smartInstallment }: HublaEvent): Interpretation {
  if (!smartInstallment?.subscriptionId) return { ignored: 'parcelamento sem id da assinatura' };
  const { status, version } = smartInstallment;
  const overdue = INSTALLMENT_OVERDUE.get(status ?? '');
  if (overdue === undefined) return { ignored: `parcelamento sem efeito no acesso: ${status}` };
  return {
    installment: {
      source: 'HUBLA',
      externalId: smartInstallment.subscriptionId,
      overdue,
      reason: `hubla:smart_installment.${status}`,
      version: version ?? undefined,
    },
  };
}

function interpretRefund(event: HublaEvent): Interpretation {
  const { invoice } = event;
  if (!invoice?.subscriptionId) return { ignored: 'reembolso sem id da assinatura' };
  return {
    event: {
      ...common(event, invoice.payer),
      externalId: invoice.subscriptionId,
      status: 'REVOKED',
      reason: 'hubla:invoice.refunded',
      refunded: true,
      purchasedAt: toDate(invoice.saleDate),
    },
  };
}

/** Cada crédito é um dia de acesso, conforme o "Tempo de acesso" da oferta. */
function expiration(subscription: HublaSubscription): Date | null {
  // A renovação não reenvia os créditos. Uma data aqui cortaria o aluno em dia;
  // quem encerra a recorrente é o aviso de desativação.
  if (subscription.type === 'recurring') return null;

  const from = toDate(subscription.modifiedAt) ?? toDate(subscription.activatedAt);
  const { credits } = subscription;
  return from && credits && credits > 0 ? addDays(from, credits) : null;
}

function common(event: HublaEvent, payer: HublaEvent['user']) {
  const products = event.products ?? [];
  const offerIds = compact(products.flatMap((p) => (p.offers ?? []).map((offer) => offer.id)));
  const name = [payer ?? event.user]
    .flatMap((p) => [p?.firstName, p?.lastName])
    .filter(Boolean)
    .join(' ')
    .trim();
  return {
    source: 'HUBLA' as const,
    // O de `user` é o da conta Hubla, que pode ser uma conta antiga da pessoa.
    email: normalizeEmail(payer?.email) ?? normalizeEmail(event.user?.email),
    name: name || undefined,
    offerIds: offerIds.length > 0 ? offerIds : compact([event.product?.id]),
    // Conforme o evento, vem o id do produto ou o da oferta principal dele.
    productIds: compact([...products.map((p) => p.id), event.product?.id]),
  };
}

function compact(ids: (string | null | undefined)[]): string[] {
  return [...new Set(ids.filter((value): value is string => Boolean(value)))];
}

function toDate(value: string | null | undefined): Date | undefined {
  const date = value ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
}
