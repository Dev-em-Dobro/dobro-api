# Guia — Setup do ambiente

## Pré-requisitos

- **Node.js 22.12+**
- **pnpm 11+** (`npm i -g pnpm` ou via Corepack)
- Acesso ao **Postgres** alvo (recomendado: Neon, já configurado)
- **API key da Curseduca** com permissão para os endpoints `/api/reports/*`

## Passo a passo

### 1. Clonar o repositório

```bash
git clone <repo-url>
cd dobro-api
```

### 2. Configurar variáveis de ambiente

Copie o exemplo e preencha:

```bash
cp .env.example .env
```

Variáveis obrigatórias:

| Variável | Descrição |
| -------- | --------- |
| `DOBRO_API_DATABASE_URL` | URL Postgres (Neon ou outro) com `?sslmode=require` |
| `DOBRO_API_KEYS` | Lista de API keys aceitas pelo gateway (separadas por vírgula). Ver [ADR-0012](../decisions/0012-api-key-auth.md). |
| `CURSEDUCA_ACCESS_TOKEN` | JWT Bearer do usuário admin Curseduca. |
| `CURSEDUCA_API_KEY` | API key do tenant. |

> Os endpoints `/api/reports/*` exigem os **dois headers simultaneamente** — ver [ADR-0009](../decisions/0009-curseduca-bearer-auth.md).

Opcionais (com defaults):

| Variável | Default |
| -------- | ------- |
| `NODE_ENV` | `development` |
| `PORT` | `3000` |
| `CURSEDUCA_BASE_URL` | `https://clas.curseduca.pro` (Contents/Lessons API) |
| `CURSEDUCA_MEMBERS_BASE_URL` | `https://prof.curseduca.pro` (Members API — usada pelo `seed:members`) |
| `CURSEDUCA_PAGE_SIZE` | `100` |
| `DRY_RUN` | `false` |
| `HUBLA_WEBHOOK_TOKEN` / `TMB_WEBHOOK_TOKEN` | opcionais; sem elas, os webhooks respondem 503 ([guia](./webhooks.md)) |
| `BUILDERS_CLUB_API_URL` / `BUILDERS_CLUB_API_KEY` | opcionais; sem a chave, o acesso ao Builders Club vem só das compras registradas ([ADR-0021](../decisions/0021-builders-club-membership.md)) |

A validação é feita por Zod ([ADR-0005](../decisions/0005-env-validation-zod.md)) — se algo estiver faltando ou inválido, qualquer comando do projeto **aborta imediatamente** com mensagem clara.

### 3. Instalar dependências

```bash
pnpm install
```

> Se aparecer o aviso `ERR_PNPM_IGNORED_BUILDS`, verifique se o `pnpm-workspace.yaml` lista o pacote em `onlyBuiltDependencies`. Veja [ADR-0007](../decisions/0007-pnpm-package-manager.md).

### 4. Gerar o cliente Prisma

```bash
pnpm prisma:generate
```

### 5. Aplicar migrations (cria as tabelas)

```bash
pnpm prisma:migrate --name init
```

Em produção, use o caminho não-interativo:

```bash
pnpm prisma:migrate:deploy
```

### 6. Validar integração com a Curseduca (dry-run)

```bash
pnpm seed:dry-run
```

Esse comando:

- Chama `/api/reports/contents` e `/api/reports/lessons` paginando até o fim.
- Calcula quantos cursos/módulos/aulas/tags **seriam** criados.
- **Não escreve no banco**.

Se aparecer erro 401/403, verifique a `CURSEDUCA_API_KEY`. Se aparecer timeout, verifique conectividade ou aumente o `timeout` no `CurseducaService`.

### 7. Popular o banco

```bash
pnpm seed           # cursos / módulos / aulas
pnpm seed:products  # produtos e turmas que os liberam
pnpm seed:members   # alunos e acessos
```

Em produção, planeje quando rodar (não rode em tráfego alto — usa transações por curso).

> O `seed:members` consome a **Members API** em `prof.curseduca.pro` (subdomínio diferente, mesma autenticação). Detalhes em [ADR-0016](../decisions/0016-curseduca-access-import.md).

## Adicionando o pnpm ao PATH (macOS/zsh)

Se você instalou pnpm com `npm i -g pnpm --prefix ~/.local`:

```bash
echo 'export PATH=~/.local/bin:$PATH' >> ~/.zshrc
source ~/.zshrc
```

Alternativa: ativar via Corepack (requer sudo na primeira vez):

```bash
sudo corepack enable pnpm
```

## Troubleshooting

| Sintoma | Causa provável | Solução |
| ------- | -------------- | ------- |
| `Error: connect ECONNREFUSED` no Prisma | URL do banco errada ou sem `sslmode=require` | Verifique `DOBRO_API_DATABASE_URL` |
| `ZodError: ...required` no boot | env faltando ou com nome errado | Veja `.env.example` |
| `Request failed with status code 401` | API key inválida | Renove `CURSEDUCA_API_KEY` |
| `ERR_PNPM_IGNORED_BUILDS` | Pacote precisa de postinstall mas não está autorizado | Edite `pnpm-workspace.yaml` e garanta `allowBuilds: <pacote>: true` (não deixe como `"set this to true or false"`). Veja [ADR-0007](../decisions/0007-pnpm-package-manager.md). |
| Cliente Prisma "undefined" em runtime | Faltou `pnpm prisma:generate` após `pnpm install` | Rode `pnpm prisma:generate` |
