# ADR-0006 — Seed idempotente com upsert transacional

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

O comando `pnpm seed` será executado **múltiplas vezes** ao longo do tempo:

- Para popular o banco vazio na primeira vez.
- Para resincronizar dados após mudanças na Curseduca.
- Em ambientes diferentes (local, staging, produção).

Não podemos:

- Criar duplicatas a cada execução.
- Deixar o banco num estado inconsistente se uma execução falhar no meio.

## Decisão

Implementamos o seed como **idempotente** e **transacional por agregado (Course)**.

### 1. Idempotência via `upsert` por `curseduca_id`

Cada entidade tem `curseduca_id` `@unique`. Toda gravação é `prisma.<entity>.upsert({ where: { curseducaId }, create, update })`.

### 2. Transação por curso (com timeout estendido)

Cada curso (e tudo embaixo dele — módulos, aulas, tags) é persistido dentro de `prisma.$transaction(async (tx) => { ... }, { timeout, maxWait })`. Se algo falhar no meio do curso, **nenhuma das mudanças daquele curso é persistida**, mas os cursos anteriores já comitados ficam intactos.

> ⚠️ **Timeout do Prisma**: por padrão, uma transação interativa do Prisma tem `timeout=5s` — insuficiente para cursos grandes (centenas de aulas + tags). Usamos `timeout=120s` e `maxWait=15s`. Sintomas se o limite estourar:
>
> ```
> Transaction API error: Transaction not found.
> Transaction ID is invalid, refers to an old closed transaction Prisma doesn't have information about anymore...
> ```
>
> Em execução real, o seed completo (43 cursos / 1.853 aulas) levou ~2 min 24 s.

```ts
for (const [courseSlug, modules] of grouped.entries()) {
  await this.prisma.$transaction(async (tx) => {
    const course = await tx.course.upsert({...});
    for (const [moduleTitle, lessons] of modules.entries()) {
      const module = await tx.module.upsert({...});
      for (const lesson of lessons) {
        await tx.lesson.upsert({...});
        // tags + LessonTag (também upsert)
      }
    }
  });
}
```

### 3. Modo `DRY_RUN`

Setando `DRY_RUN=true` (ou `pnpm seed:dry-run`), o serviço:

- Busca tudo da Curseduca normalmente.
- Calcula as estatísticas.
- **Não abre nenhuma transação** com o banco.

Útil para validar a integração antes de gravar.

## Alternativas consideradas

- **`createMany({ skipDuplicates: true })`**
  - Pró: rápido para inserções.
  - Contra: não atualiza linhas existentes — perdemos sync de campos quando a Curseduca renomeia algo.
- **Transação única envolvendo todos os cursos**
  - Pró: atomicidade total.
  - Contra: transações longas em Postgres serverless (Neon) são problemáticas — lock prolongado, risco de timeout do pooler.
- **Apagar tudo e recriar**
  - Pró: simplicidade.
  - Contra: perde IDs locais (FKs ficam órfãs), invalida caches que dependem de IDs.

## Consequências

### Positivas

- Seguro reexecutar sem dano.
- Falha parcial é isolada por curso (vemos `[ERROR]` no log mas o resto do banco fica consistente).
- `DRY_RUN` permite validar a chamada à Curseduca sem risco.

### Negativas / trade-offs

- `upsert` faz round-trip por entidade — não é o caminho mais rápido. Em volumes grandes (~10k aulas) pode demorar minutos. Para Fase 3 considerar:
  - Batch via `createMany` + `updateMany` para o caminho rápido.
  - Diff prévio em memória (compara o que mudou antes de gravar).
- O `upsert` de `Lesson` usa `select: { id: true }` para aproveitar o ID local diretamente no `LessonTag` (evita um `findUniqueOrThrow` por aula).

### Neutras / a observar

- O contador `stats.tags` conta a relação `LessonTag` (cada associação aula↔tag), não tags distintas. Documentar isso para evitar confusão.
- Aulas com `section.content.slug` que não está em `/api/reports/contents` são descartadas (warning + `stats.orphanLessons`). Esse comportamento é **intencional** na Fase 0.

## Referências

- [`SeedService.persistCourse()`](../../src/seed/seed.service.ts)
- [Prisma upsert](https://www.prisma.io/docs/orm/reference/prisma-client-reference#upsert)
- [Prisma transactions](https://www.prisma.io/docs/orm/prisma-client/queries/transactions)
