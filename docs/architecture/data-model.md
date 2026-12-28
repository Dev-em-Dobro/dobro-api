# Modelo de dados

## Diagrama ER

```mermaid
erDiagram
    Course ||--o{ Module : possui
    Module ||--o{ Lesson : possui
    Lesson }o--o{ Tag : "via LessonTag"
    Product }o--o{ Course : "via ProductCourse"
    Product ||--o{ ProductExternalRef : "códigos externos"
    Product ||--o{ AccessGrant : libera
    Member ||--o{ AccessGrant : possui
    Member {
        int id PK
        int curseduca_id UK
        string uuid UK
        string email UK
        string name
        enum status "ACTIVE | INACTIVE"
        datetime created_at_curseduca
    }

    Product {
        int id PK
        string slug UK
        string name
        string sales_url
        bool is_listed
        int order
    }

    ProductExternalRef {
        int id PK
        enum source
        string external_id
        int product_id FK
        string plan
        string label
    }

    AccessGrant {
        int id PK
        int member_id FK
        int product_id FK
        enum source
        string external_id
        string plan
        enum status "ACTIVE | SUSPENDED | REVOKED"
        string status_reason
        datetime starts_at
        datetime expires_at
    }

    Course {
        int id PK
        int curseduca_id UK
        string uuid UK
        string title
        string slug UK
        string image_url
        string category_name
        string category_slug
        string type_name
        int permission
        int situation
        datetime created_at_curseduca
        datetime created_at
        datetime updated_at
    }

    Module {
        int id PK
        int curseduca_id UK "sintético determinístico"
        string title
        int order
        int course_id FK
    }

    Lesson {
        int id PK
        int curseduca_id UK
        string title
        string link
        int order
        int type_id
        string type_identifier
        string file_path
        bool is_quiz_enabled
        datetime quiz_block_date
        int module_id FK
        datetime created_at_curseduca
    }

    Tag {
        int id PK
        int curseduca_id UK
        string title
    }

    LessonTag {
        int lesson_id PK,FK
        int tag_id PK,FK
    }
```

## Entidades

### `Course` (`courses`)

Representa um **produto/curso** da Curseduca (entidade _Content_ no swagger).

| Campo | Tipo | Origem na Curseduca | Notas |
| ----- | ---- | ------------------- | ----- |
| `curseduca_id` | int (UK) | `Content.id` | chave para upsert |
| `uuid` | string (UK) | `Content.uuid` | |
| `title` | string | `Content.title` | |
| `slug` | string (UK) | `Content.slug` | usado para fazer a "ponte" com as lessons |
| `image_url` | string? | `Content.images[0].url` | pegamos só a primeira imagem |
| `category_name`/`category_slug` | string? | `Content.category.{name,slug}` | desnormalizado pra simplificar |
| `type_name` | string? | `Content.type.name` | |
| `permission` | int? | `Content.permission` | |
| `situation` | int? | `Content.situation` | |
| `created_at_curseduca` | datetime? | `Content.createdAt` | separado do `created_at` local |

> Categorias e tipos vêm **desnormalizados** dentro de `Course` por agora — não criamos tabelas separadas porque não há demanda de listar/filtrar por elas. Se precisar, vira nova migration + ADR.

### `Module` (`modules`)

Representa a **seção/módulo** dentro de um curso (entidade _Section_ no swagger).

| Campo | Tipo | Origem | Notas |
| ----- | ---- | ------ | ----- |
| `curseduca_id` | int (UK) | **sintético** | ver [ADR-0004](../decisions/0004-module-synthetic-id.md) |
| `title` | string | `Lesson.section.title` | |
| `order` | int | `Lesson.section.order` | |
| `course_id` | int (FK) | derivado via `Lesson.section.content.slug` | |

> **Por que ID sintético?** O endpoint `/api/reports/lessons` retorna `section.title` e `section.order` mas **não** retorna um ID de section. Sem ID, qualquer reexecução criaria duplicatas. Geramos um ID determinístico com base em `(course_id, section.title)` — detalhes no [ADR-0004](../decisions/0004-module-synthetic-id.md).

### `Lesson` (`lessons`)

Representa uma **aula** individual.

