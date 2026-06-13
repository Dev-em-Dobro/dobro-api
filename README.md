# dobro-api

Gateway HTTP de conteúdos da plataforma **Curseduca**. Esta primeira fase popula o banco local com **Cursos → Módulos → Aulas** importados via API da Curseduca.

> 📚 **Toda a documentação de projeto, arquitetura e decisões técnicas está em [`docs/`](./docs/README.md).**

## Stack

- Node.js 20+ / TypeScript 5
- NestJS 10
- Prisma 5 (Postgres / Neon)
- Axios + Zod
- pnpm 11+

## Início rápido

```bash
# 1. Variáveis de ambiente
cp .env.example .env
# preencha DOBRO_API_DATABASE_URL e CURSEDUCA_API_KEY

# 2. Dependências e cliente Prisma
pnpm install
pnpm prisma:generate

# 3. Migrations
pnpm prisma:migrate --name init

# 4. Validar integração sem gravar
pnpm seed:dry-run

# 5. Popular o banco
pnpm seed
```

> Detalhes completos em [docs/guides/setup.md](./docs/guides/setup.md).

## Documentação

- [Overview do projeto](./docs/overview.md)
- [Arquitetura](./docs/architecture/overview.md)
- [Modelo de dados](./docs/architecture/data-model.md)
- [Integração Curseduca](./docs/architecture/curseduca-integration.md)
- [Decisões (ADRs)](./docs/README.md#decisões-adrs)
- [Guias práticos](./docs/README.md#guias-práticos)
- [Endpoints REST do gateway](./docs/guides/api-endpoints.md)
- [Cron semanal via GitHub Actions](./docs/guides/github-actions-cron.md)

## Estrutura

```
dobro-api/
├── docs/                      # documentação (overview, arquitetura, ADRs, guias)
├── prisma/
│   └── schema.prisma          # schema do banco
├── src/
│   ├── config/                # env + Zod
│   ├── prisma/                # PrismaService
│   ├── integrations/
│   │   └── curseduca/         # cliente HTTP tipado
│   ├── seed/                  # comando pnpm seed
│   ├── app.module.ts
│   └── main.ts
└── package.json
```

## Scripts úteis

| Script | Descrição |
| ------ | --------- |
| `pnpm start:dev` | Sobe o servidor HTTP em watch mode (Fase 1+) |
| `pnpm seed` | Importa cursos/módulos/aulas da Curseduca |
| `pnpm seed:dry-run` | Mesma coisa, sem gravar no banco |
| `pnpm prisma:migrate` | Cria/aplica migration em dev |
| `pnpm prisma:studio` | Abre UI do Prisma para inspecionar o banco |
| `pnpm lint` | Lint do código |
| `pnpm format` | Prettier |

## Contribuindo

1. Mudanças significativas em arquitetura geram **um novo ADR** em [`docs/decisions/`](./docs/decisions/) — use o [template](./docs/decisions/_template.md).
2. Mudanças no schema atualizam [`docs/architecture/data-model.md`](./docs/architecture/data-model.md) **e** geram migration Prisma.
3. Novos endpoints da Curseduca consumidos atualizam [`docs/architecture/curseduca-integration.md`](./docs/architecture/curseduca-integration.md).
