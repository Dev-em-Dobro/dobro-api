export interface CurseducaMetadata {
  totalCount: number;
  // A Curseduca é inconsistente: /api/reports/contents devolve `hasMore`,
  // /api/reports/lessons devolve `hasmore` (minúsculo). Aceitamos os dois.
  hasMore?: boolean;
  hasmore?: boolean;
  limit: number;
  offset: number;
}

export interface CurseducaPaginated<T> {
  metadata: CurseducaMetadata;
  data: T[];
}

export interface CurseducaImage {
  url: string;
}

export interface CurseducaCategory {
  id: number;
  name: string;
  slug: string;
  icon: string;
}

export interface CurseducaType {
  id: number;
  name: string;
}

export interface CurseducaPricing {
  single?: { currency: number; price: number; link: string; workload?: string };
  plans?: Array<{ name: string; reference: string; link: string }>;
  externals?: unknown[];
}

export interface CurseducaInstructor {
  id: number;
  name: string;
}

export interface CurseducaContent {
  id: number;
  uuid: string;
  permission: number;
  situation: number;
  title: string;
  slug: string;
  createdAt: string;
  tracks?: Array<{ id: number; name: string; slug: string }>;
  images?: CurseducaImage[];
  category?: CurseducaCategory | null;
  type?: CurseducaType | null;
  pricing?: CurseducaPricing;
  instructors?: CurseducaInstructor[];
  groups?: Array<{ id: number; name: string }>;
}

export interface CurseducaLessonImage {
  type: 'HORIZONTAL' | 'VERTICAL';
  src: string;
}

export interface CurseducaLessonContent {
  title: string;
  slug: string;
  image?: CurseducaLessonImage | null;
}

export interface CurseducaLessonSection {
  content: CurseducaLessonContent;
  title: string;
  order: number;
}

export interface CurseducaLessonType {
  id: number;
  identifier: string;
}

export interface CurseducaLessonTag {
  id: number;
  title: string;
}

export interface CurseducaQuizConfig {
  dateBlockQuiz: string | null;
  isEnableRanking: boolean;
}

export interface CurseducaLesson {
  id: number;
  title: string;
  link: string;
  quizConfig: CurseducaQuizConfig | null;
  order: number;
  section: CurseducaLessonSection;
  createdAt: string;
  type: CurseducaLessonType;
  filePath: string | null;
  tags: CurseducaLessonTag[];
}

// GET /contents/:id/modules: o curso como o aluno vê. Só traz aula publicada, com a
// descrição e os materiais (lessonComplementary).
export interface CurseducaCourseView {
  modules: Array<{
    lessons?: Array<{
      id: number;
      uuid: string;
      type: number;
      description: string | null;
      lessonComplementary?: Array<{ title: string | null; path: string | null }>;
    }>;
  }>;
}

// GET /showcases: a vitrine que o aluno vê, com os cursos separados em seções.
export interface CurseducaShowcase {
  content: Array<{
    id: number;
    name: string;
    order: number;
    contents?: Array<{ contentId: number; order: number }>;
  }>;
}

// --- Members / Groups -------------------------------------------------
//
// O endpoint GET /members retorna um payload com PII completa do membro.
// Aqui declaramos apenas os campos que vamos consumir (princípio da
// minimização da LGPD): nome, email, situação e timestamps. Documento,
// imagem, slug público e endereço NÃO devem ser usados pela dobro-api.

// A Curseduca devolve `situation` como string livre. Valores observados
// em produção: "ACTIVE", "INACTIVE", "BLOCKED" (case pode variar). Mantemos
// como string para não quebrar o parsing se aparecer um valor novo.
export interface CurseducaMember {
  id?: number;
  uuid?: string;
  name: string;
  email: string;
  situation?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CurseducaGroup {
  id: number;
  uuid: string;
  name: string;
}

export interface CurseducaGroupDetails extends CurseducaGroup {
  // LIFETIME: a turma não vence, e a Curseduca ignora a data do vínculo.
  // RELATIVE: vence em `expirationInterval` segundos após a entrada.
  expirationType: string;
}

export interface CurseducaGroupMember {
  id: number;
  uuid?: string;
  name: string;
  email: string;
  enteredAt?: string;
  // Vencimento gravado no próprio vínculo. Vem vazio quando o prazo é da turma:
  // para saber quando o acesso acaba, use `accessExpiresAt`.
  expiresAt?: string | null;
  // Vencimento efetivo (vínculo ou turma). null = sem vencimento.
  accessExpiresAt?: string | null;
  // false = aluno removido da turma (só vem com includeInactive=true).
  isActive?: boolean;
  inactivatedAt?: string | null;
  // Regra da própria Curseduca: o acesso vale neste momento?
  hasAccess?: boolean;
}

// --- Cplayer (player.curseduca.pro) ------------------------------------
//
// GET /videos/{uuid} — metadados do vídeo hospedado na Curseduca, incluindo
// legendas em captions[].file (URL pública do .vtt no files.curseduca.com).

export interface CurseducaPlayerCaption {
  uuid: string;
  title: string;
  origin: string;
  language: string;
  file: string;
  current?: boolean;
}

export interface CurseducaPlayerVideo {
  uuid: string;
  title: string;
  status?: string;
  captions?: CurseducaPlayerCaption[];
  watch?: {
    captions?: CurseducaPlayerCaption[];
  };
}