| Campo | Tipo | Origem | Notas |
| ----- | ---- | ------ | ----- |
| `curseduca_id` | int (UK) | `Lesson.id` | |
| `title` | string | `Lesson.title` | |
| `link` | string? | `Lesson.link` | |
| `order` | int | `Lesson.order` | |
| `type_id`/`type_identifier` | int?/string? | `Lesson.type.{id,identifier}` | desnormalizado |
| `file_path` | string? | `Lesson.filePath` | |
| `is_quiz_enabled` | bool | `Lesson.quizConfig.isEnableRanking` | |
| `quiz_block_date` | datetime? | `Lesson.quizConfig.dateBlockQuiz` | |
| `module_id` | int (FK) | derivado | |
| `created_at_curseduca` | datetime? | `Lesson.createdAt` | |
| `video_provider` | enum? | detectado no sync de legendas | `PANDA`, `CURSEDUCA`, `UNKNOWN` |
| `video_external_id` | string? | UUID do vídeo no provedor | |
| `content` | text? | `description` em `/contents/:id/modules` | HTML; limpe antes de exibir |
| `is_published` | bool | aula aparece em `/contents/:id/modules` | `false` = rascunho |

### `LessonMaterial` (`lesson_materials`)

Arquivo ou link que acompanha a aula ([ADR-0020](../decisions/0020-lesson-content.md)).

| Campo | Tipo | Origem | Notas |
| ----- | ---- | ------ | ----- |
| `lesson_id` | int (FK) | `Lesson.id` | |
| `title` | string | `lessonComplementary[].title` | |
| `url` | string | `lessonComplementary[].path` | |
| `order` | int | posição na lista | UK com `lesson_id` |

### `LessonSubtitle` (`lesson_subtitles`)

Legenda/transcrição persistida de uma aula de vídeo. Populada por `pnpm seed:subtitles`.

| Campo | Tipo | Origem | Notas |
| ----- | ---- | ------ | ----- |
| `lesson_id` | int (FK) | `Lesson.id` | |
| `language` | string | `captions[].language` ou `srclang` | UK com `lesson_id` |
| `format` | string | inferido do conteúdo | `vtt`, `srt` ou `text` |
| `content` | text | arquivo VTT/SRT baixado | |
| `label` | string? | título da legenda no provedor | |
| `source` | enum | provedor | `PANDA` ou `CURSEDUCA` |
| `synced_at` | datetime | momento do último sync | |

### `Tag` (`tags`) + `LessonTag` (`lesson_tags`)

Relação **n:n** entre `Lesson` e `Tag`.

| Campo | Tipo | Origem |
| ----- | ---- | ------ |
| `Tag.curseduca_id` | int (UK) | `Lesson.tags[].id` |
| `Tag.title` | string | `Lesson.tags[].title` |
| `LessonTag.(lesson_id, tag_id)` | PK composta | — |

### `Member` (`members`)

Representa um **aluno** ativo da plataforma. Modelagem **deliberadamente mínima**
por LGPD — ver [ADR-0013](../decisions/0013-members-module.md).

| Campo | Tipo | Origem na Curseduca | Notas |
| ----- | ---- | ------------------- | ----- |
| `email` | string (UK) | `Member.email` | normalizado em lowercase + trim; chave do upsert |
| `name` | string | `Member.name` | |
| `status` | enum | local | `ACTIVE` (padrão) ou `INACTIVE`, que bloqueia todos os acessos |
| `curseduca_id` | int? (UK) | `Member.id` | opcional pra resiliência se a API omitir |
| `uuid` | string? (UK) | `Member.uuid` | idem |
| `created_at_curseduca` | datetime? | `Member.createdAt` | quando o aluno foi criado na Curseduca |

> **Não persistimos**: documento (CPF), telefone, endereço, foto, slug público,
> bio, último acesso, tenants. Esses dados continuam
> exclusivamente na Curseduca e podem ser consultados sob demanda quando uma
> finalidade legítima for declarada — princípio da minimização (LGPD Art. 6º III).

> **Inativos também entram**, com `status = INACTIVE`. E conta ativa não significa
> acesso: quem decide são os `AccessGrant`.

### `Product` (`products`) e `ProductCourse` (`product_courses`)

O que o aluno compra e vê em "Treinamentos". Um produto libera um ou mais cursos. Decisão no [ADR-0014](../decisions/0014-products-and-access.md).

