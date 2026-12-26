# Integração com a Curseduca

## Visão geral

A dobro-api consome a API pública da Curseduca para **importar** conteúdos e
alunos para o banco local. Não é uma proxy direta — fazemos sincronização
periódica via comandos `pnpm seed` (cursos) e `pnpm seed:members` (alunos).

A Curseduca expõe **duas APIs em subdomínios diferentes**:

| API | Base URL | Endpoints usados | Var env |
| --- | -------- | ---------------- | ------- |
| Contents/Lessons | `https://clas.curseduca.pro` | `/api/reports/contents`, `/api/reports/lessons` | `CURSEDUCA_BASE_URL` |
| Members | `https://prof.curseduca.pro` | `/members`, `/groups`, `/groups/{uuid}`, `/groups/{id}/members` | `CURSEDUCA_MEMBERS_BASE_URL` |
| Cplayer (vídeos) | `https://player.curseduca.pro` | `/videos/{uuid}` (legendas em `captions`) | `CURSEDUCA_PLAYER_BASE_URL` |

- **Swagger Contents/Lessons**: <https://clas.curseduca.pro/docs>
- **Swagger Members**: <https://prof.curseduca.pro/docs>
- **Schema OpenAPI Contents/Lessons**: <https://clas.curseduca.pro/docs-json>

Todas usam **as mesmas credenciais** (`CURSEDUCA_ACCESS_TOKEN` + `CURSEDUCA_API_KEY`) — só muda o host. O `CurseducaService` mantém três clientes Axios (contents, members, player).

## Autenticação

> ⚠️ **Apesar do swagger sugerir `api_key` OU `access-token`, os endpoints `/api/reports/*` exigem AMBOS simultaneamente.** Sem um dos headers, recebemos:
> - sem `api_key` → `401 No API key was provided`
> - sem `Authorization` → `403 No access token was provided`
>
> Detalhes completos em [ADR-0009](../decisions/0009-curseduca-bearer-auth.md).

| Header | Valor |
| ------ | ----- |
| `Authorization` | `Bearer <CURSEDUCA_ACCESS_TOKEN>` |
| `api_key` | `<CURSEDUCA_API_KEY>` |

Variáveis do `.env` (ambas obrigatórias):

| Variável | Uso |
| -------- | --- |
| `CURSEDUCA_ACCESS_TOKEN` | JWT do usuário admin (`user.roles: ["ADMIN"]`). |
| `CURSEDUCA_API_KEY` | API key estática do tenant/aplicação. |

Cliente HTTP em [`src/integrations/curseduca/curseduca.service.ts`](../../src/integrations/curseduca/curseduca.service.ts) — **dois clientes, uma credencial**:

```ts
const commonHeaders = {
  Accept: 'application/json',
  Authorization: `Bearer ${env.cursedudaAccessToken}`,
  api_key: env.cursedudaApiKey,
};

// Contents/Lessons (clas.curseduca.pro)
this.http = axios.create({
  baseURL: env.cursedudaBaseUrl,
  timeout: 30_000,
  headers: commonHeaders,
});

// Members (prof.curseduca.pro)
this.membersHttp = axios.create({
  baseURL: env.cursedudaMembersBaseUrl,
  timeout: 30_000,
  headers: commonHeaders,
});
```

### Como obter o `CURSEDUCA_ACCESS_TOKEN`

O JWT atual vem do login do usuário admin na própria Curseduca. Limitações:

- O token tem expiração (claim `exp`). Quando expirar, o seed começa a retornar 401/403 — gere um novo no painel.
- O token está atrelado a um **usuário** (claim `user.id`, `user.email`, `roles`). Trocar de usuário muda o token.

A Fase 3 (sync incremental contínuo) vai exigir um mecanismo de renovação automática — por enquanto, a operação é manual.

## Endpoints usados

### `GET /api/reports/contents` (Contents API)

Lista todos os cursos/produtos.

**Query params suportados:**

- `limit` (default 100, máx 500)
- `offset`
- `export` (não usamos)

**Resposta** (`OutputContentsReportDto`):

```jsonc
{
  "metadata": { "totalCount": 12, "hasMore": false, "limit": 100, "offset": 0 },
  "data": [
    {
      "id": 1234,
      "uuid": "...",
      "permission": 1,
      "situation": 1,
      "title": "Curso X",
      "slug": "curso-x",
      "createdAt": "2024-01-15T...",
      "tracks": [...],
      "images": [{ "url": "..." }],
      "category": { "id": 1, "name": "...", "slug": "...", "icon": "..." },
      "type": { "id": 1, "name": "..." },
      "pricing": { ... },
      "instructors": [...],
      "groups": [...]
    }
  ]
}
```

