# Guia — Endpoints REST do gateway

> **Base URL local**: `http://localhost:3000/api/v1`
> **Swagger UI**: `http://localhost:3000/docs` (interativo)
> **Schema OpenAPI**: `http://localhost:3000/docs-json`

Todos os endpoints (exceto `/health`) exigem o header **`x-api-key: <chave>`** — ver [ADR-0012](../decisions/0012-api-key-auth.md).

## Catálogo

| Método | Rota | Descrição |
| ------ | ---- | --------- |
| GET | `/api/v1/health` | Healthcheck (público) |
| GET | `/api/v1/courses` | Lista paginada de cursos |
| GET | `/api/v1/courses/:slug` | Detalhes de um curso (sem aninhar) |
| GET | `/api/v1/courses/:slug/tree` | Curso + módulos + aulas aninhados (heavy). Aula com `isPublished: false` é rascunho: não mostre ao aluno |
| GET | `/api/v1/courses/:slug/modules` | Módulos de um curso (com `lessonsCount`) |
| GET | `/api/v1/lessons/:id` | Detalhes de uma aula, com o texto em HTML (`content`) e os materiais (`materials`) |
| GET | `/api/v1/lessons/:id/subtitles` | Legendas/transcrições persistidas da aula |
| GET | `/api/v1/members` | Lista paginada de alunos (busca opcional por `?search=`) |
| GET | `/api/v1/members/by-email/:email` | Detalhes de um aluno pelo email |
| GET | `/api/v1/members/by-email/:email/access` | Produtos, turmas, expiração e cursos do aluno |
| POST | `/api/v1/webhooks/hubla` e `/tmb` | Avisos de compra, com token próprio ([guia](./webhooks.md)) |
| GET | `/api/v1/members/:id` | Detalhes de um aluno pelo id local |

## Como rodar localmente

```bash
pnpm start:dev
# ou (mais rápido)
node_modules/.bin/ts-node --transpile-only -r tsconfig-paths/register src/main.ts
```

## Exemplos com curl

```bash
KEY="sua-api-key"
BASE="http://localhost:3000/api/v1"

# Lista paginada
curl -H "x-api-key: $KEY" "$BASE/courses?limit=10&offset=0"

# Curso + árvore completa (caso heavy)
curl -H "x-api-key: $KEY" "$BASE/courses/curso-x/tree"

# Apenas módulos do curso
curl -H "x-api-key: $KEY" "$BASE/courses/curso-x/modules"

# Detalhe de uma aula
curl -H "x-api-key: $KEY" "$BASE/lessons/42"

# Legendas da aula (VTT/SRT persistidos)
curl -H "x-api-key: $KEY" "$BASE/lessons/42/subtitles"

# Alunos
curl -H "x-api-key: $KEY" "$BASE/members?limit=20"
curl -H "x-api-key: $KEY" "$BASE/members?search=ricardo&limit=5"
curl -H "x-api-key: $KEY" "$BASE/members/by-email/aluno@exemplo.com"
curl -H "x-api-key: $KEY" "$BASE/members/by-email/aluno@exemplo.com/access"
curl -H "x-api-key: $KEY" "$BASE/members/1338"

# Healthcheck (não precisa de key)
curl "$BASE/health"
```

## Paginação

Listas seguem o padrão:

```jsonc
{
  "metadata": { "totalCount": 42, "hasMore": true, "limit": 20, "offset": 0 },
  "data": [ /* ... */ ]
}
```

Query params: `?limit=20&offset=0`. Validação: `limit ∈ [1, 100]`, `offset ≥ 0`.

## Formato de erros

```jsonc
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Curso com slug=\"x\" não encontrado",
  "path": "/api/v1/courses/x",
  "timestamp": "2026-06-13T18:51:32.832Z"
}
```

Erros de validação retornam `message` como **array de strings**:

```jsonc
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["limit must not be greater than 100"],
  "path": "/api/v1/courses?limit=200",
  "timestamp": "..."
}
```

## Códigos HTTP esperados

| Código | Quando |
| ------ | ------ |
| 200 | Sucesso |
| 400 | Validação de input falhou (params/body inválidos) |
| 401 | `x-api-key` ausente ou inválida |
| 404 | Recurso não encontrado (curso/aula inexistente) |
| 500 | Bug interno (logado, abre issue) |

## Casos de uso comuns

### "Quero todos os módulos e aulas de um curso pelo slug"

→ **`GET /api/v1/courses/:slug/tree`**

Devolve curso + módulos (ordenados) + lessons de cada módulo (ordenadas) numa única chamada. Pensado para o consumidor que precisa hidratar uma página inteira de curso.

