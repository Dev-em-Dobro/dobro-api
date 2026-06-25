# Guia — Cron semanal via GitHub Actions

A sincronização semanal da Curseduca roda via **GitHub Actions schedule**. O workflow está em [`.github/workflows/weekly-seed.yml`](../../.github/workflows/weekly-seed.yml).

## Quando roda

| Gatilho | Quando |
| ------- | ------ |
| `schedule` | Todo **domingo às 03:00 (horário de Brasília)** = `0 6 * * 0` em UTC |
| `workflow_dispatch` | Manual, pela aba "Actions" no GitHub. Aceita input `dry_run` |

> ℹ️ **Cron do GitHub Actions usa sempre UTC.** Se mudarmos o fuso, atualize o `cron:` no arquivo do workflow.

## Configurar os secrets no GitHub

Antes do primeiro run, configure no repositório:

**Settings → Secrets and variables → Actions → New repository secret**

| Secret | Valor |
| ------ | ----- |
| `DOBRO_API_DATABASE_URL` | mesma URL do `.env` local (Postgres Neon) |
| `DOBRO_API_KEYS` | mesma lista de chaves do `.env` local (ex: `dev-key-123` ou `key-a,key-b`) |
| `CURSEDUCA_ACCESS_TOKEN` | JWT Bearer do usuário admin Curseduca |
| `CURSEDUCA_API_KEY` | API key estática do tenant |

Opcionalmente, em **Variables** (não-sensível):

| Variable | Valor |
| -------- | ----- |
| `CURSEDUCA_BASE_URL` | default `https://clas.curseduca.pro` |
| `CURSEDUCA_PAGE_SIZE` | default `100` |

> 🔐 **Nunca commitar essas credenciais no `.env` versionado.** Use só os secrets do GitHub.

## Disparar manualmente

```
Actions → Weekly Curseduca Sync → Run workflow
```

- Branch: a branch principal (`main` ou equivalente)
- `dry_run` (opcional): marque para rodar sem gravar no banco

## O que acontece em cada run

```mermaid
flowchart LR
    A[Cron tick 06:00 UTC dom] --> B[Checkout do repo]
    B --> C[Setup Node 22 + pnpm 11]
    C --> D[pnpm install --frozen-lockfile]
    D --> E[pnpm prisma:generate]
    E --> F[Validar secrets presentes]
    F --> G[pnpm seed]
    G -->|sucesso| H[Workflow OK]
    G -->|falha| I[Cria issue automaticamente]
```

## Observabilidade

- **Logs**: aba Actions → run específico (mantidos por 90 dias por default no GitHub).
- **Email**: GitHub manda email default para o committer quando um workflow falha.
- **Issue automática**: em caso de falha de execução agendada (schedule), o workflow abre uma issue rotulada `bug, sync` com link direto para o run e dicas de troubleshooting.

## Troubleshooting

| Sintoma | Provável causa | Ação |
| ------- | -------------- | ---- |
| `CURSEDUCA_ACCESS_TOKEN não configurada` | Secret faltando | Setar em Settings → Secrets |
| `Request failed with status code 401` | JWT expirado | Gerar novo token no painel Curseduca e atualizar o secret |
| `Transaction not found` | Timeout de transação Prisma | Não deve acontecer (já ajustado), mas se ocorrer aumentar `timeout` em `seed.service.ts` |
| Workflow não disparou no horário esperado | GitHub Actions atrasa schedules em períodos de alto uso (até 1h+ de atraso) | Esperar ou disparar manual via `workflow_dispatch` |
| `ETIMEDOUT` para o Neon | Banco em sleep + cold start lento | Não bloqueia — Prisma faz retry. Se persistir, verificar plano do Neon |

## Mudando a frequência

Para alterar quando o cron roda, edite a linha `cron:` em `.github/workflows/weekly-seed.yml`:

```yaml
schedule:
  - cron: '0 6 * * 0'   # domingo 03h BRT
```

Sintaxe do cron: `minuto hora dia-do-mês mês dia-da-semana`. Veja [crontab.guru](https://crontab.guru) para validar expressões.

Exemplos:

| Quando (BRT) | Expressão (UTC) |
| ------------ | --------------- |
| Diariamente 03:00 | `0 6 * * *` |
| Segunda 06:00 | `0 9 * * 1` |
| A cada 6 horas | `0 */6 * * *` |
| 1º dia do mês 04:00 | `0 7 1 * *` |

## Custos

GitHub Actions tem 2.000 min/mês grátis em repos privados (ilimitado em repos públicos). Cada run leva ~3-4 min. Uma execução semanal usa ~15 min/mês — bem dentro do limite gratuito.

## Referências

- [ADR-0010 — Cron via GitHub Actions](../decisions/0010-weekly-sync-github-actions.md)
- [Workflow YAML](../../.github/workflows/weekly-seed.yml)
- [GitHub Actions — scheduled events](https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#schedule)