### `GET /api/reports/lessons` (Contents API)

Lista todas as aulas, **com a seção (módulo) e o curso aninhados** em `section.content`.

**Query params suportados:**

- `limit` (default 100, máx 100)
- `offset`
- `date`, `content`, `title`, `export` (não usamos)

**Resposta** (`LessonsReportOutput`):

```jsonc
{
  "metadata": { "totalCount": 480, "hasMore": true, "limit": 100, "offset": 0 },
  "data": [
    {
      "id": 9876,
      "title": "Aula 1 — introdução",
      "link": "https://...",
      "order": 1,
      "quizConfig": { "dateBlockQuiz": null, "isEnableRanking": false },
      "section": {
        "title": "Módulo 1 — Bem-vindo",
        "order": 1,
        "content": {
          "title": "Curso X",
          "slug": "curso-x",
          "image": { "type": "HORIZONTAL", "src": "..." }
        }
      },
      "createdAt": "2024-01-20T...",
      "type": { "id": 3, "identifier": "video" },
      "filePath": null,
      "tags": [{ "id": 10, "title": "tag-a" }]
    }
  ]
}
```

### `GET /videos/{uuid}` (Cplayer — `player.curseduca.pro`)

Metadados de vídeo hospedado na Curseduca, incluindo legendas.

**Headers** (mesmas credenciais do seed + `x-csdc-src: web`):

| Header | Valor |
| ------ | ----- |
| `Authorization` | `Bearer <CURSEDUCA_ACCESS_TOKEN>` |
| `api_key` | `<CURSEDUCA_API_KEY>` |

**Resposta** (trecho relevante):

```jsonc
{
  "uuid": "6480eb8f-b049-4d4b-aa61-2268dcdc3454",
  "captions": [
    {
      "title": "07-usando-o-discord.srt",
      "language": "PT_BR",
      "file": "https://files.curseduca.com/.../e7ab219d.vtt",
      "current": true
    }
  ],
  "watch": { "captions": [ /* mesmo shape */ ] }
}
```

O UUID é extraído do `lesson.link` (ex.: `player.curseduca.com/embed/{uuid}`).
O VTT é baixado de `captions[].file`. Usado por `pnpm seed:subtitles`.

### `GET /members` (Members API)

Lista todos os alunos da plataforma. Usado pelo `seed:members` como source-of-truth
de `name`, `email`, `situation` e `createdAt`.

**Query params suportados:**

- `limit`, `offset`
- `startCreatedAt`, `endCreatedAt`, `startUpdatedAt`, `endUpdatedAt`
- `groupId`, `neverLogged` (não usamos)

**Resposta:**

```jsonc
{
  "metadata": { "totalCount": 7991, "hasMore": true, "limit": 100, "offset": 0 },
  "data": [
    {
      "id": 1001,
      "uuid": "00000000-0000-4000-8000-000000000001",
      "name": "Aluno Exemplo",
      "email": "aluno@example.com",
      "situation": "ACTIVE",
      "createdAt": "2026-05-31T23:52:12.000Z",
      "updatedAt": "2026-06-15T23:00:04.000Z",
      "lastAccess": "2026-06-15T23:00:21.000Z",
      "document": { "type": "CPF", "value": "***" },
      "phone": { "...": "..." },
      "address": { "...": "..." },
      "tenants": [{ "id": 2, "uuid": "...", "name": "...", "slug": "..." }]
    }
  ]
}
```

> 🛡️ **LGPD**: o payload inclui CPF, telefone e endereço — mas a dobro-api **só
> persiste** `email`, `name`, `id`, `uuid` e `createdAt`. Tudo o mais é
> ignorado em código. Ver [ADR-0013](../decisions/0013-members-module.md).

### `GET /groups` e `GET /groups/{uuid}` (Members API)

A lista traz as turmas ativas (`id`, `uuid`, `name`). O detalhe traz `expirationType`:

- `LIFETIME`: a turma não vence, mesmo que o vínculo do aluno tenha data.
- `RELATIVE`: vence `expirationInterval` segundos após a entrada.

### `GET /groups/{groupId}/members` (Members API)

