# Documentação — dobro-api

Esta pasta concentra toda a documentação de projeto, arquitetura e decisões técnicas da **dobro-api** — o gateway de conteúdos da plataforma Curseduca.

## Índice

### Visão geral

- [Overview do projeto](./overview.md) — propósito, escopo e roadmap

### Arquitetura

- [Visão arquitetural](./architecture/overview.md) — camadas, diagrama de componentes e fluxos
- [Modelo de dados](./architecture/data-model.md) — entidades, relacionamentos e mapeamento Curseduca → Dobro
- [Integração com a Curseduca](./architecture/curseduca-integration.md) — endpoints usados, autenticação e paginação

### Decisões (ADRs)

> ADR = _Architecture Decision Record_. Cada decisão técnica relevante é registrada de forma imutável (status: `Accepted`/`Superseded`).

- [ADR-0001 — Stack: NestJS + TypeScript](./decisions/0001-stack-nestjs-typescript.md)
- [ADR-0002 — Prisma como ORM sobre Postgres (Neon)](./decisions/0002-prisma-postgres-neon.md)
- [ADR-0003 — Endpoints da Curseduca para o seed](./decisions/0003-curseduca-endpoints.md)
- [ADR-0004 — ID sintético para Module (Section)](./decisions/0004-module-synthetic-id.md)
- [ADR-0005 — Validação de env com Zod](./decisions/0005-env-validation-zod.md)
- [ADR-0006 — Seed idempotente com upsert transacional](./decisions/0006-seed-idempotent-upsert.md)
- [ADR-0007 — pnpm como gerenciador de pacotes](./decisions/0007-pnpm-package-manager.md)
- [ADR-0008 — Layout em camadas (config/integrations/seed)](./decisions/0008-folder-structure.md)
- [ADR-0009 — Autenticação com Bearer JWT na Curseduca](./decisions/0009-curseduca-bearer-auth.md)
- [ADR-0010 — Sincronização semanal via GitHub Actions](./decisions/0010-weekly-sync-github-actions.md)
- [ADR-0011 — Convenções da API REST (Fase 1)](./decisions/0011-rest-api-conventions.md)
- [ADR-0012 — Autenticação por API key (`x-api-key`)](./decisions/0012-api-key-auth.md)
- [ADR-0013 — Módulo de Members (alunos) com base mínima LGPD](./decisions/0013-members-module.md)
- [ADR-0014 — Produtos e acessos](./decisions/0014-products-and-access.md)
- [ADR-0015 — Prisma 7 e NestJS 11](./decisions/0015-prisma-7-nestjs-11.md)
- [ADR-0016 — Importação de acessos da Curseduca](./decisions/0016-curseduca-access-import.md)
- [ADR-0017 — Webhooks de compra](./decisions/0017-purchase-webhooks.md)
- [ADR-0018 — Histórico de compras](./decisions/0018-purchase-history.md)
- [ADR-0019 — Vídeos copiados para o Panda](./decisions/0019-panda-videos.md)
- [ADR-0020 — Texto, materiais e rascunhos das aulas](./decisions/0020-lesson-content.md)
- [ADR-0021 — Quem é membro do Builders Club](./decisions/0021-builders-club-membership.md)
- [Guia dos webhooks](./guides/webhooks.md)

### Guias práticos

- [Setup do ambiente](./guides/setup.md)
- [Executando o seed](./guides/seed-runbook.md)
- [Trabalhando com Prisma](./guides/prisma-workflow.md)
- [Cron semanal via GitHub Actions](./guides/github-actions-cron.md)
- [Endpoints REST do gateway](./guides/api-endpoints.md)
- [Sincronização de legendas](./guides/subtitles-sync.md)

## Como manter esta documentação

1. **Toda decisão técnica relevante vira um ADR** em `decisions/`, usando o template em [`decisions/_template.md`](./decisions/_template.md). ADRs são imutáveis depois de aceitos — para reverter, crie um novo ADR com status `Supersedes ADR-XXXX`.
2. **Mudanças em modelo de dados** atualizam [`architecture/data-model.md`](./architecture/data-model.md) e geram migration do Prisma.
3. **Mudanças em endpoints da Curseduca** atualizam [`architecture/curseduca-integration.md`](./architecture/curseduca-integration.md).
4. **Novos guias operacionais** ficam em `guides/`.

## Convenções

- Todos os documentos em **Markdown** e em **português**.
- Diagramas em [Mermaid](https://mermaid.js.org/) inline (renderizam no GitHub e no preview do Cursor).
- Nomes de arquivos em `kebab-case`.
- ADRs numerados sequencialmente: `NNNN-titulo-curto.md`.
