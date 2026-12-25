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
  // Os cursos do produto são os que estas turmas liberam na Curseduca, somados...
  coursesFromGroups?: number[];
  // ...menos estes (slugs)...
  exceptCourses?: string[];
  // ...mais estes (slugs).
  courses?: string[];
}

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
  },
  {
    slug: 'devquest',
    name: 'DevQuest',
    listed: true,
    salesUrl: 'https://www.devemdobro.com/dobro-pass',
    groups: [2, 8, 9, 13, 14, 16, 17, 22, 23, 24, 26, 35],
    coursesFromGroups: [2, 8, 9, 13, 14, 16, 17, 22, 23, 24, 26, 35],
    exceptCourses: [MENTORSHIP, STARTER],
  },
  {
    // Separado porque a turma 35 (Black Infinita) não inclui o acompanhamento.
    slug: 'devquest-acompanhamento',
    name: 'Acompanhamento com os Gêmeos',
    groups: [2, 8, 9, 13, 14, 16, 17, 22, 23, 24, 26],
    courses: [MENTORSHIP],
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
