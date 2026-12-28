# Runbook — Executando o seed

Os seeds copiam dados da Curseduca para a dobro-api. Rode **conteúdos → produtos → alunos**: os acessos dependem dos produtos, e os produtos dependem dos cursos.

| Seed | Comando | O que importa | Frequência |
| ---- | ------- | ------------- | ---------- |
| Conteúdos | `pnpm seed` | `courses`, `modules`, `lessons` (com texto), `lesson_materials`, `tags` | semanal (cron) |
| Produtos | `pnpm seed:products` | `products`, `product_courses`, `product_external_refs` | manual |
| Alunos e acessos | `pnpm seed:members` | `members`, `access_grants` | manual |
| Legendas | `pnpm seed:subtitles` | `lesson_subtitles` (Curseduca + Panda) | manual |

Cada seed tem sua versão `:dry-run` (não grava no banco, só loga estatísticas).

## Quando rodar o seed

| Situação | Comando |
| -------- | ------- |
| Banco vazio, primeira carga de conteúdos | `pnpm seed` |
| Banco vazio, primeira carga de alunos | `pnpm seed:products` e depois `pnpm seed:members` |
| Conferir os acessos com a Curseduca | `pnpm audit:access` |
| Trazer as compras antigas da Hubla e da TMB | `pnpm import:history <pasta>` |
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
    I -- não --> K[Grava texto, materiais e rascunho das aulas que mudaram]
    K --> J[Loga stats e fecha contexto]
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

## Produtos e acessos

Nesta ordem, com os cursos já importados (`pnpm seed`):

```bash
pnpm seed:products   # produtos, cursos de cada um e turmas que os liberam
pnpm seed:members    # alunos e acessos
pnpm audit:access    # compara com a Curseduca e gera os relatórios
```

`seed:products` e `seed:members` têm versão `:dry-run`. O `audit:access` só lê.

A ordem e as seções dos cursos vêm da vitrine da Curseduca. Mudou a vitrine? Rode `pnpm seed:products` de novo.

As turmas e os produtos ficam em [`products.catalog.ts`](../../src/seed/products.catalog.ts). As regras estão no [ADR-0016](../decisions/0016-curseduca-access-import.md).

### Resumo do `seed:members`

| Campo | Significado |
| ----- | ----------- |
| `members.skipped` | alunos sem e-mail. Corrija o cadastro na Curseduca e rode de novo |
| `memberConflicts` | aluno trocou para um e-mail que já é de outro cadastro. Resolva manualmente |
| `groups.failed` | turmas não lidas. O comando termina com erro; rode de novo |
| `groups.withoutProduct` | turmas fora do catálogo. Os alunos delas **não recebem acesso** por elas |
| `grants` | acessos criados, alterados e sem mudança |
| `linksWithoutMember` | vínculos de alunos que não vieram em `/members` |

### Relatórios do `audit:access`

São dois CSVs em `reports/`, que abrem direto no Excel. **Contêm e-mails de alunos**: não compartilhe e apague depois de usar.

`acessos-*.csv` lista as divergências por aluno e produto:

| `type` | Significado |
| ------ | ----------- |
| `FALTA_ACESSO` | tem na Curseduca e não tem aqui: seria bloqueado na virada |
| `ACESSO_A_MAIS` | tem aqui e não tem na Curseduca |
| `DATA_DIFERENTE` | os dois liberam, com vencimentos diferentes |

`turmas-*.csv` mostra os produtos de cada turma e os cursos que os alunos dela perderiam ou ganhariam.

## Histórico de compras (`pnpm import:history`)

Traz as compras da Hubla e da TMB feitas antes dos webhooks. As regras estão no [ADR-0018](../decisions/0018-purchase-history.md).

1. Exporte os arquivos para uma pasta **fora do repositório**: eles têm dados pessoais.
   - **Hubla**: Vendas → Exportar faturas (`.xlsx`). O período máximo é de um ano; use quantos arquivos precisar.
   - **TMB**: exportação de pedidos (`.csv`), sem filtro de período nem de produto.
2. Rode `pnpm seed:products` e `pnpm seed:members`, para ter as ofertas e os alunos.
3. Gere o relatório, que não grava nada: `pnpm import:history "C:/pasta"`.
4. Confira os dois CSVs em `reports/` e, se estiver certo, grave: `pnpm import:history "C:/pasta" --apply`.

