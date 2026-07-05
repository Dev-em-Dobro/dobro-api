# Modelo de dados

## Diagrama ER

```mermaid
erDiagram
    Course ||--o{ Module : possui
    Module ||--o{ Lesson : possui
    Lesson }o--o{ Tag : "via LessonTag"
    Member {
        int id PK
        int curseduca_id UK
        string uuid UK
        string email UK
        string name
        datetime created_at_curseduca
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
| `curseduca_id` | int? (UK) | `Member.id` | opcional pra resiliência se a API omitir |
| `uuid` | string? (UK) | `Member.uuid` | idem |
| `created_at_curseduca` | datetime? | `Member.createdAt` | quando o aluno foi criado na Curseduca |

> **Não persistimos**: documento (CPF), telefone, endereço, foto, slug público,
> bio, situation, último acesso, grupos, tenants. Esses dados continuam
> exclusivamente na Curseduca e podem ser consultados sob demanda quando uma
> finalidade legítima for declarada — princípio da minimização (LGPD Art. 6º III).

> **Filtro de ATIVO**: o seed só replica membros com `situation === 'ACTIVE'` no
> momento da execução. INATIVOS/BLOQUEADOS não entram. Quem expira "some
> naturalmente" do banco na próxima execução (não fazemos soft-delete por enquanto).

## Mapeamento Curseduca → Dobro

| Curseduca | Dobro |
| --------- | ----- |
| `Content` | `Course` |
| `Section` (dentro de `Lesson.section`) | `Module` |
| `Lesson` | `Lesson` |
| `LessonTag` | `Tag` + `LessonTag` |
| `Member` (filtrado por `situation=ACTIVE`) | `Member` |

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
- **Dashboards de matrícula / expiração** → tabela `MemberGroup` (n:n entre `Member` e turmas) com `enteredAt`/`expiresAt` — hoje não modelamos porque a única finalidade era "saber quem é aluno ativo".
- **Soft-delete de alunos removidos** → adicionar `deleted_at` em `members` e marcar quem sair da Curseduca entre rodadas.

Toda mudança nesse modelo gera **migration Prisma** + **atualização deste documento**.
