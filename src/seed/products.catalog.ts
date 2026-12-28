/**
 * Produtos e as turmas da Curseduca que liberam cada um.
 *
 * Uma turma pode liberar vários produtos: o aluno recebe a soma dos cursos
 * deles. Depois de mudar algo aqui, rode `pnpm seed:products`, depois
 * `pnpm seed:members`, e confira com `pnpm audit:access`.
 */
export interface CatalogProduct {
  slug: string;
  name: string;
  // Aparece em "Treinamentos" para todos, com cadeado para quem não tem.
  listed?: boolean;
  salesUrl?: string;
  // Produto com plataforma própria: quem tem acesso é levado para este endereço.
  platformUrl?: string;
  // Ids das turmas da Curseduca que dão acesso ao produto.
  groups: number[];
  // Ofertas da Hubla e da TMB que dão acesso ao produto.
  hubla?: CatalogOffer[];
  tmb?: CatalogOffer[];
  // Os cursos do produto são os que estas turmas liberam na Curseduca, somados...
  coursesFromGroups?: number[];
  // ...menos estes (slugs)...
  exceptCourses?: string[];
  // ...mais estes (slugs).
  courses?: string[];
}

export interface CatalogOffer {
  // Oferta. Na Hubla, pode ser o id do produto ou o da oferta principal dele, e aí
  // vale para todas as ofertas, inclusive as novas.
  id: string;
  // Nível dentro do produto. Com nível, o cadastro vale só para essa oferta.
  plan?: string;
  // Prazo em dias. Só para a TMB, que não informa o fim do acesso.
  accessDays?: number;
  // "Produto / Oferta" como aparece na plataforma. É por ele que a importação do
  // histórico acha a oferta da TMB: o arquivo de lá não traz o código.
  label?: string;
}

const plan = (name: string, ids: string[]): CatalogOffer[] => ids.map((id) => ({ id, plan: name }));

const tmbProduct = (
  product: string,
  offers: [id: string, name: string, accessDays?: number][],
): CatalogOffer[] =>
  offers.map(([id, name, accessDays]) => ({ id, accessDays, label: `${product} / ${name}` }));

// O DevQuest é vendido por vários produtos da Hubla: https://app.hub.la/dashboard/products
// Cada linha tem o id do produto e o da oferta principal, porque o aviso traz um ou outro.
// O prazo de cada oferta ("Tempo de acesso ao produto") vem no próprio aviso.
const HUBLA_DEVQUEST: CatalogOffer[] = [
  ...['WYTPsZFrs0Qv4CHBdgRC', 'Ez4OZaxlNBvPuRj7vY4V'], // Dev em Dobro
  ...['1LxnCKlB3bMlzFjxFRFb', '8aH4cEEPOG7WyF00GrJ5'], // Clássico
  ...['OShRXIZCyD4lyP0b9jAI', 'J5tGjJxNSeh2m4OztJCh'], // Imersão
  ...['iFpBZ7ahoRDs44zsTUIH', '5hNqPagpvOZYz5D3rWRX'], // DevQuest Full Stack 2.0
  ...['cvfd9p3VoqdKFhe2joGp', 'ZB75yPGwQVElh55BxMpn'], // DevQuest Full Stack
].map((id) => ({ id }));

// Campanha de 2025. O produto "Black Friday" não entra inteiro, porque também vende
// a Black Infinita, que dá outros acessos.
const HUBLA_BLACK_FRIDAY_2025: CatalogOffer[] = [
  { id: 'jVIhbag0lH57Ud1g3zkl', label: 'Black Friday / Renovação 2 anos - Alunos' },
  { id: '9Uz9TcXcU4SHmAQZs7Te', label: 'Black Friday / Renovação 5 anos - Alunos' },
  { id: 'JapXWnI3pCYdHLOKuMSg', label: 'Black Friday / Renovação 5 anos - Não Alunos' },
];

