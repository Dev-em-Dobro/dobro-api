# Runbook — Executando o seed

## Quando rodar o seed

| Situação | Comando |
| -------- | ------- |
| Banco vazio, primeira carga | `pnpm seed` (local) |
| Validar API key/integração sem gravar | `pnpm seed:dry-run` |
| Resincronizar após mudanças na Curseduca | `pnpm seed` (idempotente) ou trigger manual via GitHub Actions |
| Após modificar o schema Prisma | rodar migration → depois `pnpm seed` |

> 🔁 Em produção, o seed roda **automaticamente toda semana** via GitHub Actions — veja [`github-actions-cron.md`](./github-actions-cron.md). Para forçar uma execução fora do horário agendado, use o "Run workflow" na aba Actions.

## Pré-requisitos

- `.env` preenchido (`CURSEDUCA_API_KEY`, `DOBRO_API_DATABASE_URL`).
- Migrations aplicadas (`pnpm prisma:migrate:deploy`).
- Conectividade com `clas.curseduca.pro` e com o Postgres.

## Comando

```bash
pnpm seed
```

ou em dry-run:

```bash
pnpm seed:dry-run
# equivale a
DRY_RUN=true pnpm seed
```

## O que acontece em ordem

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

## Output esperado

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

## Idempotência

O seed é seguro para rodar **N vezes**. Cada entidade tem `curseduca_id` `@unique` e usamos `upsert`. Detalhes em [ADR-0006](../decisions/0006-seed-idempotent-upsert.md).

> ⚠️ **`Module` usa ID sintético**. Se um módulo for **renomeado** na Curseduca, o seed criará uma nova linha em `modules` e a antiga ficará órfã (sem lessons). Limpeza manual recomendada nesse caso. Detalhes em [ADR-0004](../decisions/0004-module-synthetic-id.md).

## Estatísticas reportadas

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

Caso o seed grave dados inconsistentes (improvável dado o desenho transacional), as opções são:

1. **Reverter para snapshot do banco** (Neon faz branch/point-in-time).
2. **Apagar tabelas e rodar de novo**:

```sql
TRUNCATE TABLE lesson_tags, lessons, modules, tags, courses RESTART IDENTITY CASCADE;
```

Depois `pnpm seed`.
