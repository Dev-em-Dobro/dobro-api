# Guia — Workflow com Prisma

## Comandos disponíveis

| Comando | O que faz |
| ------- | --------- |
| `pnpm prisma:generate` | Gera o cliente em `src/generated/prisma` a partir do `schema.prisma` |
| `pnpm prisma:migrate` | Cria/aplica uma migration em dev (rode `pnpm prisma:generate` depois) |
| `pnpm prisma:migrate:deploy` | Aplica migrations já existentes (produção, CI) |
| `pnpm prisma:studio` | Abre o Prisma Studio (UI web do banco) |

## Fluxo padrão de alteração de schema

```mermaid
flowchart LR
    A[Editar prisma/schema.prisma] --> B[pnpm prisma:migrate --name descricao]
    B --> C[Prisma cria SQL em prisma/migrations]
    C --> D[Aplica no banco local]
    D --> E[pnpm prisma:generate]
    E --> F[Commit: schema + migrations + código]
```

### Exemplo

1. Adicione uma coluna no `schema.prisma`:

```prisma
model Lesson {
  // ...
  durationSeconds Int? @map("duration_seconds")
}
```

2. Crie a migration:

```bash
pnpm prisma:migrate --name add_lesson_duration
```

3. Atualize quem consome o campo (ex: mapeamento no `SeedService`).

4. Atualize [`docs/architecture/data-model.md`](../architecture/data-model.md).

5. Faça commit incluindo:

- `prisma/schema.prisma`
- `prisma/migrations/<timestamp>_add_lesson_duration/`
- Código que consome a coluna
- Docs atualizadas

## Convenções de nomenclatura

| Item | Padrão |
| ---- | ------ |
| Modelo (TS) | `PascalCase` singular — `Course`, `Module`, `Lesson` |
| Tabela (SQL) | `snake_case` plural via `@@map("modules")` |
| Coluna | `camelCase` no Prisma, `snake_case` no SQL via `@map("created_at")` |
| Migration | `descricao_curta_em_snake_case` |
| `curseduca_id` | sempre `Int @unique @map("curseduca_id")` em entidades sincronizadas |

## Quando NÃO usar `prisma migrate dev`

Em **produção** ou em CI/CD, **nunca** use `migrate dev` — ele pode resetar o banco em alguns cenários. Use:

```bash
pnpm prisma:migrate:deploy
```

Esse comando apenas aplica migrations já presentes em `prisma/migrations/`, sem prompt interativo.

## Resetando o banco em dev

⚠️ Apaga tudo:

```bash
pnpm exec prisma migrate reset
```

Útil quando você bagunçou o estado local e quer recomeçar.

## Inspecionando o banco

```bash
pnpm prisma:studio
```

Abre o Prisma Studio em `http://localhost:5555`. Útil para conferir o resultado do seed visualmente.

## Performance — boas práticas para o gateway (Fase 1+)

- Use `select` para limitar colunas em queries de listagem.
- Para joins profundos, prefira `include` consciente — evite `include: { modules: { include: { lessons: true } } }` em endpoints públicos sem paginação.
- Habilite logs de query em dev para detectar N+1: passe `log: ['query']` no construtor do `PrismaClient`.
- Em produção no Neon, certifique-se de usar a URL com `-pooler` (já é o caso).

## Geração do cliente — porque o postinstall

O cliente em `src/generated/prisma` não vai para o Git e só existe depois que `prisma generate` roda. O `postinstall` do pacote chama isso automaticamente, mas:

- O pnpm 10+ bloqueia esses scripts por default — precisa de `pnpm-workspace.yaml > onlyBuiltDependencies`. Detalhes em [ADR-0007](../decisions/0007-pnpm-package-manager.md).
- Em CI, garanta uma etapa explícita `pnpm prisma:generate` antes do build.

## Referências

- [Prisma docs](https://www.prisma.io/docs)
- [`prisma/schema.prisma`](../../prisma/schema.prisma)
- [ADR-0002 — Prisma + Neon](../decisions/0002-prisma-postgres-neon.md)
