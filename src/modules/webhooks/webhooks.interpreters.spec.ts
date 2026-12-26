import { interpretHubla } from './hubla.interpreter';
import type { Interpretation } from './purchase-event';
import { interpretTmb } from './tmb.interpreter';

const read = (result: Interpretation) => ('event' in result ? result.event : result);

// Mesmo formato da documentação da Hubla, com dados fictícios.
function hubla(type: string, subscription: object = {}, event: object = {}) {
  return {
    type,
    version: '2.0.0',
    event: {
      product: { id: 'oferta-principal' },
      products: [{ id: 'oferta-principal', offers: [{ id: 'oferta-2-anos', cohorts: [] }] }],
      subscription: {
        id: 'assinatura-1',
        type: 'one_time',
        status: 'active',
        credits: 730,
        version: 3,
        activatedAt: '2026-12-25T10:00:00.000Z',
        modifiedAt: '2026-12-25T10:00:00.000Z',
        payer: { firstName: 'Ana', lastName: 'Exemplo', email: 'Ana@Example.com' },
        lastInvoice: { status: 'paid' },
        ...subscription,
      },
      user: { firstName: 'Ana', email: 'conta-antiga@example.com' },
      ...event,
    },
  };
}

describe('interpretHubla', () => {
  it('converte os créditos na data de expiração', () => {
    expect(read(interpretHubla(hubla('customer.member_added')))).toMatchObject({
      externalId: 'assinatura-1',
      status: 'ACTIVE',
      version: 3,
      email: 'ana@example.com',
      name: 'Ana Exemplo',
      offerIds: ['oferta-2-anos'],
      productIds: ['oferta-principal'],
      expiresAt: new Date('2028-12-24T10:00:00.000Z'),
    });
  });

  it('não põe data em assinatura recorrente: ela termina pelo aviso de desativação', () => {
    const payload = hubla('subscription.activated', { type: 'recurring', credits: 31 });
    expect(read(interpretHubla(payload))).toMatchObject({ status: 'ACTIVE', expiresAt: null });
  });

  it('segue o status da assinatura, e não o nome do aviso', () => {
    const payload = hubla('customer.member_added', { status: 'inactive', version: 9 });
    expect(read(interpretHubla(payload))).toMatchObject({ status: 'REVOKED', refunded: false });
  });

  it('separa reembolso de fim do período', () => {
    const ended = hubla('customer.member_removed', { status: 'inactive', credits: 0 });
    const refunded = hubla('customer.member_removed', {
      status: 'inactive',
      lastInvoice: { status: 'chargeback' },
    });
    expect(read(interpretHubla(ended))).toMatchObject({ status: 'REVOKED', refunded: false });
    expect(read(interpretHubla(refunded))).toMatchObject({ status: 'REVOKED', refunded: true });
  });

  it('trata a fatura reembolsada', () => {
    const payload = hubla('invoice.refunded', undefined, {
      subscription: undefined,
      invoice: {
        subscriptionId: 'assinatura-1',
        saleDate: '2026-12-25T10:00:00.000Z',
        payer: { email: 'ana@example.com' },
      },
    });
    expect(read(interpretHubla(payload))).toMatchObject({
      externalId: 'assinatura-1',
      status: 'REVOKED',
      refunded: true,
      purchasedAt: new Date('2026-12-25T10:00:00.000Z'),
    });
  });

  it.each([
    ['off_schedule', true],
    ['on_schedule', false],
    ['completed', false],
  ])('parcelamento %s → atraso: %s', (status, overdue) => {
    const payload = hubla(`smart_installment.${status}`, undefined, {
      subscription: undefined,
      smartInstallment: { id: 'parc-1', subscriptionId: 'assinatura-1', status, version: 4 },
    });
    expect(interpretHubla(payload)).toEqual({
      installment: {
        source: 'HUBLA',
        externalId: 'assinatura-1',
        overdue,
        reason: `hubla:smart_installment.${status}`,
        version: 4,
      },
    });
  });

  it.each(['created', 'aborted', 'canceled', 'novo'])('ignora parcelamento %s', (status) => {
    const smartInstallment = { subscriptionId: 'assinatura-1', status };
    const payload = hubla(`smart_installment.${status}`, undefined, { smartInstallment });
    expect(interpretHubla(payload)).toHaveProperty('ignored');
  });

  it.each([
    ['evento sem efeito no acesso', hubla('invoice.created')],
    ['status que não existia', hubla('subscription.activated', { status: 'paused' })],
    ['corpo vazio', {}],
    ['corpo que não é objeto', 'texto'],
  ])('ignora sem falhar: %s', (_, payload) => {
    expect(interpretHubla(payload)).toHaveProperty('ignored');
  });
});

describe('interpretTmb', () => {
  const sale = (status_pedido: string, status_financeiro: string) => ({
    pedido: 123,
    email: 'Ana@Example.com',
    cliente: 'Ana Exemplo',
    code: 'abc123',
    status_pedido,
    status_financeiro,
  });

  it.each([
    ['Efetivado', 'Adimplente', 'ACTIVE'],
    ['Efetivado', 'Inadimplente', 'SUSPENDED'],
    ['Efetivado', 'Inadimplência', 'SUSPENDED'],
    ['Cancelado', 'Adimplente', 'REVOKED'],
    ['Estornada', 'Inadimplente', 'REVOKED'],
  ])('%s + %s → %s', (order, financial, status) => {
    expect(read(interpretTmb(sale(order, financial)))).toMatchObject({
      externalId: '123',
      offerIds: ['ABC123'],
      email: 'ana@example.com',
      status,
    });
  });

  it('aceita a venda dentro de um envelope', () => {
    const result = interpretTmb({ data: sale('Efetivado', 'Adimplente') });
    expect(read(result)).toMatchObject({ externalId: '123', status: 'ACTIVE' });
  });

  it('ignora status que não muda o acesso e corpo inválido', () => {
    expect(interpretTmb(sale('Aguardando', ''))).toHaveProperty('ignored');
    expect(interpretTmb(null)).toHaveProperty('ignored');
    expect(interpretTmb({ email: 'a@b.co' })).toHaveProperty('ignored');
  });
});
