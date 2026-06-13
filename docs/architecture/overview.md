# Arquitetura — visão geral

## Camadas

A aplicação é organizada em camadas claras, cada uma com responsabilidade única e dependências apontando "para dentro" (regra de dependência do Clean Architecture, adaptado ao NestJS).

```mermaid
flowchart TB
    subgraph Entrypoints["Entrypoints"]
        SEED["src/seed/seed.ts<br/>(CLI - pnpm seed)"]
        HTTP["src/main.ts<br/>(HTTP - /api/v1)"]
    end

    subgraph App["AppModule"]
        CFG["ConfigModule<br/>+ Zod"]
        PRI["PrismaModule"]
        AUTH["AuthModule<br/>ApiKeyGuard global"]
        CURS["CurseducaModule"]
        SEEDMOD["SeedModule"]
        HEALTH["HealthModule"]
        COURSES["CoursesModule"]
        LESSONS["LessonsModule"]
    end

    subgraph External["Recursos externos"]
        DB[("Postgres / Neon")]
        API[("Curseduca API")]
    end

    SEED --> SEEDMOD
    HTTP --> HEALTH
    HTTP --> COURSES
    HTTP --> LESSONS
    HTTP --> AUTH
    COURSES --> PRI
    LESSONS --> PRI
    SEEDMOD --> CURS
    SEEDMOD --> PRI
    CURS --> API
    PRI --> DB
    AUTH --> CFG
    SEEDMOD --> CFG
    CURS --> CFG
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

### `AuthModule` (`src/auth/`) — Fase 1

- `ApiKeyGuard` registrado como `APP_GUARD` global.
- Lê chaves de `EnvService.apiKeys` (vindas de `DOBRO_API_KEYS` no `.env`).
- Decorator `@Public()` desliga o guard para rotas específicas (ex: `/health`).
- Detalhes em [ADR-0012](../decisions/0012-api-key-auth.md).

### Módulos de domínio (`src/modules/`) — Fase 1

- **`CoursesModule`** — lista, detalhes, árvore completa e módulos de cursos.
- **`LessonsModule`** — detalhe de uma aula com curso e módulo aninhados.
- **`HealthModule`** — healthcheck público.

Todos seguem o padrão Controller + Service + DTOs (com `@ApiProperty` para Swagger). Convenções em [ADR-0011](../decisions/0011-rest-api-conventions.md).

### Filtros e validação global (`src/common/`)

- `AllExceptionsFilter` — padroniza respostas de erro com `{ statusCode, error, message, path, timestamp }`.
- `PaginationQueryDto` — base para todos os endpoints paginados.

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
