# ADR-0011 — Convenções da API REST (Fase 1)

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

Com o banco populado ([Fase 0](../overview.md)), começamos a expor os dados via gateway HTTP. As convenções definidas aqui valem para **todos** os endpoints futuros.

Restrições e requisitos:

- Consumidores são apps internos (incluindo um projeto externo que precisa puxar a **árvore completa de um curso pelo slug** — caso de uso heavy).
- A API precisa ser **documentável automaticamente** (Swagger).
- Erros padronizados.
- Validação de input rigorosa.

## Decisão

### Prefixo / versionamento

- Todas as rotas vivem sob **`/api/v1`** (`app.setGlobalPrefix('api/v1')`).
- Estilo do prefixo segue o padrão da Curseduca, com o qual o time já está familiarizado.
- Mudanças que quebram contrato (campo removido, semântica alterada) entram em **`/api/v2`** — `/api/v1` continua funcionando até deprecação formal.

### Catálogo inicial de endpoints

| Endpoint | Propósito |
| -------- | --------- |
| `GET /api/v1/health` | Healthcheck, **público** (sem `x-api-key`) |
| `GET /api/v1/courses` | Lista paginada de cursos (metadata) |
| `GET /api/v1/courses/:slug` | Detalhes do curso (sem aninhar) |
| `GET /api/v1/courses/:slug/tree` | **Curso + módulos + aulas aninhados** — endpoint heavy |
| `GET /api/v1/courses/:slug/modules` | Módulos de um curso (com `lessonsCount`) |
| `GET /api/v1/lessons/:id` | Detalhes de uma aula (com `module` e `course` aninhados) |

### Paginação

- Estilo **offset/limit**, mesmo padrão da Curseduca para evitar tradução mental.
- Query params: `?limit=20&offset=0`. Defaults: `limit=20`, `offset=0`.
- **Validação**: `limit` ∈ `[1, 100]`, `offset` ≥ 0. Fora disso retorna `400`.
- Resposta paginada **sempre** com formato:

```jsonc
{
  "metadata": { "totalCount": 42, "hasMore": true, "limit": 20, "offset": 0 },
  "data": [ ... ]
}
```

### Identificadores nas rotas

- **`courses`** são identificados por **`slug`** (não por ID numérico). Slug é estável vindo da Curseduca e mais legível em URLs.
- **`lessons`** são identificadas por **ID local** (`Lesson.id` autoincrement do Prisma). Isso permite URLs curtas e dispensa lookup por slug (que não existe em `Lesson`).
- **`modules`** ficam sempre aninhados sob um curso — não tem rota raiz `/modules/:id`. O acesso é via `/courses/:slug/modules` ou via árvore.

### Formato de erros (padronizado)

Toda resposta de erro segue:

```jsonc
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Curso com slug=\"x\" não encontrado",
  "path": "/api/v1/courses/x",
  "timestamp": "2026-06-13T18:51:32.832Z"
}
```

- `message` pode ser **string** (erros simples) ou **string[]** (lista de erros de validação).
- Implementação em [`AllExceptionsFilter`](../../src/common/filters/http-exception.filter.ts).

### Validação de input

- `class-validator` + `class-transformer` via `ValidationPipe` global com:
  - `whitelist: true` — campos não declarados são removidos do payload.
  - `forbidNonWhitelisted: true` — payload com campos extras retorna `400`.
  - `transform: true` + `enableImplicitConversion: true` — converte query strings para `number`/`boolean` automaticamente.

### Documentação automática

- **Swagger UI** em `/docs`, schema em `/docs-json`.
- Todo controller declara `@ApiTags(...)`, todo handler tem `@ApiOperation` + `@ApiOkResponse` com o DTO tipado.
- DTOs decorados com `@ApiProperty` / `@ApiPropertyOptional`.
- O Swagger UI permite testar diretamente com persistência da API key (`persistAuthorization: true`).

### DTOs separados das entidades Prisma

- A camada HTTP **nunca** retorna a entidade Prisma direta — sempre mapeia para um DTO.
- Motivo:
  1. Evita vazar campos internos como `updatedAt` ou colunas legadas.
  2. Permite documentação Swagger com decorators sem poluir o `schema.prisma`.
  3. Versionamento (v1 vs v2) fica isolado por DTO.

## Alternativas consideradas

- **Sem prefixo**: poluiria a raiz e dificultaria versionamento.
- **Paginação cursor-based**: mais robusta para listas grandes, mas o caso de uso atual (listar 42 cursos) não justifica complexidade.
- **GraphQL**: ofereceria a árvore sob demanda, mas é overkill para 5 endpoints e adiciona stack inteira.
- **REST + JSON:API spec formal**: mais rigoroso, mais verboso. Pulamos por enquanto.

## Consequências

### Positivas

- API previsível: paginação igual em todo lugar, erros iguais em todo lugar.
- Tipagem ponta-a-ponta: o cliente que consome pode gerar SDK do schema OpenAPI.
- Swagger UI dá ferramenta de testes "grátis" para a equipe.

### Negativas / trade-offs

- DTOs duplicam shape das entidades Prisma. Inevitável dado o trade-off de não vazar internals.
- `GET /courses/:slug/tree` pode retornar payload grande (curso com 100+ aulas). Por enquanto sem paginação interna — pode virar problema se houver curso de 1.000+ aulas. Mitigação futura: query param `?lessons=false` ou paginar lessons dentro de tree.

### Neutras / a observar

- Em algum momento vai surgir necessidade de **filtros** (`?category=x`, `?type=video`). Quando vier, deve seguir o mesmo padrão `class-validator` + `@ApiPropertyOptional` no DTO de query.

## Referências

- [`src/main.ts`](../../src/main.ts)
- [`src/common/filters/http-exception.filter.ts`](../../src/common/filters/http-exception.filter.ts)
- [`src/modules/courses/courses.controller.ts`](../../src/modules/courses/courses.controller.ts)
- [ADR-0012 — Auth por API key](./0012-api-key-auth.md)
- [Guia de endpoints](../guides/api-endpoints.md)
