# Overview — dobro-api

## Propósito

A **dobro-api** é um gateway HTTP que expõe endpoints próprios construídos sobre dados da plataforma **Curseduca** (`https://clas.curseduca.pro`). Em vez de o front-end (ou outros consumidores) chamar a API da Curseduca diretamente, eles passam pela dobro-api, que:

1. Mantém uma cópia local sincronizada dos conteúdos relevantes (cursos, módulos, aulas).
2. Aplica regras de negócio, agregações e filtros que a API original não oferece.
3. Desacopla o domínio do produto do _vendor lock-in_ com a Curseduca.

## Escopo da fase atual (Fase 0 — Seed inicial)

Antes de construir os endpoints do gateway, é necessário **popular o banco de dados local** com a base atual de conteúdos da Curseduca.

Esta fase entrega:

- Schema do banco modelando `Course → Module → Lesson` (+ tags).
- Cliente HTTP tipado para a Curseduca, com paginação automática.
- Comando `pnpm seed` que importa todos os cursos, módulos e aulas de forma **idempotente**.
- Comando `pnpm seed:dry-run` para validar a integração sem gravar no banco.

A fase atual **não** cobre:

- ~~Endpoints HTTP do gateway (Fase 1).~~ ✅ **Entregue**
- Autenticação/autorização granular dos consumidores (Fase 2) — auth básica por API key já está em pé via [ADR-0012](./decisions/0012-api-key-auth.md).
- Sincronização incremental (diff + webhooks) (Fase 3).
- Cache, observabilidade e rate limit (Fase 4).

> Marcos extra entregues como extensões:
> - **Sync periódico semanal** via GitHub Actions — [ADR-0010](./decisions/0010-weekly-sync-github-actions.md).
> - **Endpoints REST iniciais** com Swagger e API key — [ADR-0011](./decisions/0011-rest-api-conventions.md) + [ADR-0012](./decisions/0012-api-key-auth.md).
> - **Módulo de alunos (Members)** — modelo LGPD-minimal + seed dedicado + REST — [ADR-0013](./decisions/0013-members-module.md).

## Roadmap macro

```mermaid
gantt
    title Roadmap dobro-api
    dateFormat YYYY-MM-DD
    section Fase 0
    Setup + Schema + Seed       :done, f0, 2026-06-13, 1d
    section Fase 1
    Endpoints do gateway        :f1, after f0, 7d
    section Fase 2
    Auth (API key + JWT)        :f2, after f1, 5d
    section Fase 3
    Sync incremental + cron     :f3, after f2, 7d
    section Fase 4
    Cache, observabilidade, RL  :f4, after f3, 7d
```

## Stakeholders

| Papel | Responsabilidade |
| ----- | ---------------- |
| Owner técnico | Pablo |
| Consumidores | Apps internos e front-ends que hoje batem direto na Curseduca |
| Provedor externo | [Curseduca](https://clas.curseduca.pro/docs) (vendor de LMS) |

## Decisões-chave (resumo)

Cada item abaixo está detalhado em um ADR — veja [`decisions/`](./decisions/).

| # | Decisão | ADR |
| - | ------- | --- |
| 1 | NestJS + TypeScript como stack | [0001](./decisions/0001-stack-nestjs-typescript.md) |
| 2 | Prisma + Postgres (Neon) | [0002](./decisions/0002-prisma-postgres-neon.md) |
| 3 | `/api/reports/contents` + `/api/reports/lessons` como fontes do seed | [0003](./decisions/0003-curseduca-endpoints.md) |
| 4 | ID sintético determinístico para `Module` | [0004](./decisions/0004-module-synthetic-id.md) |
| 5 | Validação de env com Zod | [0005](./decisions/0005-env-validation-zod.md) |
| 6 | Seed idempotente com `upsert` em transação | [0006](./decisions/0006-seed-idempotent-upsert.md) |
| 7 | pnpm como gerenciador de pacotes | [0007](./decisions/0007-pnpm-package-manager.md) |
| 8 | Layout em camadas: `config` / `prisma` / `integrations` / `seed` | [0008](./decisions/0008-folder-structure.md) |
| 9 | Bearer JWT como auth primária da Curseduca | [0009](./decisions/0009-curseduca-bearer-auth.md) |
| 10 | Sync semanal via GitHub Actions schedule | [0010](./decisions/0010-weekly-sync-github-actions.md) |
| 11 | Convenções da API REST (`/api/v1`, paginação, erros) | [0011](./decisions/0011-rest-api-conventions.md) |
| 12 | Auth por API key (`x-api-key`) | [0012](./decisions/0012-api-key-auth.md) |
| 13 | Módulo de Members com base mínima LGPD | [0013](./decisions/0013-members-module.md) |
| 14 | Produtos e acessos, um acesso por compra | [0014](./decisions/0014-products-and-access.md) |
| 15 | Prisma 7 e NestJS 11 | [0015](./decisions/0015-prisma-7-nestjs-11.md) |
| 16 | Importação temporária dos acessos da Curseduca | [0016](./decisions/0016-curseduca-access-import.md) |
| 17 | Webhooks de compra da Hubla e da TMB | [0017](./decisions/0017-purchase-webhooks.md) |
| 18 | Histórico de compras da Hubla e da TMB | [0018](./decisions/0018-purchase-history.md) |
| 19 | Vídeos da Curseduca copiados para o Panda | [0019](./decisions/0019-panda-videos.md) |
| 20 | Texto, materiais e rascunhos das aulas | [0020](./decisions/0020-lesson-content.md) |
| 21 | Quem é membro do Builders Club | [0021](./decisions/0021-builders-club-membership.md) |
