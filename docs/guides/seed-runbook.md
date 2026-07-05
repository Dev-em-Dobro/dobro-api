# Runbook — Executando o seed

A dobro-api tem **dois seeds independentes** — um para conteúdos (cursos/aulas)
e outro para alunos (members). Eles podem ser executados em qualquer ordem e
não compartilham estado.

| Seed | Comando | O que importa | Frequência |
| ---- | ------- | ------------- | ---------- |
| Conteúdos | `pnpm seed` | `courses`, `modules`, `lessons`, `tags` | semanal (cron) |
| Alunos | `pnpm seed:members` | `members` (só `situation=ACTIVE`) | semanal (cron) |
| Legendas | `pnpm seed:subtitles` | `lesson_subtitles` (Curseduca + Panda) | manual |

Cada seed tem sua versão `:dry-run` (não grava no banco, só loga estatísticas).

## Quando rodar o seed

| Situação | Comando |
| -------- | ------- |
| Banco vazio, primeira carga de conteúdos | `pnpm seed` |
| Banco vazio, primeira carga de alunos | `pnpm seed:members` |
| Validar API key/integração sem gravar | `pnpm seed:dry-run` ou `pnpm seed:members:dry-run` |
| Resincronizar após mudanças na Curseduca | `pnpm seed` / `pnpm seed:members` (idempotente) |
| Importar legendas das aulas de vídeo | `pnpm seed:subtitles` (após `pnpm seed`) |
| Após modificar o schema Prisma | rodar migration → depois o(s) seed(s) afetado(s) |

> 🔁 Em produção, o seed de conteúdos roda **automaticamente toda semana** via
> GitHub Actions — veja [`github-actions-cron.md`](./github-actions-cron.md).
> O seed de alunos ainda **não está no cron** (ver [ADR-0013](../decisions/0013-members-module.md)
> seção "a observar") — execute manualmente até definirmos a estratégia.

## Pré-requisitos

- `.env` preenchido (`CURSEDUCA_API_KEY`, `CURSEDUCA_ACCESS_TOKEN`, `DOBRO_API_DATABASE_URL`).
- `CURSEDUCA_MEMBERS_BASE_URL` setado (default `https://prof.curseduca.pro`) — só relevante para `seed:members`.
- Migrations aplicadas (`pnpm prisma:migrate:deploy`).
- Conectividade com `clas.curseduca.pro`, `prof.curseduca.pro` e o Postgres.

## Seed de conteúdos (`pnpm seed`)

```bash
pnpm seed
```

ou em dry-run:

```bash
pnpm seed:dry-run
# equivale a
DRY_RUN=true pnpm seed
```

### O que acontece em ordem

```mermaid
flowchart TB
    A[Inicia AppContext apenas com SeedModule]
    A --> B[Em paralelo: lista contents + lista lessons da Curseduca]
    B --> C[Agrupa lessons por course.slug → section.title]
    C --> D{DRY_RUN?}
    D -- sim --> E[Conta totais e imprime stats — sem gravar]
    D -- não --> F[Para cada curso, abre transação Prisma]
    F --> G[upsert Course → upsert Module → upsert Lesson → upsert Tag + LessonTag]
    G --> H[COMMIT]
    H --> I{Mais cursos?}
    I -- sim --> F
    I -- não --> J[Loga stats e fecha contexto]
```

### Output esperado

```
[Bootstrap] Iniciando seed
[CurseducaService] Buscando /api/reports/contents (page 1, offset=0, limit=100)
[CurseducaService] Total recebido de /api/reports/contents: 12 item(ns)
[CurseducaService] Buscando /api/reports/lessons (page 1, offset=0, limit=100)
...
[SeedService] Cursos recebidos: 12
[SeedService] Aulas recebidas: 480
[SeedService] Seed finalizado — cursos=12, modulos=48, aulas=480, tags=120, orfãs=0
[Seed] Resumo: {"courses":12,"modules":48,"lessons":480,"tags":120,"orphanLessons":0,"dryRun":false}
```

## Seed de alunos (`pnpm seed:members`)

```bash
pnpm seed:members
# ou em dry-run:
pnpm seed:members:dry-run
```

> ⏱️ **Demora ~10 minutos** para ~8 mil alunos. Tempo dominado por (a) o cruzamento
> com `/groups/{id}/members` e (b) os ~7.500 upserts no Neon (rede serverless).
> Em ambiente local com banco próximo, fica em ~5 min.

### O que acontece em ordem

```mermaid
flowchart TB
    A[Inicia AppContext com SeedMembersModule] --> B[GET /members com paginação]
    B --> C[GET /groups]
    C --> D[Para cada grupo: GET /groups/&#123;id&#125;/members]
    D --> E[Monta índice email → &#123;id, uuid&#125;]
    E --> F[Filtra /members onde situation = ACTIVE]
    F --> G[Consolida: para cada email ativo, enriquece id/uuid via índice]
    G --> H{DRY_RUN?}
    H -- sim --> I[Imprime amostra + stats — sem gravar]
    H -- não --> J[upsert por email — N requisições sequenciais]
    J --> K[Loga stats e fecha contexto]
```

### Output esperado (último seed real, 7.598 alunos)

