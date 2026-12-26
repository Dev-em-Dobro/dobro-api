import type { AccessGrant } from '../../generated/prisma/client';
import { PRODUCT_CATALOG } from '../products.catalog';

import { Context, planPurchase } from './history.rules';
import type { HistoricPurchase } from './history.types';
import { HUBLA_OFFER_INFO } from './hubla-offers';
import { readHubla } from './hubla.reader';
import { parseCsv, parseDate } from './spreadsheet';
import { readTmb } from './tmb.reader';

const now = new Date('2026-12-25T12:00:00Z');

const HUBLA_HEADER = [
  'ID da fatura',
  'Status da fatura',
  'Data de criação',
  'Data de pagamento',
  'Nome do produto',
  'Nome da oferta',
  'ID do produto',
  'Nome do cliente',
  'Email do cliente',
  'ID da assinatura',
  'Plano de assinatura',
  'Parcela do parcelamento inteligente',
];
type Invoice = { status: string; date: string; installment?: number; plan?: string; id?: string };

function hubla(...invoices: Invoice[]) {
  const table = invoices.map(({ status, date, installment, plan, id }, index) => [
    id ?? `fatura-${index}`,
    status,
    `${date} 10:00:00`,
    status === 'Não paga' ? null : `${date} 11:00:00`,
    'DevQuest',
    'Renovação 2 anos',
    '4FUKpzWl5pKUEAFlFVvs',
    'Ana Exemplo',
    ' Ana@Example.com ',
    'assinatura-1',
    plan ?? 'Pagamento Único',
    installment ?? null,
  ]);
  return readHubla([{ file: 'faturas.xlsx', table: [HUBLA_HEADER, ...table] }], now);
}

describe('readHubla', () => {
  it('lê a compra com a data do primeiro pagamento e o prazo da oferta', () => {
    const [purchase] = hubla(
      { status: 'Não paga', date: '01/03/2026' },
      { status: 'Paga', date: '02/03/2026' },
    );
    expect(purchase).toMatchObject({
      externalId: 'assinatura-1',
      situation: 'PAID',
      email: 'ana@example.com',
      offerIds: ['4FUKpzWl5pKUEAFlFVvs'],
      productIds: ['WYTPsZFrs0Qv4CHBdgRC'],
      accessDays: 730,
      purchasedAt: new Date('2026-03-02T14:00:00Z'),
    });
  });

  it.each<[string, string, Invoice[]]>([
    ['nunca paga', 'UNPAID', [{ status: 'Não paga', date: '01/03/2026' }]],
    [
      'reembolso de uma parcela',
      'ENDED',
      [
        { status: 'Paga', date: '01/03/2026', installment: 1 },
        { status: 'Reembolsada', date: '01/04/2026', installment: 2 },
      ],
    ],
    [
      'parcela vencida',
      'OVERDUE',
      [
        { status: 'Paga', date: '01/03/2026', installment: 1 },
        { status: 'Não paga', date: '01/04/2026', installment: 2 },
        { status: 'Paga', date: '01/05/2026', installment: 3 },
      ],
    ],
    [
      'parcela paga na segunda tentativa',
      'PAID',
      [
        { status: 'Paga', date: '01/03/2026', installment: 1 },
        { status: 'Não paga', date: '01/04/2026', installment: 2 },
        { status: 'Paga', date: '05/04/2026', installment: 2 },
      ],
    ],
    [
      'tentativa de adiantar parcela futura',
      'PAID',
      [
        { status: 'Paga', date: '01/12/2026', installment: 1 },
        { status: 'Não paga', date: '10/12/2026', installment: 10 },
      ],
    ],
    ['mensal', 'RECURRING', [{ status: 'Paga', date: '01/03/2026', plan: 'Mensal' }]],
  ])('%s → %s', (_, situation, invoices) => {
    expect(hubla(...invoices)[0].situation).toBe(situation);
  });

  it('não conta duas vezes a fatura que está em dois arquivos', () => {
    const paid = { status: 'Paga', date: '01/03/2026', id: 'repetida' };
    expect(hubla(paid, paid)).toHaveLength(1);
  });

  it('para se faltar uma coluna ou surgir um status novo', () => {
    expect(() => readHubla([{ file: 'x.xlsx', table: [['ID da fatura']] }], now)).toThrow('faltam');
    expect(() => hubla({ status: 'Nova', date: '01/03/2026' })).toThrow('desconhecido: Nova');
  });
});

