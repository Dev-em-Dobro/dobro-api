# ADR-0015 — Prisma 7 e NestJS 11

- **Status**: Accepted
- **Data**: 2026-12-25
- **Autores**: Pablo

## Contexto

O `pnpm audit --prod` apontava 54 vulnerabilidades (1 crítica, 25 altas), a maioria vinda do NestJS 10 e do axios. O Prisma estava duas versões principais atrás. Atualiza as versões definidas nos [ADR-0001](./0001-stack-nestjs-typescript.md) e [ADR-0002](./0002-prisma-postgres-neon.md); o restante deles continua valendo.

## Decisão

Adotamos **NestJS 11**, **Prisma 7**, **Zod 4** e **Node 22.12+**.

- O cliente Prisma é gerado em `src/generated/prisma` (fora do Git) e importado de lá, não mais de `@prisma/client`.
- A conexão usa o driver `pg` via `@prisma/adapter-pg`. Não há mais engine binário.
- A URL do banco para a CLI fica em `prisma.config.ts`.
- Dependências indiretas vulneráveis são corrigidas em `overrides`, no `pnpm-workspace.yaml`.

## Alternativas consideradas

- **Prisma 8** — lançado em 22/12/2026. Exige reescrever todas as queries, e a documentação pede para passar antes pelas versões intermediárias. Existe um guia para migrar do 7 rota a rota, então a decisão pode ser revista depois.
- **NestJS 12** — não era necessário para corrigir as vulnerabilidades.

## Consequências

### Positivas

- Nenhuma vulnerabilidade conhecida no `pnpm audit` na data desta decisão.

### Negativas / trade-offs

- `prisma migrate dev` **não** gera mais o cliente sozinho: rode `pnpm prisma:generate` em seguida.
- O driver `pg` valida o certificado SSL do banco. O Prisma 5 ignorava certificados inválidos.

## Referências

- [Upgrade para o Prisma 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)
- [Upgrade para o Prisma 8](https://www.prisma.io/docs/guides/upgrade-prisma-orm)
