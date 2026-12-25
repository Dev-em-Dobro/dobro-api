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
}

const plan = (name: string, ids: string[]): CatalogOffer[] => ids.map((id) => ({ id, plan: name }));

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

// Vitalício: dá o Builders elite e o DevQuest sem o acompanhamento, como a turma 35.
const HUBLA_BLACK_INFINITA = [
  'YKPMuMwSBhPBb7UUuDlX',
  'NZKc6aZXwbD4ihw9vvPN',
  '6njIGlJgossHQysj6WA7',
  'WzHaleRp5TWfaCiCyR2u',
  'aOdZtdHjFnnoeWaVPNHy',
  'aKMxLQaZtYwZO8NCHf74',
];
const TMB_BLACK_INFINITA = 'ZBS345545R7';

// Ofertas de um produto cadastrado que, mesmo assim, não liberam nada.
export const HUBLA_OFFERS_WITHOUT_ACCESS = [
  'EU8lPlVzADxWfq81o4vA', // DevQuest: Backend Upgrade
];

const YEAR = 365;

// https://produtor.tmb.com.br/produto/22888/ofertas
// A TMB não informa produto nem prazo: oferta nova precisa entrar aqui.
const TMB_DEVQUEST: CatalogOffer[] = [
  { id: 'HDT2457495U', accessDays: YEAR }, // Renovação 1 ano
  { id: 'IOU1946730Y', accessDays: YEAR }, // Renovação 1 ano
  { id: 'ELJ208527WK', accessDays: YEAR }, // 1 ano, aniversário
  { id: 'LF2174758KH', accessDays: 2 * YEAR }, // Renovação 2 anos, promo
  { id: 'DCP208521S3', accessDays: 2 * YEAR }, // Renovação 2 anos, aniversário
  { id: '1VT1946744H', accessDays: 2 * YEAR }, // Renovação 2 anos
  { id: 'DLH208529XU', accessDays: 2 * YEAR }, // 2 anos, aniversário
  { id: 'BUM22638663', accessDays: 2 * YEAR }, // Renovação 2 anos, aniversário (mais vezes)
  { id: 'M4J245747N1', accessDays: 2 * YEAR }, // 2 anos
  { id: 'G9O208526JJ', accessDays: 5 * YEAR }, // Renovação 5 anos, aniversário
  // O nome não diz o prazo. Usamos 1 ano, o padrão do DevQuest. A CONFIRMAR.
  { id: '1N8102088YZ', accessDays: YEAR }, // DevQuest 2.0
  { id: 'RUR167718V0', accessDays: YEAR }, // DevQuest 2.0, entrada de 100
  { id: '1UP1053250O', accessDays: YEAR }, // DevQuest Full-Stack, aniversário
  { id: '60L109281K5', accessDays: YEAR }, // Promocional
  { id: 'K4R109282VT', accessDays: YEAR }, // Pagou aplicação
  { id: 'JAC197932W3', accessDays: YEAR }, // Renovação Carnaval
  { id: 'D571840280Q', accessDays: YEAR }, // Renovação Carnaval, entrada de 200
];

const MENTORSHIP = 'acompanhamento-com-os-gemeos-1778851492079';
const STARTER = 'devquest-starter-com-ia';
const FREELA = 'freela-com-ia-1759450120073';
const PRODUCTIVITY = 'produtividade-maxima-para-devs-42izz-1755612384645';
const AI_FOR_DEVS = 'curso-ia-para-devs';
const AI_FOR_DEVS_2 = 'curso-ia-para-devs-copia-2025-09-02-10-53-14';
const EBOOK_VSCODE = 'ebook-como-masterizar-e-ser-mais-produtivo-no-vs-code';
const EBOOK_CAREER = 'ebook-como-se-destacar-no-mercado-de-trabalho';

export const PRODUCT_CATALOG: CatalogProduct[] = [
  {
    // Tem plataforma própria. O acesso vem só das compras na Hubla e na TMB.
    slug: 'builders-club',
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
      ...plan('pro', ['1AS249898VN']),
      ...plan('elite', ['3XB272209KV', '9DW254247E5', TMB_BLACK_INFINITA]),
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
    hubla: [...HUBLA_DEVQUEST, ...HUBLA_BLACK_INFINITA.map((id) => ({ id }))],
    tmb: [...TMB_DEVQUEST, { id: TMB_BLACK_INFINITA }],
  },
  {
    // Separado porque a turma 35 (Black Infinita) não inclui o acompanhamento.
    slug: 'devquest-acompanhamento',
    name: 'Acompanhamento com os Gêmeos',
    groups: [2, 8, 9, 13, 14, 16, 17, 22, 23, 24, 26],
    courses: [MENTORSHIP],
    hubla: HUBLA_DEVQUEST,
    tmb: TMB_DEVQUEST,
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
    slug: 'devquest-fullstack',
    name: 'DevQuest Fullstack',
    groups: [30],
    coursesFromGroups: [30],
  },
  {
    slug: 'devquest-starter',
    name: 'DevQuest Starter com IA',
    groups: [3, 9, 16],
    courses: [STARTER],
  },
  {
    slug: 'formacao-ia-automacoes',
    name: 'Formação IA e Automações',
    groups: [34],
    coursesFromGroups: [34],
  },
  {
    slug: 'aplicativo',
    name: 'Aplicativo',
    groups: [18],
    coursesFromGroups: [18],
  },
  {
    slug: 'freela-com-ia',
    name: 'Freela com IA',
    groups: [12, 25, 28, 32],
    courses: [FREELA],
  },
  {
    slug: 'produtividade-maxima',
    name: 'Produtividade máxima para devs',
    groups: [25, 31, 32],
    courses: [PRODUCTIVITY],
  },
  {
    slug: 'ia-para-devs',
    name: 'IA para Devs',
    groups: [20, 21, 25],
    courses: [AI_FOR_DEVS],
  },
  {
    slug: 'ia-para-devs-2',
    name: 'IA para Devs (nova versão)',
    groups: [32],
    courses: [AI_FOR_DEVS_2],
  },
  {
    slug: 'logica-de-programacao',
    name: 'Dominando a lógica de programação',
    groups: [29],
    coursesFromGroups: [29],
  },
  {
    slug: 'acelere-sua-carreira',
    name: 'Acelere sua carreira',
    groups: [4],
    coursesFromGroups: [4],
  },
  {
    slug: 'aceleracao-dev',
    name: 'Programa de Aceleração Dev',
    groups: [6],
    coursesFromGroups: [6],
  },
  { slug: 'botflix', name: 'BotFlix', groups: [11], coursesFromGroups: [11] },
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
];
