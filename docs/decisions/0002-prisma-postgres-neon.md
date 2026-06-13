# ADR-0002 — Prisma como ORM sobre Postgres (Neon)

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

Precisamos persistir os conteúdos da Curseduca (cursos/módulos/aulas/tags) com:

- Tipagem forte ponta a ponta (query → tipo TS automático).
- Migrations versionadas no repositório.
- Suporte a Postgres serverless (banco já está no **Neon** — `sa-east-1`).
- DX boa: schema único declarativo, sem decorator-spam.

## Decisão

Adotamos **Prisma 5** como ORM, com **Postgres no Neon** como banco.

- Schema em `prisma/schema.prisma`.
- Conexão lida da env `DOBRO_API_DATABASE_URL` (já fornecida).
- Cliente exposto via `PrismaService` (estende `PrismaClient`) com lifecycle do Nest.
- Migrations: `pnpm prisma:migrate` (dev) e `pnpm prisma:migrate:deploy` (produção).

## Alternativas consideradas

- **Drizzle ORM**
  - Pró: mais leve, gera SQL transparente, `select` tipado fica próximo do SQL.
  - Contra: ecossistema menor, migrations menos polidas que do Prisma. Prefiro neste momento a estabilidade do Prisma.
- **TypeORM**
  - Contra: decorators em entidades + DX inferior a Prisma. Não traz vantagem.
- **Kysely + migrate-cli**
  - Pró: SQL puro tipado.
  - Contra: mais código para casos simples; sem _query builder_ de relações fluído.
- **`pg` direto + queries cruas**
  - Contra: a longo prazo, sem migrations e sem tipagem automática, vira manutenção pesada.

## Consequências

### Positivas

- `prisma migrate` versiona schema no Git.
- `@prisma/client` gera tipos a partir do schema — zero duplicação de DTOs no domínio interno.
- Pooler do Neon (`-pooler` na URL) já permite conexões serverless sem necessidade de proxy adicional.

### Negativas / trade-offs

- Prisma gera um **engine binário** — postinstall obrigatório (`prisma generate`).
- Cliente Prisma pode ser pesado em cold start serverless. Para Fase 4 considerar `prisma-data-proxy` ou trocar para Drizzle em endpoints críticos.
- `findUniqueOrThrow` dentro do loop de tags do seed é uma chamada extra que dá pra otimizar depois se virar gargalo.

### Neutras / a observar

- Quando rodarmos em produção, migrar via `prisma migrate deploy` num passo separado do start, não rodar migration em runtime.

## Referências

- [Prisma docs](https://www.prisma.io/docs)
- [Neon Postgres](https://neon.tech/)
- [`PrismaService` do projeto](../../src/prisma/prisma.service.ts)
