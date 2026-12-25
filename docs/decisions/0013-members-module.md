# ADR-0013 — Módulo de alunos (Members) com base mínima por LGPD

- **Status**: Accepted (filtro de ativos e uso das turmas substituídos pelo [ADR-0016](./0016-curseduca-access-import.md))
- **Data**: 2026-06-15
- **Autores**: Pablo

## Contexto

A Fase 1 entregou os endpoints de conteúdo (`/courses`, `/lessons`). O próximo
passo é expor os **alunos** (membros) da plataforma pelo gateway, para que apps
internos consultem informação básica de matrícula sem precisar bater direto na
Curseduca.

A Curseduca expõe muita informação por aluno — nome, e-mail, **documento (CPF)**,
telefone, endereço completo, foto, slug público, último acesso, grupos, tenants,
restrições, tags, vouchers etc. Tudo isso é **dado pessoal** sujeito à LGPD.

Restrições e requisitos do projeto:

- **LGPD — princípio da minimização**: armazenar **só o estritamente necessário**.
  Não temos finalidade declarada para CPF/telefone/endereço/foto no gateway.
- **Idempotência**: o seed precisa rodar N vezes sem duplicar (igual ao seed de
  conteúdos — ver [ADR-0006](./0006-seed-idempotent-upsert.md)).
- **Filtragem por situação**: só alunos **ativos** (`situation = "ACTIVE"`) entram
  no banco. Inativos/bloqueados ficam fora.
- A Curseduca expõe a **Members API em outro subdomínio** (`prof.curseduca.pro`),
  diferente da Contents/Lessons API (`clas.curseduca.pro`). O swagger oficial fica
  em <https://prof.curseduca.pro/docs>.

## Decisão

### 1. Modelo de dados mínimo

Criamos a tabela `members` com **apenas 5 campos de dado** + auditoria:

| Campo | Tipo | Origem | LGPD |
| ----- | ---- | ------ | ---- |
| `email` | string `@unique` | `Member.email` | PII — chave de identificação |
| `name` | string | `Member.name` | PII — identificação |
| `curseduca_id` | int? `@unique` | `Member.id` | técnica — pra cruzar com outras APIs |
| `uuid` | string? `@unique` | `Member.uuid` | técnica — chave estável |
| `created_at_curseduca` | datetime? | `Member.createdAt` | auditoria — quando criou na plataforma |
| `created_at` / `updated_at` | datetime | local | auditoria |

**Não armazenamos**: documento (CPF), telefone, endereço, imagem, slug público,
descrição/bio, situation (já filtrado por ACTIVE), último acesso, grupos,
tenants. Tudo isso continua vivo só na Curseduca e é consultado sob demanda
quando necessário.

> **`expires_at` foi descartado nessa primeira versão.** A "data de expiração"
> na Curseduca é por grupo (turma), não por membro. Em vez de modelar isso,
> optamos por **filtrar somente membros `ACTIVE`** no seed — quem expira fica
> de fora da base. Se a necessidade evoluir (ex: dashboards de churn), criamos
> uma tabela auxiliar `member_groups` num próximo ADR.

### 2. Fonte de dados — dois endpoints cruzados por e-mail

O scraping consome **dois endpoints da Members API** e consolida por e-mail
normalizado (lowercase + trim):

| Etapa | Endpoint | Por quê |
| ----- | -------- | ------- |
| (1) | `GET /members` | Source-of-truth de `name`, `email`, `situation`, `createdAt` |
| (2) | `GET /groups` + `GET /groups/{id}/members` | Redundância defensiva: garante `id` e `uuid` mesmo se o `/members` não retornar (alguns tenants antigos omitem) |

A lógica fica em `SeedMembersService.consolidate()`:

1. Pagina `/members` e filtra `situation === 'ACTIVE'`.
2. Pagina todos os grupos e seus membros para montar um **índice
   `email → {id, uuid}`**.
3. Faz upsert pelo email normalizado, com `id`/`uuid` vindos primeiro de
   `/members` e como fallback do índice de grupos.
4. **Não** inclui emails que existem só em `/groups/{id}/members` mas não em
   `/members` ativo — isso evitaria o filtro de situation.

### 3. Base URL separada para a Members API

Adicionamos `CURSEDUCA_MEMBERS_BASE_URL` (default `https://prof.curseduca.pro`)
no env. O `CurseducaService` mantém **dois clientes Axios** com a mesma
autenticação (Bearer + `api_key`), um para cada subdomínio.

```ts
this.http        = axios.create({ baseURL: env.cursedudaBaseUrl,        ... });
this.membersHttp = axios.create({ baseURL: env.cursedudaMembersBaseUrl, ... });
```

Métodos `listAllMembers()`, `listAllGroups()` e `listMembersOfGroup()` usam
`membersHttp`; `listAllContents()` e `listAllLessons()` seguem em `http`.

### 4. Scripts dedicados

`package.json`:

```json
"seed:members":         "ts-node ... src/seed/seed-members.ts",
"seed:members:dry-run": "DRY_RUN=true ts-node ... src/seed/seed-members.ts"
```