// Vitalício: dá o Builders elite e o DevQuest sem o acompanhamento, como a turma 35.
const HUBLA_BLACK_INFINITA = [
  'YKPMuMwSBhPBb7UUuDlX',
  'NZKc6aZXwbD4ihw9vvPN',
  '6njIGlJgossHQysj6WA7',
  'WzHaleRp5TWfaCiCyR2u',
  'aOdZtdHjFnnoeWaVPNHy',
  'aKMxLQaZtYwZO8NCHf74',
];
const TMB_BLACK_INFINITA: CatalogOffer = {
  id: 'ZBS345545R7',
  label: 'DevQuest 2.0 - Black Infinita 2026 / DevQuest 2.0 - Black Infinita 2026',
};

// Ofertas de um produto cadastrado que, mesmo assim, não liberam nada.
export const HUBLA_OFFERS_WITHOUT_ACCESS = [
  'EU8lPlVzADxWfq81o4vA', // DevQuest: Backend Upgrade
];

const YEAR = 365;

// https://produtor.tmb.com.br/ofertas
// A TMB não informa produto nem prazo: oferta nova precisa entrar aqui.
// PRAZO A CONFIRMAR = o nome não diz o prazo. Usamos 1 ano, o padrão do DevQuest.
const TMB_DEVQUEST: CatalogOffer[] = [
  ...tmbProduct('DevQuest 2.0', [
    ['HDT2457495U', 'DevQuest 2.0 - Renovação 1 ano', YEAR],
    ['IOU1946730Y', 'DevQuest 2.0 Renovação 1 ano', YEAR],
    ['ELJ208527WK', 'DevQuest 2.0 - 1 ano aniversário', YEAR],
    ['LF2174758KH', 'DevQuest 2.0 - Renovação 2 anos Promo', 2 * YEAR],
    ['DCP208521S3', 'Renovação 2 anos Aniversario R$ 1297', 2 * YEAR],
    ['1VT1946744H', 'DevQuest 2.0 renovação 2 anos', 2 * YEAR],
    ['DLH208529XU', 'DevQuest 2.0 - 2 anos Aniversário', 2 * YEAR],
    ['BUM22638663', 'Renov Aniversário 2 anos R$ 1297 (mais vezes)', 2 * YEAR],
    ['M4J245747N1', 'DevQuest 2.0 2 anos 1697', 2 * YEAR],
    ['G9O208526JJ', 'DevQuest 2.0 - Renovação 5 anos aniversário', 5 * YEAR],
    // PRAZO A CONFIRMAR
    ['1N8102088YZ', 'DevQuest 2.0', YEAR],
    ['RUR167718V0', 'DevQuest 2.0 entrade de 100', YEAR],
    ['1UP1053250O', 'DevQuest Full-Stack - Aniversário', YEAR],
    ['60L109281K5', 'PROMOCIONAL', YEAR],
    ['K4R109282VT', 'PAGOU APLICAÇÃO', YEAR],
    ['JAC197932W3', 'Renovação Carnaval R$ 1297', YEAR],
    ['D571840280Q', 'Renovação Carnaval R$ 1297 (Entrada - 200 reais)', YEAR],
  ]),
  ...tmbProduct('DevQuest 2.0 - Clássico', [
    ['U04172496MZ', 'Renovação - 1 ano', YEAR],
    ['ORJ227360FQ', 'DevQuest 2.0 - Aniversário 1 ano', YEAR],
    ['2WC2273610W', 'DevQuest 2.0 - Aniversário 2 anos', 2 * YEAR],
    // PRAZO A CONFIRMAR
    ['0A91153455A', 'DevQuest 2.0', YEAR],
    ['YO2167714KA', 'DevQuest 2.0 - Entrada de R$ 100', YEAR],
    ['MH3167864D9', 'Entrada - 100 reais', YEAR],
    ['BO9195025YE', 'DevQuest 2.0 100 YF', YEAR],
    ['R9A169568QV', 'DevQuest Christian', YEAR],
    ['AVA1426708I', 'Cyber Week - Não Alunos', YEAR],
  ]),
  ...tmbProduct('DevQuest 2.0 - Imersão', [
    ['CA0215237T1', 'DevQuest 2.0 - Aniversário 1 ano', YEAR],
    ['Y4E215238ZT', 'DevQuest 2.0 - Aniversário 2 anos', 2 * YEAR],
    // PRAZO A CONFIRMAR
    ['N6U167719BT', 'DevQuest 2.0 entrade de 100', YEAR],
    ['S47115347LN', 'DevQuest 2.0 - João', YEAR],
  ]),
  ...tmbProduct('DevQuest 2.0 - Fantasma', [
    // PRAZO A CONFIRMAR
    ['NCC160134U5', 'Cópia - DevQuest 2.0', YEAR],
    ['3UK164103G2', 'DevQuest 2.0 entrade de 100', YEAR],
    ['DS7160135LR', 'Cópia - Cyber Week - Não Alunos', YEAR],
  ]),
  ...tmbProduct('DevQuest 2.0 - Super Black Friday', [
    ['PJ2124149D4', 'Renovação 5 anos - Alunos', 5 * YEAR],
    ['NHJ124151NG', 'Renovação 5 anos - Não alunos', 5 * YEAR],
    ['WW4152739EI', 'renovacao-5-anos', 5 * YEAR],
    // Mesmo preço da renovação de 5 anos, e a Curseduca liberou 5 anos.
    ['98N1604153V', '200 de entrada', 5 * YEAR],
    // PRAZO A CONFIRMAR
    ['WH8156893ZE', 'Renovação - Janeiro Diferenciada', YEAR],
  ]),
  ...tmbProduct('DevQuest 2.0 - aniversário', [
    ['HUA2164211L', 'DevQuest 2.0 - Aniversário 5 anos', 5 * YEAR],
  ]),
];

