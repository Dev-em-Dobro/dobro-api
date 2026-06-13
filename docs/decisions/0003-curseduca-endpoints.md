# ADR-0003 — Endpoints da Curseduca para o seed

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

A Curseduca expõe **dezenas de endpoints** ([swagger](https://clas.curseduca.pro/docs)). Para popular o banco com `Course → Module → Lesson` precisamos escolher:

- O endpoint que retorne **todos** os cursos com paginação.
- O endpoint que retorne **todas** as aulas, idealmente já com `section` (módulo) e a referência do curso aninhadas — para evitar N chamadas por curso.

Restrições:

- API key (header `api_key`) deve ser suficiente.
- Idealmente endpoints paginados de forma uniforme (`metadata.hasMore`).
- Mínimo de chamadas (sem N+1).

## Decisão

Usamos **dois endpoints** no seed:

1. **`GET /api/reports/contents`** → fonte de `Course`. Retorna metadados ricos: `id`, `uuid`, `slug`, `title`, `images`, `category`, `type`, `pricing`, `instructors`, `groups`.
2. **`GET /api/reports/lessons`** → fonte de `Lesson` **e** de `Module`. Retorna cada aula com `section.title`, `section.order` e `section.content.slug` aninhados. Com isso, conseguimos derivar a árvore inteira sem precisar de um terceiro endpoint para "listar seções".

A "ponte" entre lesson e curso é feita por `lesson.section.content.slug` ↔ `content.slug`.

## Alternativas consideradas

- **Endpoint de "estrutura completa do curso"** (`/contents/{id}/structure` ou similar) — não existe no swagger público. Teríamos que pedir suporte da Curseduca.
- **Iterar `Content` e, por curso, chamar um endpoint de aulas filtrado** — geraria N+1 chamadas e o swagger não expõe `lessons?contentId=`.
- **Usar `/showcases`** — só lista vitrines, não a árvore completa.
- **Usar `/search`** — busca textual, não dump completo.

## Consequências

### Positivas

- **2 chamadas paginadas** (em paralelo) bastam para reconstruir a árvore.
- Como `Lesson.section.content.slug` aponta para `Content.slug`, garantimos consistência se a Curseduca renomear (slug é a chave estável que escolheram expor).
- Idempotência: ambos endpoints expõem IDs estáveis para `Content` e `Lesson` — usamos como `curseduca_id` no Prisma.

### Negativas / trade-offs

- `Section` (módulo) **não tem ID estável** na resposta — tivemos que criar ID sintético ([ADR-0004](./0004-module-synthetic-id.md)).
- Se a Curseduca mudar o shape de `Lesson.section.content`, o seed quebra silenciosamente. Mitigamos com tipos fortes em `curseduca.types.ts` — qualquer mudança aparece como erro de TS na próxima atualização.
- Lessons cujo `section.content.slug` não existe em `/api/reports/contents` (curso oculto/excluído mas com aulas órfãs) são **descartadas com warning**. Esse comportamento é registrado em `stats.orphanLessons`.

### Neutras / a observar

- Quando a Fase 1 (endpoints do gateway) demandar mais dados (ex: preço, instrutores ricos), basta enriquecer o modelo `Course` puxando os mesmos campos já vindos de `/api/reports/contents`.

## Referências

- [Swagger Curseduca](https://clas.curseduca.pro/docs)
- [Schema OpenAPI](https://clas.curseduca.pro/docs-json)
- [`CurseducaService`](../../src/integrations/curseduca/curseduca.service.ts)
- [`docs/architecture/curseduca-integration.md`](../architecture/curseduca-integration.md)
