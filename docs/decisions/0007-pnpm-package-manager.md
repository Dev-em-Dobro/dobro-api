# ADR-0007 — pnpm como gerenciador de pacotes

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

Precisamos escolher um package manager para o projeto. Critérios:

- Lockfile determinístico.
- Bom desempenho em CI.
- Suporte a workspaces (caso o gateway vire monorepo no futuro).
- Padrão atual de mercado em projetos Node modernos.

## Decisão

Usamos **pnpm 11+**.

- Lockfile: `pnpm-lock.yaml`.
- Configurações pnpm-específicas em `pnpm-workspace.yaml` (ex: `onlyBuiltDependencies`).
- Configuração geral em `.npmrc` (`verify-deps-before-run=false` para não bloquear comandos).

### Build scripts permitidos

A partir do pnpm 10, os build scripts (`postinstall`, etc.) são bloqueados por padrão. Permitimos explicitamente em `pnpm-workspace.yaml` com **duas** chaves:

```yaml
# pnpm-workspace.yaml
onlyBuiltDependencies:
  - '@nestjs/core'
  - '@prisma/client'
  - '@prisma/engines'
  - prisma

allowBuilds:
  '@nestjs/core': true
  '@prisma/client': true
  '@prisma/engines': true
  prisma: true
```

São os pacotes que precisam baixar binários nativos ou rodar `prisma generate`.

> ⚠️ **Pegadinha do pnpm 11**: quando você roda `pnpm approve-builds` interativamente, ele escreve um bloco `allowBuilds` com **valores placeholder** (`set this to true or false`). Se você não trocar por `true`, o pnpm continua falhando com `ERR_PNPM_IGNORED_BUILDS`. É preciso editar manualmente para `true`.

## Alternativas consideradas

- **npm**: lockfile mais lento, sem deduplicação tão agressiva quanto o pnpm. Funcionaria, mas perdemos performance.
- **yarn (classic)**: legado, evitar em projetos novos.
- **yarn berry (v4)**: PnP cria atritos com várias ferramentas (Prisma, etc.). Não vale a pena.
- **bun**: muito promissor, mas ainda imaturo em alguns ecossistemas Node (Prisma teve issues recentes). Reavaliar em 1 ano.

## Consequências

### Positivas

- Install rápido e com cache global.
- `pnpm-workspace.yaml` deixa pronto para crescer em monorepo.
- Forte tipagem do registry — symlink store impede que pacotes acessem deps que não declararam.

### Negativas / trade-offs

- pnpm precisa estar no PATH. Em ambientes managed (Vercel/Render) já vem pré-instalado, mas em CI custom é preciso `corepack enable` ou install explícito.
- Mensagem `ERR_PNPM_IGNORED_BUILDS` aparece quando pacotes novos pedem build scripts — precisamos atualizar `pnpm-workspace.yaml`.

### Neutras / a observar

- Se em algum momento for necessário usar `npx`, ele continua funcionando — só usaremos `pnpm dlx` por consistência.

## Referências

- [pnpm — onlyBuiltDependencies](https://pnpm.io/settings#onlybuiltdependencies)
- [pnpm vs npm vs yarn benchmarks](https://pnpm.io/benchmarks)
