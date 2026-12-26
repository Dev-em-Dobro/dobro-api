# dobro-api

Gateway HTTP de conteúdos e alunos da plataforma **Curseduca**. Mantém uma cópia local mínima de **Cursos → Módulos → Aulas** e dos **alunos ativos** (members), expondo endpoints REST autenticados para consumo dos apps internos.

> 📚 **Toda a documentação de projeto, arquitetura e decisões técnicas está em [`docs/`](./docs/README.md).**

## Stack

- Node.js 22.12+ / TypeScript 5
- NestJS 11
- Prisma 7 (Postgres / Neon)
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
pnpm seed:members:dry-run

# 5. Popular o banco
pnpm seed          # cursos / módulos / aulas
pnpm seed:products # produtos e turmas que os liberam
pnpm seed:members  # alunos e acessos
pnpm seed:subtitles  # legendas das aulas de vídeo (Curseduca + Panda)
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
- [Sincronização de legendas](./docs/guides/subtitles-sync.md)
- [Cron semanal via GitHub Actions](./docs/guides/github-actions-cron.md)

## Estrutura

```
dobro-api/
├── docs/                      # documentação (overview, arquitetura, ADRs, guias)
├── prisma/
│   └── schema.prisma          # schema do banco
├── src/
│   ├── auth/                  # ApiKeyGuard + @Public()
│   ├── config/                # env + Zod
│   ├── prisma/                # PrismaService
│   ├── common/                # filtros, paginação e regra de acesso a produtos
│   ├── integrations/
│   │   ├── curseduca/         # Contents, Members e Cplayer API
│   │   └── panda/             # API Panda Video (legendas)
│   ├── modules/
│   │   ├── courses/           # GET /api/v1/courses[/...]
│   │   ├── lessons/           # GET /api/v1/lessons/:id[/subtitles]
│   │   ├── members/           # GET /api/v1/members[/...]
│   │   └── health/            # GET /api/v1/health
│   ├── seed/                  # pnpm seed / seed:members / seed:subtitles
│   ├── app.module.ts
│   └── main.ts
└── package.json
```

## Scripts úteis

| Script | Descrição |
| ------ | --------- |
| `pnpm start:dev` | Sobe o servidor HTTP em watch mode |
| `pnpm seed` | Importa cursos/módulos/aulas da Curseduca |
| `pnpm seed:dry-run` | Mesma coisa, sem gravar no banco |
| `pnpm seed:products` | Cria os produtos do catálogo e liga cursos e turmas |
| `pnpm seed:members` | Importa alunos e acessos |
| `pnpm audit:access` | Compara os acessos com a Curseduca (gera CSV em `reports/`) |
| `pnpm import:history <pasta>` | Lê as compras antigas da Hubla e da TMB. Só grava com `--apply` |
| `pnpm seed:members:dry-run` | Roda o seed de alunos sem gravar — útil para validar credenciais |
| `pnpm seed:subtitles` | Importa legendas das aulas de vídeo (Curseduca + Panda) |
| `pnpm seed:subtitles:dry-run` | Simula o sync de legendas sem gravar no banco |
| `pnpm prisma:migrate` | Cria/aplica migration em dev |
| `pnpm prisma:studio` | Abre UI do Prisma para inspecionar o banco |
| `pnpm test` | Testes (não precisam de banco) |
| `pnpm lint` | Lint do código (`pnpm lint:fix` corrige) |
| `pnpm format` | Prettier |

## Contribuindo

1. Mudanças significativas em arquitetura geram **um novo ADR** em [`docs/decisions/`](./docs/decisions/) — use o [template](./docs/decisions/_template.md).
2. Mudanças no schema atualizam [`docs/architecture/data-model.md`](./docs/architecture/data-model.md) **e** geram migration Prisma.
3. Novos endpoints da Curseduca consumidos atualizam [`docs/architecture/curseduca-integration.md`](./docs/architecture/curseduca-integration.md).