| Campo | Tipo | Notas |
| ----- | ---- | ----- |
| `slug` | string (UK) | ex.: `devquest`, `builders-club` |
| `sales_url` | string? | destino de quem não tem acesso |
| `platform_url` | string? | plataforma própria do produto, destino de quem tem acesso. Nulo: os cursos são abertos na nova plataforma |
| `is_listed` | bool | `true`: todos veem o card, com cadeado para quem não tem. `false`: só quem tem acesso vê |

`ProductCourse.order` é a posição do curso dentro do produto, e `section`, o título da seção onde ele aparece. O `seed:products` copia os dois da vitrine da Curseduca (`GET /showcases`): seção por seção, de cima para baixo. Curso fora da vitrine vai para o fim.

### `ProductExternalRef` (`product_external_refs`)

Traduz o código de cada plataforma (grupo, oferta, code) para um produto. UK em `(source, external_id, product_id)`.

| Campo | Tipo | Notas |
| ----- | ---- | ----- |
| `source` | enum | `CURSEDUCA`, `HUBLA`, `TMB`, `TICTO`, `HOTMART`, `PRINCIPIA`, `MANUAL`, `BUILDERS_CLUB` (resposta da plataforma dele, [ADR-0021](../decisions/0021-builders-club-membership.md)) |
| `external_id` | string | id na plataforma de origem |
| `plan` | string? | nível dentro do produto, ex.: `pro`, `elite` |
| `access_days` | int? | prazo em dias, para plataformas que não informam o fim do acesso (TMB) |

### `AccessGrant` (`access_grants`)

Um acesso concedido: **uma linha por compra ou grupo**. UK em `(member_id, product_id, source, external_id)`.

| Campo | Tipo | Notas |
| ----- | ---- | ----- |
| `external_id` | string | assinatura, pedido ou grupo na origem |
| `status` | enum | `ACTIVE`, `SUSPENDED` (reversível), `REVOKED` (encerrado) |
| `status_reason` / `status_changed_at` | string? / datetime | auditoria |
| `starts_at` / `expires_at` | datetime / datetime? | `expires_at` nulo = sem expiração |
| `source_version` | int? | contador da Hubla, para descartar avisos fora de ordem |
| `installment_version` | int? | o mesmo, para os avisos de parcelamento da Hubla |

A regra que decide se o aluno acessa um produto está em [`access.rules.ts`](../../src/common/access/access.rules.ts).

### `WebhookEvent` (`webhook_events`)

Um registro por aviso recebido, sem dados pessoais: `source`, `type`, `external_id` (compra), `outcome` (`APPLIED`, `IGNORED`, `FAILED`) e `detail`. Ver [guia dos webhooks](../guides/webhooks.md).

## Mapeamento Curseduca → Dobro

| Curseduca | Dobro |
| --------- | ----- |
| `Content` | `Course` |
| `Section` (dentro de `Lesson.section`) | `Module` |
| `Lesson` | `Lesson` |
| `LessonTag` | `Tag` + `LessonTag` |
| `Member` | `Member` |
| `Group` | `ProductExternalRef` |
| vínculo aluno ↔ `Group` | `AccessGrant` |

## Convenções

- **Nomes de tabela** em `snake_case` no banco, **nomes de modelo** em `PascalCase` no Prisma (`@@map` faz a ponte).
- **`curseduca_id`** é **sempre** `@unique` — é a chave usada para idempotência.
- **`id`** local é `autoincrement()` para que FKs sejam compactas e o `curseduca_id` possa ser nulo no futuro (caso surjam entidades só nossas).
- **Cascade delete**: deletar um `Course` deleta seus `Module`s e `Lesson`s. Deletar um `Lesson` deleta os `LessonTag` correspondentes.
- **`created_at_curseduca` vs `created_at`**: o primeiro guarda o timestamp original lá da Curseduca; o segundo, quando registramos a entidade aqui.

## Evolução prevista

Quando precisarmos:

- Filtrar/listar por categoria → criar tabela `Category` e migrar `category_name`/`category_slug`.
- Multi-tenant (mais de uma conta Curseduca) → adicionar `tenant_id` em todas as tabelas + índice composto.
- Versionamento de conteúdo → snapshot via `content_versions`.
- **Soft-delete de alunos removidos** → adicionar `deleted_at` em `members` e marcar quem sair da Curseduca entre rodadas.

Toda mudança nesse modelo gera **migration Prisma** + **atualização deste documento**.