const TMB_BUILDERS = {
  pro: tmbProduct('Mentoria Freela', [['1AS249898VN', 'Mentoria de freela']]),
  elite: tmbProduct('Mentoria Freela', [
    ['3XB272209KV', 'Builders Club entrada 130'],
    ['9DW254247E5', 'Builders Club'],
  ]),
};

const MENTORSHIP = 'acompanhamento-com-os-gemeos-1778851492079';
const STARTER = 'devquest-starter-com-ia';
const FREELA = 'freela-com-ia-1759450120073';
const PRODUCTIVITY = 'produtividade-maxima-para-devs-42izz-1755612384645';
const AI_FOR_DEVS = 'curso-ia-para-devs';
const AI_FOR_DEVS_2 = 'curso-ia-para-devs-copia-2025-09-02-10-53-14';
const EBOOK_VSCODE = 'ebook-como-masterizar-e-ser-mais-produtivo-no-vs-code';
const EBOOK_CAREER = 'ebook-como-se-destacar-no-mercado-de-trabalho';

export const BUILDERS_CLUB_SLUG = 'builders-club';

// A ordem daqui é a ordem dos cards: a mesma das seções da vitrine da Curseduca.
export const PRODUCT_CATALOG: CatalogProduct[] = [
  {
    // Tem plataforma própria, e é ela quem diz quem é membro (ADR-0021).
    // As compras na Hubla e na TMB valem enquanto ela ainda não respondeu.
    slug: BUILDERS_CLUB_SLUG,
    name: 'Builders Club',
    listed: true,
    salesUrl: 'https://builders-club.devemdobro.com/',
    platformUrl: 'https://comunidade-builders-club.devemdobro.com',
    groups: [],
    // Os mesmos códigos da Comunidade Builders Club (src/lib/membership/checkout.ts).
    hubla: [
      ...plan('pro', [
        'XaY8QNfZlOO1XBgjzMfY',
        'drj7n2oUUYP5CBvzu7b7',
        'iuuGi4K9xp2DMDMs7aZZ',
        'MTV8GdOgQrUxNe4F9sC1',
        'wXRjDlyPemlWX8ddBjcO',
        'vvyV7gd4OoxoekXDddVl',
        'VL3e0iDO3A32SyjJWr9S', // Mentoria Freela
      ]),
      ...plan('elite', [
        'v1SsMcVXNip7Mn5A2pNH',
        '69SxoPJMIwM52XuzvxJ3',
        'KzZcctWwE1XeNKfb2rWe',
        'SFykfBk80jkM1sAVJKxV',
        'G1YLe54MjBBZoBJTAYac',
        'PYbwZwGtjRzQyNi13QQH',
        'n9TplXtRsbTfqhGHO7jV',
        '1mGgy9MVD11CJdnsLEov',
        'cXqc4mz6YZFE4GKjGFUz',
        ...HUBLA_BLACK_INFINITA,
      ]),
    ],
    tmb: [
      ...TMB_BUILDERS.pro.map((offer) => ({ ...offer, plan: 'pro' })),
      ...[...TMB_BUILDERS.elite, TMB_BLACK_INFINITA].map((offer) => ({ ...offer, plan: 'elite' })),
    ],
  },
  {
    slug: 'devquest',
    name: 'DevQuest',
    listed: true,
    salesUrl: 'https://www.devemdobro.com/dobro-pass',
    groups: [2, 8, 9, 13, 14, 16, 17, 22, 23, 24, 26, 35],
    coursesFromGroups: [2, 8, 9, 13, 14, 16, 17, 22, 23, 24, 26, 35],
    exceptCourses: [MENTORSHIP, STARTER],
    hubla: [
      ...HUBLA_DEVQUEST,
      ...HUBLA_BLACK_FRIDAY_2025,
      ...HUBLA_BLACK_INFINITA.map((id) => ({ id })),
    ],
    tmb: [...TMB_DEVQUEST, TMB_BLACK_INFINITA],
  },
  {
    // Separado porque a turma 35 (Black Infinita) não inclui o acompanhamento.
    slug: 'devquest-acompanhamento',
    name: 'Acompanhamento com os Gêmeos',
    groups: [2, 8, 9, 13, 14, 16, 17, 22, 23, 24, 26],
    courses: [MENTORSHIP],
    hubla: [...HUBLA_DEVQUEST, ...HUBLA_BLACK_FRIDAY_2025],
    tmb: TMB_DEVQUEST,
  },
  {
    slug: 'devquest-fullstack',
    name: 'DevQuest Fullstack',
    groups: [30],
    coursesFromGroups: [30],
  },
  {
    slug: 'aplicativo',
    name: 'Aplicativo',
    groups: [18],
    coursesFromGroups: [18],
  },
  {
    slug: 'ia-para-devs-2',
    name: 'IA para Devs (nova versão)',
    groups: [32],
    courses: [AI_FOR_DEVS_2],
  },
  {
    slug: 'formacao-ia-automacoes',
    name: 'Formação IA e Automações',
    groups: [34],
    coursesFromGroups: [34],
  },
  { slug: 'botflix', name: 'BotFlix', groups: [11], coursesFromGroups: [11] },
  {
    slug: 'freela-com-ia',
    name: 'Freela com IA',
    groups: [12, 25, 28, 32],
    courses: [FREELA],
  },
  {
    slug: 'devquest-1',
    name: 'DevQuest 1.0',
    groups: [15],
    coursesFromGroups: [15],
  },
  {
    // Turma original: cursos do 1.0 mais alguns do 2.0.
    slug: 'devquest-1-plus',
    name: 'DevQuest 1.0 + projetos',
    groups: [1],
    coursesFromGroups: [1],
  },
  {
    slug: 'acelere-sua-carreira',
    name: 'Acelere sua carreira',
    groups: [4],
    coursesFromGroups: [4],
  },
  {
    slug: 'logica-de-programacao',
    name: 'Dominando a lógica de programação',
    groups: [29],
    coursesFromGroups: [29],
  },
  {
    slug: 'produtividade-maxima',
    name: 'Produtividade máxima para devs',
    groups: [25, 31, 32],
    courses: [PRODUCTIVITY],
  },
  {
    slug: 'aceleracao-dev',
    name: 'Programa de Aceleração Dev',
    groups: [6],
    coursesFromGroups: [6],
  },
  {
    slug: 'devquest-starter',
    name: 'DevQuest Starter com IA',
    groups: [3, 9, 16],
    courses: [STARTER],
  },
  {
    slug: 'ebook-vs-code',
    name: 'E-book VS Code',
    groups: [5, 25],
    courses: [EBOOK_VSCODE],
  },
  {
    slug: 'ebook-mercado-de-trabalho',
    name: 'E-book Mercado de trabalho',
    groups: [7, 19, 21, 25],
    courses: [EBOOK_CAREER],
  },
  {
    slug: 'ia-para-devs',
    name: 'IA para Devs',
    groups: [20, 21, 25],
    courses: [AI_FOR_DEVS],
  },
];