describe('readTmb', () => {
  const read = (status: string, cancellation = '', situation = 'Vigente', offer = 'PROMOCIONAL') =>
    readTmb(
      parseCsv(
        '\uFEFFID do Pedido;Nome do Produto;Nome da Oferta;Nome do Cliente;E-mail do Cliente;Status Pedido;Status Cancelamento;Situação;Data Efetivado\r\n' +
          `123;DevQuest 2.0;"${offer}";"Ana; Exemplo";Ana@Example.com;${status};${cancellation};${situation};01/03/2026 10:00:00\r\n`,
      ),
      'pedidos.csv',
    )[0];

  it('acha o código e o prazo da oferta pelo nome', () => {
    expect(read('Em Dia')).toMatchObject({
      externalId: '123',
      situation: 'PAID',
      name: 'Ana; Exemplo',
      offerIds: ['60L109281K5'],
      accessDays: 365,
    });
  });

  it.each([
    ['Em Atraso', '', 'Vigente', 'OVERDUE'],
    ['Negativado', '', 'Vigente', 'OVERDUE'],
    ['Protestado', '', 'Vigente', 'OVERDUE'],
    ['Cancelado', '', 'Quitado', 'ENDED'],
    ['Em Dia', 'Pedido Cancelado', 'Vigente', 'ENDED'],
  ])('%s + "%s" + %s → %s', (status, cancellation, situation, expected) => {
    expect(read(status, cancellation, situation).situation).toBe(expected);
  });

  it('deixa sem prazo a oferta que não está no cadastro', () => {
    expect(read('Em Dia', '', 'Vigente', 'Outra')).toMatchObject({ offerIds: [] });
    expect(read('Em Dia', '', 'Vigente', 'Outra').accessDays).toBeUndefined();
  });
});

