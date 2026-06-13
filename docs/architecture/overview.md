# Arquitetura — visão geral

## Camadas

A aplicação é organizada em camadas claras, cada uma com responsabilidade única e dependências apontando "para dentro" (regra de dependência do Clean Architecture, adaptado ao NestJS).

```mermaid
flowchart TB
    subgraph Entrypoints["Entrypoints"]
        SEED["seed.ts<br/>(CLI)"]
        HTTP["main.ts<br/>(HTTP — Fase 1)"]
    end

    subgraph App["AppModule"]
        CFG["ConfigModule<br/>+ Zod"]
        PRI["PrismaModule"]
        CURS["CurseducaModule"]
        SEEDMOD["SeedModule"]
    end

    subgraph External["Recursos externos"]
        DB[("Postgres<br/>Neon")]
        API[("Curseduca API<br/>clas.curseduca.pro")]
    end

    SEED --> SEEDMOD
    HTTP --> App
    SEEDMOD --> CURS
    SEEDMOD --> PRI
    CURS --> API
    PRI --> DB
    SEEDMOD --> CFG
    CURS --> CFG
    PRI --> CFG
```

## Componentes principais

### `ConfigModule` (`src/config/`)

- Carrega `.env` via `@nestjs/config`.
- Valida tudo com **Zod** ([ADR-0005](../decisions/0005-env-validation-zod.md)).
- Expõe `EnvService` com getters tipados (`port`, `databaseUrl`, `cursedudaApiKey`…).
- `@Global()` — disponível em qualquer outro módulo sem precisar importar de novo.

### `PrismaModule` (`src/prisma/`)

- Estende `PrismaClient` num `PrismaService` com lifecycle do Nest (`onModuleInit` conecta, `onModuleDestroy` desconecta).
- `@Global()`.
- Não vaza o `PrismaClient` cru — quem consome usa o `PrismaService`.

### `CurseducaModule` (`src/integrations/curseduca/`)

- `CurseducaService` encapsula o `axios` com:
  - `baseURL` e header `api_key` injetados.
  - Timeout de 30s.
  - Paginação automática (`hasMore`/`offset`).
- Tipagens DTO espelhando o schema OpenAPI da Curseduca (`curseduca.types.ts`).

### `SeedModule` (`src/seed/`)

- `SeedService` orquestra a importação:
  1. Busca todos os _contents_ (cursos) da Curseduca.
  2. Busca todas as _lessons_ (aulas) — que já trazem `section` (módulo) aninhada.
  3. Agrupa as lessons por `course.slug` → `section.title`.
  4. Persiste em **transação** por curso, com `upsert` por `curseducaId`.
- `seed.ts` é o entrypoint CLI (`NestFactory.createApplicationContext` — não sobe HTTP).

## Fluxo do seed

```mermaid
sequenceDiagram
    participant CLI as pnpm seed
    participant Seed as SeedService
    participant Curs as CurseducaService
    participant API as Curseduca API
    participant DB as Postgres

    CLI->>Seed: run()
    par Coleta paralela
        Seed->>Curs: listAllContents()
        Curs->>API: GET /api/reports/contents?offset=0
        loop hasMore
            API-->>Curs: page
            Curs->>API: GET ...?offset=N
        end
        Curs-->>Seed: CurseducaContent[]
    and
        Seed->>Curs: listAllLessons()
        Curs->>API: GET /api/reports/lessons?offset=0
        loop hasMore
            API-->>Curs: page
        end
        Curs-->>Seed: CurseducaLesson[]
    end

    Seed->>Seed: agrupar por course.slug → section.title

    loop por curso
        Seed->>DB: BEGIN
        Seed->>DB: upsert Course
        loop por módulo
            Seed->>DB: upsert Module (id sintético)
            loop por aula
                Seed->>DB: upsert Lesson
                Seed->>DB: upsert Tags + LessonTag
            end
        end
        Seed->>DB: COMMIT
    end
    Seed-->>CLI: stats
```

## Princípios

| Princípio | Como é aplicado aqui |
| --------- | -------------------- |
| **Fail fast** | Env inválido aborta no boot via Zod. |
| **Idempotência** | Seed pode rodar N vezes — `upsert` por `curseduca_id`. |
| **Tipagem ponta a ponta** | DTOs tipados da Curseduca → mapeamento explícito → tipos do Prisma. |
| **Inversão de dependência** | Camadas internas (seed) dependem de abstrações (services Nest), não de `axios`/`PrismaClient` diretamente. |
| **Transação por agregado** | Cada curso é persistido numa transação isolada — falha num curso não corrompe os outros. |

## Não-objetivos (por enquanto)

- Não usamos Domain-Driven Design completo (sem _domain entities_ separadas dos modelos Prisma). Para o estágio atual, modelos Prisma são suficientes.
- Não introduzimos `EventEmitter`/filas — o seed é síncrono e sequencial por curso.
- Não há multi-tenant (o gateway aponta para um único tenant Curseduca via `api_key`).