### "Quero listar cursos disponíveis"

→ **`GET /api/v1/courses?limit=20&offset=0`**

Não inclui módulos/aulas — só metadata. Para detalhes, use `/courses/:slug` ou `/courses/:slug/tree`.

### "Quero a estrutura sem as aulas (só os módulos)"

→ **`GET /api/v1/courses/:slug/modules`**

Retorna módulos do curso com `lessonsCount` (quantas aulas tem cada módulo). Útil para sumários.

### "Quero buscar um aluno pelo email"

→ **`GET /api/v1/members/by-email/:email`**

Lookup direto (não precisa URL-encode em emails normais). Email é normalizado (lowercase + trim) antes da query.

### "O que este aluno pode acessar, e até quando?"

→ **`GET /api/v1/members/by-email/:email/access`**

É a consulta do login e da tela "Treinamentos". Traz os produtos que o aluno tem e os que estão à venda:

```jsonc
{
  "member": { "id": 1, "email": "aluno@exemplo.com", "name": "Aluno", "status": "ACTIVE" },
  "products": [
    {
      "slug": "builders-club",
      "name": "Builders Club",
      "hasAccess": false,          // card com cadeado e link para salesUrl
      "expiresAt": null,
      "plans": [],
      "salesUrl": "https://builders-club.devemdobro.com/",
      "platformUrl": "https://comunidade-builders-club.devemdobro.com",   // destino de quem tem acesso
      "grants": [],
      "courses": []
    },
    {
      "slug": "devquest",
      "name": "DevQuest",
      "hasAccess": true,
      "expiresAt": "2027-06-01T00:00:00.000Z",   // null com hasAccess=true: vitalício ou assinatura recorrente em dia
      "plans": [],
      "salesUrl": "https://www.devemdobro.com/dobro-pass",
      "platformUrl": null,         // cursos abertos na nova plataforma
      "grants": [
        { "source": "CURSEDUCA", "externalId": "2", "name": "DevQuest Full Stack 2.0 - alunos 1 ano", "expiresAt": "2027-06-01T00:00:00.000Z" }
      ],
      "courses": [{ "id": 10, "slug": "devquest-20-frontend", "title": "DevQuest 2.0 Frontend", "section": "DevQuest 2.0" }]
    }
  ]
}
```

- Com mais de uma turma valendo, `expiresAt` do produto é a data mais distante.
- Aluno inativo ou com tudo vencido recebe `200` com `hasAccess: false`. `404` significa que o aluno não existe.
- O `builders-club` é consultado na plataforma dele ([ADR-0021](../decisions/0021-builders-club-membership.md)). `503` só acontece quando ela não responde e o e-mail não está cadastrado aqui: tente de novo, não trate como "não é aluno".
- Use `hasAccess` para liberar ou bloquear. Não recalcule pela data.
- `courses` vem na ordem da vitrine da Curseduca. `section` é o título da seção (`null` = fora da vitrine).

### "Quero listar/pesquisar alunos"

→ **`GET /api/v1/members?search=&limit=&offset=`**

`?search=` faz `ILIKE` (case-insensitive) em **nome OU email**. Mínimo 2 caracteres. Resultados ordenados por nome.

> 🛡️ **LGPD**: o gateway só expõe `email`, `name`, `id` (local + Curseduca), `status`, `createdAt` e os acessos. Documento, telefone, endereço e foto **não** ficam no banco e portanto **não** podem ser retornados por essas rotas. Se algum consumidor precisar, é caso para revisar [ADR-0013](../decisions/0013-members-module.md) com finalidade documentada.

## Documentação interativa (Swagger)

Acesse `http://localhost:3000/docs`. Recursos:

- Clica em "Authorize" no canto superior direito e cola sua API key uma vez — fica salvo para todas as chamadas dali pra frente (`persistAuthorization: true`).
- "Try it out" em qualquer endpoint dispara uma chamada real.
- Schema OpenAPI 3.0 em `/docs-json` — pronto para gerar SDK (ex: `openapi-typescript-codegen`).

## Referências

- [ADR-0011 — Convenções da API](../decisions/0011-rest-api-conventions.md)
- [ADR-0012 — Auth por API key](../decisions/0012-api-key-auth.md)
- [ADR-0013 — Módulo de Members](../decisions/0013-members-module.md)
- [`src/modules/courses`](../../src/modules/courses) — implementação
- [`src/modules/lessons`](../../src/modules/lessons) — implementação
- [`src/modules/members`](../../src/modules/members) — implementação
