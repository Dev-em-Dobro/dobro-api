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
