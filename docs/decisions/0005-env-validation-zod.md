# ADR-0005 — Validação de variáveis de ambiente com Zod

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

O projeto depende de várias envs (`DOBRO_API_DATABASE_URL`, `CURSEDUCA_API_KEY`, `CURSEDUCA_BASE_URL`, `CURSEDUCA_PAGE_SIZE`, `DRY_RUN`). Erros nessas envs são **silenciosos** por padrão — o sistema sobe, e só quebra quando faz a primeira chamada.

Precisamos:

- **Fail fast** no boot caso uma env esteja faltando ou inválida.
- **Tipagem forte** quando consumir a env no código (sem `process.env.X as string`).
- **Coerção** automática (números, booleanos, URLs).

## Decisão

Validamos todas as envs com **Zod** dentro do `ConfigModule.forRoot({ validate })`. O resultado é tipado no `EnvService`, que expõe getters específicos.

```ts
// src/config/env.ts
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DOBRO_API_DATABASE_URL: z.string().url(),
  CURSEDUCA_BASE_URL: z.string().url().default('https://clas.curseduca.pro'),
  CURSEDUCA_API_KEY: z.string().min(1, 'CURSEDUCA_API_KEY é obrigatória'),
  CURSEDUCA_PAGE_SIZE: z.coerce.number().int().min(1).max(500).default(100),
  DRY_RUN: z.union([z.string(), z.boolean()]).optional()
    .transform((v) => v === true || v === 'true' || v === '1'),
});
```

```ts
// src/config/config.module.ts
ConfigModule.forRoot({
  isGlobal: true,
  validate: (config) => envSchema.parse(config),
});
```

## Alternativas consideradas

- **`class-validator` + classes DTO de env** (padrão "oficial" do Nest)
  - Pró: já tem `class-validator` no projeto.
  - Contra: ergonomia inferior a Zod; coerção é mais verbosa (`@Transform`).
- **`joi`** (também suportado pelo Nest)
  - Funciona, mas sintaxe menos legível, sem inferência automática de tipos TS.
- **Verificação manual `if (!process.env.X) throw`**
  - Não escala; sem inferência de tipo.

## Consequências

### Positivas

- Erro de env aparece **no boot**, com mensagem clara apontando o campo problemático.
- `EnvService.cursedudaApiKey` retorna `string` (não `string | undefined`).
- `DRY_RUN` no `.env` aceita `"true"`, `"1"` ou ausência — coerção centralizada.

### Negativas / trade-offs

- Adiciona `zod` como dep runtime (~13KB gzipped, aceitável).
- Quem adicionar uma env nova precisa lembrar de atualizar `envSchema`. Mitigamos com o `.env.example` que serve de checklist.

### Neutras / a observar

- Se outros módulos passarem a precisar de validação de payload, Zod também serve (alternativa a `class-validator`). Por ora mantemos `class-validator` no `ValidationPipe` global para alinhar com o padrão Nest, mas isso pode unificar em torno de Zod no futuro.

## Referências

- [Zod](https://zod.dev/)
- [Nest config — custom validate function](https://docs.nestjs.com/techniques/configuration#custom-validate-function)
- [`src/config/env.ts`](../../src/config/env.ts)
