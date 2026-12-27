import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),

  DOBRO_API_DATABASE_URL: z.string().url(),
  // Lista de chaves válidas para o header x-api-key, separadas por vírgula.
  // Ex: DOBRO_API_KEYS="dev-key-123,prod-key-abc"
  DOBRO_API_KEYS: z
    .string()
    .min(1, 'DOBRO_API_KEYS é obrigatória (chaves separadas por vírgula)')
    .transform((value) =>
      value
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    ),

  CURSEDUCA_BASE_URL: z.string().url().default('https://clas.curseduca.pro'),
  // A Curseduca expõe a Members API em outro subdomínio (`prof.*`) — o
  // mesmo onde fica o Swagger https://prof.curseduca.pro/docs. As chamadas
  // de /members, /groups, /api/v1/members/report etc. usam este host.
  CURSEDUCA_MEMBERS_BASE_URL: z.string().url().default('https://prof.curseduca.pro'),
  CURSEDUCA_API_KEY: z.string().min(1, 'CURSEDUCA_API_KEY é obrigatória'),
  CURSEDUCA_ACCESS_TOKEN: z.string().min(1, 'CURSEDUCA_ACCESS_TOKEN (Bearer JWT) é obrigatória'),
  CURSEDUCA_PAGE_SIZE: z.coerce.number().int().min(1).max(500).default(100),
  // Cplayer API — metadados de vídeo e legendas (player.curseduca.pro)
  CURSEDUCA_PLAYER_BASE_URL: z.string().url().default('https://player.curseduca.pro'),

  // Webhooks de compra. Sem o token, a rota responde 503.
  HUBLA_WEBHOOK_TOKEN: z.string().optional(),
  TMB_WEBHOOK_TOKEN: z.string().optional(),

  // Comunidade Builders Club — diz quem é membro. Sem a chave, vale só o que há no banco.
  BUILDERS_CLUB_API_URL: z
    .string()
    .url()
    .default('https://comunidade-builders-club.devemdobro.com'),
  BUILDERS_CLUB_API_KEY: z.string().optional(),

  DRY_RUN: z
    .union([z.string(), z.boolean()])
    .optional()
    .transform((v) => v === true || v === 'true' || v === '1'),

  // Panda Video — legendas/transcrições (opcional; obrigatório para pnpm seed:subtitles)
  PANDA_VIDEO_API_URL: z.string().url().default('https://api-v2.pandavideo.com.br'),
  PANDA_VIDEO_API_KEY: z.string().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;