```
[SeedMembersService] Iniciando seed de alunos
[CurseducaService] Total recebido de /members: 7991 item(ns) (totalCount=7991)
[CurseducaService] Buscando /groups (page 1, offset=0, limit=100)
[CurseducaService] Total recebido de /groups: 29 item(ns)
...
[CurseducaService] Total recebido de /groups/1/members: 6751 item(ns)
[SeedMembersService] Índice de id Curseduca montado: 7308 emails únicos a partir de 16196 associações
[SeedMembersService] Ativos após filtro de situation: 7599
[SeedMembersService] Alunos consolidados prontos para upsert: 7598
[SeedMembersService] Seed de alunos finalizado — ativos=7599, upserted=7598, comId=7598, semId=0
[SeedMembers] Resumo: {
  "membersFromList": 7991,         // total retornado por /members
  "membersFromGroups": 16196,      // total de associações em grupos (com repetição)
  "groupsScanned": 29,
  "activeAfterFilter": 7599,       // ACTIVE em /members
  "resolvedWithCurseducaId": 7598, // têm id/uuid Curseduca
  "withoutCurseducaId": 0,
  "upserted": 7598,
  "skippedMissingEmail": 1,
  "dryRun": false
}
```

### Estatísticas reportadas

| Campo | Significado |
| ----- | ----------- |
| `membersFromList` | total bruto retornado por `/members` (inclui inativos) |
| `membersFromGroups` | soma de associações em grupos (1 aluno em N grupos conta N vezes) |
| `groupsScanned` | quantos grupos foram varridos |
| `activeAfterFilter` | quantos sobraram após filtrar `situation === 'ACTIVE'` |
| `resolvedWithCurseducaId` / `withoutCurseducaId` | quantos têm e quantos não têm `id` Curseduca |
| `upserted` | quantos foram efetivamente persistidos (0 em dry-run) |
| `skippedMissingEmail` | descartados por estar sem email no payload |
| `dryRun` | true/false |

## Idempotência

Ambos os seeds são seguros para rodar **N vezes**.

| Seed | Chave de upsert | Como dedup |
| ---- | --------------- | ---------- |
| Conteúdos | `curseduca_id` `@unique` por entidade | `prisma.X.upsert({ where: { curseducaId }, ... })` |
| Alunos | `email` normalizado `@unique` | `prisma.member.upsert({ where: { email }, ... })` |

Detalhes em [ADR-0006](../decisions/0006-seed-idempotent-upsert.md) e
[ADR-0013](../decisions/0013-members-module.md).

> ⚠️ **`Module` usa ID sintético**. Se um módulo for **renomeado** na Curseduca, o seed criará uma nova linha em `modules` e a antiga ficará órfã (sem lessons). Limpeza manual recomendada nesse caso. Detalhes em [ADR-0004](../decisions/0004-module-synthetic-id.md).

> ⚠️ **Alunos que ficam INACTIVE/BLOCKED na Curseduca continuam no banco local** até a próxima execução semanal. Não fazemos soft-delete. Ver [ADR-0013](../decisions/0013-members-module.md) — "Negativas / trade-offs".

## Estatísticas do seed de conteúdos

| Campo | Significado |
| ----- | ----------- |
| `courses` | número de upserts de curso na execução |
| `modules` | número de upserts de módulo |
| `lessons` | número de upserts de aula |
| `tags` | número de associações `LessonTag` (não tags distintas!) |
| `orphanLessons` | aulas descartadas por terem `section.content.slug` ausente em `/api/reports/contents` |
| `dryRun` | booleano: gravou no banco ou não |

## Falhas comuns

### `Request failed with status code 401` / `403 No access token was provided`

Token inválido ou expirado. Os endpoints `/api/reports/*` exigem **Bearer JWT** ([ADR-0009](../decisions/0009-curseduca-bearer-auth.md)). Gere um novo no painel admin da Curseduca e atualize `CURSEDUCA_ACCESS_TOKEN` no `.env`. Se aparecer 401 mesmo com token recente, decodifique o JWT (em [jwt.io](https://jwt.io)) e confira o claim `exp`.

### `Request failed with status code 429`

Rate limit (não documentado pela Curseduca). Aguarde alguns minutos. Se persistir, diminua `CURSEDUCA_PAGE_SIZE` ou adicione sleep entre chamadas (alterar `CurseducaService.paginate`).

### `connect ETIMEDOUT` ao banco

Neon entra em sleep quando sem uso. A primeira conexão pode demorar — Prisma já tem retry interno, mas se persistir verifique se a URL usa o endpoint `-pooler`.

### `Aula curseducaId=X sem section.content.slug — ignorada`

Esperado quando a Curseduca retorna uma lesson "solta" sem curso associado. Verifique no painel da Curseduca; pode ser uma lesson que foi movida e ficou inconsistente.

### Curso com `stats.orphanLessons > 0`

Há lessons cujo `section.content.slug` não aparece em `/api/reports/contents`. Possíveis causas:

- O curso está com `permission` privado e a API key não tem acesso.
- O curso foi arquivado mas as lessons continuam aparecendo.

Ação: revisar o curso na Curseduca e ajustar permissão, ou aceitar como _wontfix_.

## Rollback

Caso algum seed grave dados inconsistentes (improvável dado o desenho transacional), as opções são:

1. **Reverter para snapshot do banco** (Neon faz branch/point-in-time).
2. **Apagar tabelas e rodar de novo**:

```sql
-- Conteúdos
TRUNCATE TABLE lesson_tags, lessons, modules, tags, courses RESTART IDENTITY CASCADE;

-- Alunos (independente das demais)
TRUNCATE TABLE members RESTART IDENTITY;
```

Depois `pnpm seed` e/ou `pnpm seed:members`.

## Seed de legendas (`pnpm seed:subtitles`)

Importa legendas VTT/SRT das aulas de vídeo (Curseduca Cplayer + Panda Video). **Rode após** `pnpm seed`.

```bash
pnpm seed:subtitles:dry-run   # validar sem gravar
pnpm seed:subtitles           # gravar em lesson_subtitles
```

Guia completo: [subtitles-sync.md](./subtitles-sync.md).