describe('planPurchase', () => {
  const purchase: HistoricPurchase = {
    source: 'HUBLA',
    externalId: 'compra-1',
    situation: 'PAID',
    label: 'DevQuest / 2 anos',
    offerIds: ['oferta'],
    productIds: [],
    email: 'ana@example.com',
    purchasedAt: new Date('2026-03-01T12:00:00Z'),
    accessDays: 730,
  };
  const grant = (data: Partial<AccessGrant>) =>
    ({
      productId: 1,
      plan: null,
      source: 'CURSEDUCA',
      status: 'ACTIVE',
      statusReason: null,
      startsAt: new Date('2026-03-01T13:00:00Z'),
      expiresAt: new Date('2028-02-29T13:00:00Z'),
      ...data,
    }) as AccessGrant;
  const run = (data: Partial<HistoricPurchase> = {}, context: Partial<Context> = {}) =>
    planPurchase(
      { ...purchase, ...data },
      {
        refs: [{ externalId: 'oferta', productId: 1, plan: null }],
        comparableProducts: new Set([1]),
        member: { status: 'ACTIVE' },
        curseducaGrants: [grant({})],
        current: [],
        now,
        ...context,
      },
    );

  it('registra a compra que já bate com a Curseduca', () => {
    expect(run()).toMatchObject({
      finding: 'SEM_MUDANCA',
      grants: [
        {
          productId: 1,
          status: 'ACTIVE',
          statusReason: 'historico:paga',
          expiresAt: new Date('2028-02-29T12:00:00Z'),
        },
      ],
    });
  });

  it('aponta quem ganharia prazo, acesso ou conta', () => {
    const oneYear = [grant({ expiresAt: new Date('2027-03-01T13:00:00Z') })];
    expect(run({}, { curseducaGrants: oneYear }).finding).toBe('GANHA_PRAZO');
    expect(run({ accessDays: null }).finding).toBe('GANHA_PRAZO');
    expect(run({}, { curseducaGrants: [] }).finding).toBe('GANHA_ACESSO');
    expect(run({}, { member: undefined, curseducaGrants: [] }).finding).toBe('CONTA_NOVA');
  });

  it('não libera quem está em atraso, só guarda o prazo da compra', () => {
    const { finding, grants } = run({ situation: 'OVERDUE' });
    expect(finding).toBe('EM_ATRASO_COM_ACESSO');
    expect(grants).toMatchObject([{ status: 'SUSPENDED' }]);
    const semConta = run({ situation: 'OVERDUE' }, { member: undefined, curseducaGrants: [] });
    expect(semConta).toMatchObject({ finding: 'EM_ATRASO_SEM_ACESSO', grants: [] });
  });

  it('não reativa aluno inativo nem cria conta para compra vencida', () => {
    expect(run({}, { member: { status: 'INACTIVE' } })).toMatchObject({
      finding: 'ALUNO_INATIVO',
      grants: [],
    });
    const expired = run({ accessDays: 30 }, { member: undefined, curseducaGrants: [] });
    expect(expired).toMatchObject({ finding: 'SO_REGISTRO', grants: [] });
  });

  it('aponta a reembolsada que ainda tem acesso, sem tirar nada', () => {
    expect(run({ situation: 'ENDED' })).toMatchObject({
      finding: 'ENCERRADA_COM_ACESSO',
      grants: [],
    });
    const otherPurchase = [grant({ startsAt: new Date('2025-01-01T00:00:00Z') })];
    expect(run({ situation: 'ENDED' }, { curseducaGrants: otherPurchase }).finding).toBe(
      'ENCERRADA',
    );
  });

  it('encerra a que uma importação anterior trouxe como paga', () => {
    const current = [grant({ source: 'HUBLA', statusReason: 'historico:paga' })];
    expect(run({ situation: 'ENDED' }, { current }).grants).toMatchObject([{ status: 'REVOKED' }]);
  });

  it('vale o cadastro do produto quando a oferta não tem um próprio', () => {
    const refs = [{ externalId: 'produto', productId: 1, plan: null }];
    const { finding } = run({ productIds: ['produto'] }, { refs });
    expect(finding).toBe('SEM_MUDANCA');
  });

  it('não mexe no que veio do webhook nem em oferta sem cadastro ou sem prazo', () => {
    const current = [grant({ source: 'HUBLA', statusReason: 'hubla:subscription.activated' })];
    expect(run({}, { current })).toEqual({ finding: 'JA_NO_WEBHOOK', grants: [] });
    expect(run({ offerIds: ['outra'] })).toEqual({ finding: 'SEM_CADASTRO', grants: [] });
    expect(run({ accessDays: undefined })).toEqual({ finding: 'SEM_CADASTRO', grants: [] });
  });
});

describe('cadastros do histórico', () => {
  it('toda oferta da TMB tem nome único', () => {
    for (const { tmb = [] } of PRODUCT_CATALOG) {
      const labels = tmb.map((offer) => offer.label);
      expect(labels).not.toContain(undefined);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it('a oferta com nível ou da Black Friday 2025 tem prazo conhecido', () => {
    const ids = PRODUCT_CATALOG.flatMap((p) => p.hubla ?? [])
      .filter((offer) => offer.label)
      .map((offer) => offer.id);
    for (const id of ids) expect(HUBLA_OFFER_INFO.has(id)).toBe(true);
  });

  it('lê datas no horário de Brasília', () => {
    expect(parseDate('01/03/2026 22:30:00')).toEqual(new Date('2026-03-02T01:30:00Z'));
    expect(parseDate('')).toBeUndefined();
  });
});
