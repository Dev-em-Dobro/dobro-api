# ADR-0004 — ID sintético determinístico para `Module`

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

Cada `Lesson` da Curseduca traz uma `section` (módulo) aninhada com:

```jsonc
"section": {
  "title": "Módulo 1 — Bem-vindo",
  "order": 1,
  "content": { "title": "Curso X", "slug": "curso-x", "image": {...} }
}
```

**Não há `section.id` na resposta de `/api/reports/lessons`.** Sem um ID estável, qualquer reexecução do seed acabaria criando módulos duplicados (porque seria preciso usar `findFirst({ where: { title, courseId } })`+`create` em vez de `upsert`).

Restrições / requisitos:

- Seed precisa ser **idempotente** ([ADR-0006](./0006-seed-idempotent-upsert.md)).
- A coluna `curseduca_id` do modelo `Module` é `@unique` — ela precisa ter um valor estável.
- Não queremos uma `unique constraint` composta em `(course_id, title)` no Prisma só para isso (deixa migrations e código mais verboso).

## Decisão

Geramos um **ID sintético determinístico** para cada `Module`, com a fórmula:

```
hash = FNV-1a 32 bits de section.title
high = (course_id & 0x7F) << 24
low  = hash >>> 8           // 24 bits
id   = (high | low) & 0x7FFFFFFF
```

Implementado em [`SeedService.buildModuleSyntheticId()`](../../src/seed/seed.service.ts):

```ts
private buildModuleSyntheticId(courseId: number, title: string): number {
  let hash = 2166136261;
  for (let i = 0; i < title.length; i += 1) {
    hash ^= title.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const low = hash >>> 8;
  const high = courseId & 0x7f;
  const id = ((high << 24) | low) >>> 0;
  return id & 0x7fffffff;
}
```

**Propriedade**: para o mesmo `(courseId, title)`, gera **sempre o mesmo Int positivo** (cabendo em Int32 do Postgres) — então o `upsert` por `curseduca_id` funciona entre execuções.

## Alternativas consideradas

- **Unique constraint composta `@@unique([courseId, title])`**
  - Pró: não polui o domínio com um ID sintético.
  - Contra: precisaríamos de `upsert` com `where: { courseId_title: {...} }`, e migrar isso quando a Curseduca eventualmente passar a expor o ID real fica mais trabalhoso. Continua sendo uma alternativa válida se quisermos refatorar.
- **`section_id` opcional + lookup por título**
  - Contra: `curseduca_id` ficaria nullable, perdemos a garantia de idempotência via banco.
- **UUID v5 baseado em (courseId, title)**
  - Pró: também é determinístico.
  - Contra: tipo da coluna mudaria para string, comparações ficam mais caras, e nenhuma vantagem real frente ao Int32 hash.
- **Pedir à Curseduca expor `section.id`**
  - Caminho ideal a longo prazo. Não bloqueia a Fase 0.

## Consequências

### Positivas

- Seed 100% idempotente sem coluna composta única.
- Solução isolada num único método — fácil de substituir quando a Curseduca expor o ID real (basta trocar `buildModuleSyntheticId` por `lesson.section.id` no `seed.service.ts`).

### Negativas / trade-offs

- **Colisão teórica**: dois títulos diferentes podem gerar o mesmo hash de 24 bits. Probabilidade: ~1 em 16,7M por curso. Numa biblioteca com ≤100 módulos por curso, risco prático é desprezível, mas não é **zero**.
- Suporta **127 cursos distintos** sem colisão entre cursos (campo `high` = `courseId & 0x7F`). Acima disso, dois cursos diferentes poderiam mapear para o mesmo `high` — mas como o hash do `low` muda com o título, a chance de colisão real continua ínfima. Se ultrapassarmos 127 cursos, **revisitar este ADR**.
- Migrar para o ID real da Curseduca no futuro exige um script de remapeamento (todos os `module.curseduca_id` mudariam).

### Neutras / a observar

- Se a Curseduca renomear um módulo, o ID sintético muda → o seed cria um módulo novo e deixa o antigo órfão. Para detectar isso, precisamos comparar `title` antes do upsert. **Esse comportamento é aceitável para Fase 0** — mitigação fica para Fase 3 (sync).

- A Curseduca aceita dois módulos com o mesmo título no mesmo curso (ex.: "Flexbox", no DevQuest Starter). O primeiro usa só o título; os seguintes levam um número: `Flexbox (2)`. Sem isso, os dois viravam um só, com as aulas embaralhadas.

## Referências

- [`SeedService.buildModuleSyntheticId()`](../../src/seed/seed.service.ts)
- [FNV-1a hash](http://www.isthe.com/chongo/tech/comp/fnv/)
- [ADR-0006 — Seed idempotente](./0006-seed-idempotent-upsert.md)
