# Integração com a Curseduca

## Visão geral

A dobro-api consome a API pública da Curseduca para **importar** conteúdos para o banco local. Não é uma proxy direta — fazemos sincronização periódica via comando `pnpm seed`.

- **Base URL**: `https://clas.curseduca.pro`
- **Documentação oficial (Swagger)**: <https://clas.curseduca.pro/docs>
- **Schema OpenAPI**: <https://clas.curseduca.pro/docs-json>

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

Cliente HTTP em [`src/integrations/curseduca/curseduca.service.ts`](../../src/integrations/curseduca/curseduca.service.ts):

```ts
this.http = axios.create({
  baseURL: env.cursedudaBaseUrl,
  timeout: 30_000,
  headers: {
    Accept: 'application/json',
    Authorization: `Bearer ${env.cursedudaAccessToken}`,
    api_key: env.cursedudaApiKey,
  },
});
```

### Como obter o `CURSEDUCA_ACCESS_TOKEN`

O JWT atual vem do login do usuário admin na própria Curseduca. Limitações:

- O token tem expiração (claim `exp`). Quando expirar, o seed começa a retornar 401/403 — gere um novo no painel.
- O token está atrelado a um **usuário** (claim `user.id`, `user.email`, `roles`). Trocar de usuário muda o token.

A Fase 3 (sync incremental contínuo) vai exigir um mecanismo de renovação automática — por enquanto, a operação é manual.

## Endpoints usados na Fase 0 (seed)

### `GET /api/reports/contents`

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

### `GET /api/reports/lessons`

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
| `/showcases` | Vitrines — fora do escopo da Fase 0 |
| `/api/reports/enrollments` | Matrículas — Fase 2/3 |
| `/api/reports/answers` | Respostas de quiz — fora do escopo atual |
| `/reports/progress` | Progresso por aluno — Fase 2 |

## Limites e quotas conhecidos

Não há documentação pública de rate limit. Estratégias defensivas:

- Page size de 100 para reduzir número de chamadas.
- Buscar `contents` e `lessons` em paralelo (`Promise.all` no seed) — duas conexões TCP simultâneas, no máximo.
- Para Fase 3 (sync incremental periódico), planejar throttling explícito.

## Referências

- [ADR-0003 — Endpoints da Curseduca para o seed](../decisions/0003-curseduca-endpoints.md)
- [Swagger UI](https://clas.curseduca.pro/docs)