Conforme o padrão já estabelecido para o seed de conteúdos.

### 5. Endpoints REST (`/api/v1/members`)

Três rotas read-only, todas protegidas pelo `ApiKeyGuard` global
([ADR-0012](./0012-api-key-auth.md)):

| Método | Rota | Descrição |
| ------ | ---- | --------- |
| GET | `/api/v1/members` | Lista paginada + busca opcional por nome/email |
| GET | `/api/v1/members/by-email/:email` | Lookup pelo e-mail |
| GET | `/api/v1/members/:id` | Lookup pelo id local |

## Alternativas consideradas

- **Persistir CPF, telefone e endereço também**
  - Pró: evita futuras chamadas à Curseduca para enriquecer.
  - Contra: viola minimização da LGPD sem finalidade declarada. Se um app
    interno precisar disso, faz uma chamada direta à Curseduca naquele momento.
- **Modelar `expires_at` por aluno**
  - Pró: cobre o caso de quem quer ver "quando expira".
  - Contra: o conceito não existe por aluno (é por grupo). Modelar exigiria
    `member_groups` agora. Adiamos.
- **Usar `GET /api/v1/members/report`**
  - Pró: existe um endpoint específico de "relatório".
  - Contra: na prática gera CSV/export assíncrono enviado por e-mail; é um
    fluxo de admin, não um endpoint REST consumível em loop.
- **Apenas `/members` (sem cruzar com `/groups`)**
  - Pró: mais simples (1 endpoint), ~10x mais rápido (≈ 80 req vs 800 req).
  - Contra: se o `/members` deixar de retornar `id`/`uuid` para algum tenant
    (já vimos isso documentado no swagger), perdemos a chave. O cruzamento é
    barato (apenas leitura, 1x por seed semanal) e dá robustez.

## Consequências

### Positivas

- Aderência à **LGPD por design** — coletamos só `email`, `name`, `createdAt`.
- **Banco compacto**: ~8 mil alunos ocupam < 2 MB.
- **Idempotente**: rerun é seguro (upsert por email).
- **Filtro implícito** de inativos: o seed só replica `ACTIVE`. Quem expirar
  desaparece naturalmente na próxima execução.
- Reaproveita 100% da paginação já existente (`CurseducaService.paginate`).

### Negativas / trade-offs

- O scraping leva **~10 minutos** para ~8k alunos por causa do cruzamento
  com `/groups`. Aceitável para um job semanal, mas se aumentar muito,
  paralelizar `/groups/{id}/members` com `Promise.all(concurrency=5)`.
- Quem ficar INACTIVE/BLOCKED na Curseduca **continua no nosso banco** até a
  próxima execução semanal. Para esse intervalo, consumidores devem assumir
  que a base pode estar até 7 dias atrasada.
- **Sem soft-delete**: o seed só faz upsert. Alunos removidos da Curseduca
  (não inativados, removidos de verdade) não são apagados localmente. Próxima
  iteração: comparar a base local vs lista atual e marcar como `deleted_at`.

### Neutras / a observar

- **Cron compartilhado vs separado**: o `seed:members` ainda não está no
  GitHub Actions. Decidir se entra no mesmo workflow do `seed` de conteúdos
  ou em um separado (provavelmente o mesmo, para reduzir duplicação de
  config). Acompanhar em ADR-0010 ou novo ADR.
- Se aparecer demanda de buscar **muitos** alunos por filtros complexos,
  considerar full-text search (Postgres `tsvector`) — hoje usamos `ILIKE`.

## Implementação

- [`prisma/schema.prisma`](../../prisma/schema.prisma) — modelo `Member`
- [`prisma/migrations/20260615224500_add_members/`](../../prisma/migrations/) — migration
- [`src/integrations/curseduca/curseduca.service.ts`](../../src/integrations/curseduca/curseduca.service.ts) — clientes duplos
- [`src/integrations/curseduca/curseduca.types.ts`](../../src/integrations/curseduca/curseduca.types.ts) — `CurseducaMember`, `CurseducaGroup`, `CurseducaGroupMember`
- [`src/seed/seed-members.service.ts`](../../src/seed/seed-members.service.ts) — orquestra coleta, filtro e upsert
- [`src/seed/seed-members.ts`](../../src/seed/seed-members.ts) — entrypoint do script
- [`src/modules/members/`](../../src/modules/members/) — controller + service + DTOs

## Referências

- [ADR-0006 — Seed idempotente com upsert](./0006-seed-idempotent-upsert.md)
- [ADR-0009 — Bearer JWT na Curseduca](./0009-curseduca-bearer-auth.md)
- [ADR-0011 — Convenções da API REST](./0011-rest-api-conventions.md)
- [ADR-0012 — Auth por API key](./0012-api-key-auth.md)
- [LGPD — Lei 13.709/2018, Art. 6º II (adequação) e III (necessidade)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [Swagger da Members API](https://prof.curseduca.pro/docs)