Pode rodar de novo com arquivos mais novos: só muda o que ela mesma criou, nunca o que veio dos webhooks.

`historico-ofertas` compara, por oferta, o prazo usado com o que a Curseduca deu. `historico-compras` lista o que merece conferência:

| Situação | Significado | O que `--apply` faz |
| -------- | ----------- | ------------------- |
| `GANHA_PRAZO` | a compra vence depois da Curseduca | grava o prazo da compra |
| `GANHA_ACESSO` | pagou e está sem acesso na Curseduca | libera |
| `CONTA_NOVA` | pagou e não há aluno com esse e-mail | cria o aluno e libera |
| `EM_ATRASO_COM_ACESSO` e `EM_ATRASO_SEM_ACESSO` | parcela em atraso | não muda o acesso; guarda o prazo da compra para quando regularizar |
| `ENCERRADA_COM_ACESSO` | reembolsada ou cancelada, com a turma ainda ativa | nada |
| `ALUNO_INATIVO` | pagou, mas está inativo na Curseduca | nada |
| `SEM_CADASTRO` | oferta que não libera nenhum produto aqui | nada |
| `MENSAL` | assinatura mensal: o arquivo não diz se continua ativa | nada |

A coluna `outra_compra_valida` ajuda a separar quem reembolsou e comprou de novo.

## Idempotência

Todos os seeds são seguros para rodar **N vezes**.

| Seed | Chave de upsert | Como dedup |
| ---- | --------------- | ---------- |
| Conteúdos | `curseduca_id` `@unique` por entidade | `prisma.X.upsert({ where: { curseducaId }, ... })` |
| Alunos | `curseduca_id`, depois `email` | compara com o banco e grava só o que mudou |
| Acessos | aluno + produto + origem + turma | idem |

Detalhes em [ADR-0006](../decisions/0006-seed-idempotent-upsert.md) e
[ADR-0013](../decisions/0013-members-module.md).

> ⚠️ **`Module` usa ID sintético**. Se um módulo for **renomeado** na Curseduca, o seed criará uma nova linha em `modules` e a antiga ficará órfã (sem lessons). Limpeza manual recomendada nesse caso. Detalhes em [ADR-0004](../decisions/0004-module-synthetic-id.md).

> ⚠️ **Mudanças na Curseduca só chegam aqui quando o `seed:members` roda.** Alunos inativados passam a `status = INACTIVE`; não apagamos ninguém.

## Estatísticas do seed de conteúdos

| Campo | Significado |
| ----- | ----------- |
| `courses` | número de upserts de curso na execução |
| `modules` | número de upserts de módulo |
| `lessons` | número de upserts de aula |
| `tags` | número de associações `LessonTag` (não tags distintas!) |
| `orphanLessons` | aulas descartadas por terem `section.content.slug` ausente em `/api/reports/contents` |
| `videosOnlyOnCurseduca` | aulas cujo vídeo ainda não foi copiado para o Panda ([ADR-0019](../decisions/0019-panda-videos.md)). Tem que ser 0 antes de cancelar a Curseduca |
| `contentsChanged` | aulas com texto, materiais ou publicação diferentes do banco ([ADR-0020](../decisions/0020-lesson-content.md)) |
| `filesOnlyOnCurseduca` | arquivos e imagens das aulas ainda guardados na Curseduca. Tem que ser 0 antes de cancelar |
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
2. **Apagar só os acessos importados e rodar de novo**:

```sql
DELETE FROM access_grants WHERE source = 'CURSEDUCA';
```

Depois `pnpm seed:members`.

> ⚠️ Não use `TRUNCATE ... CASCADE` em `members`, `products` ou `courses`. Ele apaga junto os acessos da Hubla, da TMB e os manuais, que a Curseduca não tem como devolver.

## Seed de legendas (`pnpm seed:subtitles`)

Importa legendas VTT/SRT das aulas de vídeo (Curseduca Cplayer + Panda Video). **Rode após** `pnpm seed`.

```bash
pnpm seed:subtitles:dry-run   # validar sem gravar
pnpm seed:subtitles           # gravar em lesson_subtitles
```

Guia completo: [subtitles-sync.md](./subtitles-sync.md).