Vínculos dos alunos com uma turma. É daqui que saem os acessos.

**Query params usados:** `limit` (máx 1000), `offset` e `includeInactive=true`, que inclui quem foi removido da turma.

| Campo | Uso |
| ----- | --- |
| `enteredAt` | início do acesso |
| `expiresAt` | data gravada no vínculo. Vem vazia quando o prazo é da turma, então **não use sozinha** |
| `accessExpiresAt` | vencimento efetivo. `null` = sem vencimento |
| `isActive` / `inactivatedAt` | `false` = aluno removido da turma, e quando |
| `hasAccess` | resposta da própria Curseduca: o acesso vale agora? |

### `GET /showcases` (Contents API)

A vitrine que o aluno vê. O `seed:products` usa para ordenar os cursos de cada produto e separá-los por seção. Não tem paginação.

| Campo | Uso |
| ----- | --- |
| `content[].name` | título da seção |
| `content[].order` | posição da seção (ex.: "Projetos") |
| `content[].contents[].contentId` | id do curso |
| `content[].contents[].order` | posição do curso dentro da seção |

## Paginação

> ⚠️ **A Curseduca tem inconsistência entre endpoints:**
> - `/api/reports/contents` devolve `metadata.hasMore` (camelCase).
> - `/api/reports/lessons` devolve `metadata.hasmore` (tudo minúsculo).
>
> O `CurseducaService.paginate()` aceita **as duas grafias** (`hasMore ?? hasmore`).

Toda a paginação segue o padrão `metadata.{hasMore|hasmore} + offset/limit`. O `CurseducaService.paginate()` encapsula isso:

```mermaid
flowchart LR
    Start([offset=0]) --> Fetch[GET endpoint?offset&limit]
    Fetch --> Push[acumula data]
    Push --> Check{hasMore?}
    Check -- sim --> Inc[offset += data.length]
    Inc --> Fetch
    Check -- não --> End([retorna tudo])
```

> **Sobre `CURSEDUCA_PAGE_SIZE`**: o limite oficial varia por endpoint (100 ou 500). Como o de lessons tem máximo 100, usamos `100` como default e deixamos configurável no `.env` caso a Curseduca aumente o teto.

## Resiliência

- **Timeout** de 30s por chamada.
- Em caso de erro do Axios, logamos `status` + corpo da resposta e relançamos (o seed aborta com `exitCode=1`).
- **Não há retry automático** ainda — em Fase 3 quando integrarmos um job recorrente, vamos adicionar retry com backoff exponencial.

## Endpoints que **não** usamos (mas estão disponíveis)

A Curseduca tem dezenas de endpoints (`/forums`, `/enrollments`, `/showcases`, etc.). Documentamos aqui apenas o que está em uso. Se um novo endpoint passar a ser consumido, **adicione uma seção neste documento**.

| Endpoint | Por que ainda não usamos |
| -------- | ------------------------ |
| `/api/reports/enrollments` | Matrículas individuais, fora das turmas. Não importadas, por decisão ([ADR-0016](../decisions/0016-curseduca-access-import.md)) |
| `/api/reports/answers` | Respostas de quiz — fora do escopo atual |
| `/reports/progress` | Progresso por aluno — Fase 2 |
| `/api/v1/members/report` | Gera CSV assíncrono enviado por e-mail — fluxo de admin, não consumível em loop |
| `/members/{id}` | Detalhes de 1 membro (com endereço/grupos) — sem finalidade declarada |
| `/me`, `/login`, `/refresh`, `/password/*` | Autenticação direta de usuário — gateway não faz login de aluno |

## Limites e quotas conhecidos

Não há documentação pública de rate limit. Estratégias defensivas:

- Page size de 100 para reduzir número de chamadas.
- Buscar `contents` e `lessons` em paralelo (`Promise.all` no seed) — duas conexões TCP simultâneas, no máximo.
- Para Fase 3 (sync incremental periódico), planejar throttling explícito.

## Referências

- [ADR-0003 — Endpoints da Curseduca para o seed](../decisions/0003-curseduca-endpoints.md)
- [ADR-0013 — Módulo de Members](../decisions/0013-members-module.md)
- [ADR-0016 — Importação de acessos](../decisions/0016-curseduca-access-import.md)
- [Swagger Contents/Lessons](https://clas.curseduca.pro/docs)
- [Swagger Members](https://prof.curseduca.pro/docs)
