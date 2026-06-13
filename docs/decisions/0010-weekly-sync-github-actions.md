# ADR-0010 — Sincronização semanal via GitHub Actions schedule

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

A dobro-api precisa **resincronizar os conteúdos da Curseduca semanalmente** para manter o banco atualizado. Restrições e requisitos:

1. **Hospedagem do gateway será serverless** (Vercel/Lambda) — processo morre entre requests, então `@nestjs/schedule` (cron in-process) **não funciona**.
2. **Seed leva ~2 min 24 s** (medido em 1.853 aulas) — passa do timeout de função serverless padrão (Vercel Hobby 60s / Pro 300s).
3. **Frequência baixa** (semanal) — não precisa de infra complexa (queue/worker).
4. **Custo** — preferir solução gratuita.
5. **Independência** da hospedagem do gateway HTTP — o sync deve continuar funcionando mesmo que troquemos de Vercel para outro provedor.

## Decisão

Usamos **GitHub Actions com `schedule:` cron** rodando `pnpm seed` direto no runner. Não há cron in-process, não há endpoint HTTP para sync.

- **Quando**: todo domingo às 03:00 (horário de Brasília) = `0 6 * * 0` em UTC.
- **Runner**: `ubuntu-latest` (gratuito).
- **Timeout do job**: 30 min (margem confortável sobre os ~3 min reais).
- **Concorrência**: `concurrency: weekly-seed` + `cancel-in-progress: false` — se um run anterior ainda estiver vivo, o novo entra na fila.
- **Trigger manual**: `workflow_dispatch` para forçar execução pela UI (com input opcional `dry_run`).
- **Falhas em runs agendados** abrem uma issue automaticamente no repo, com link direto para o run e dicas de troubleshooting.

Arquivo: [`.github/workflows/weekly-seed.yml`](../../.github/workflows/weekly-seed.yml).

## Alternativas consideradas

- **`@nestjs/schedule` (cron in-process)**
  - Pró: zero infra extra.
  - Contra: **não funciona em serverless** (processo morre entre requests). Esse foi o veto principal.
- **Endpoint HTTP `POST /admin/sync` + Vercel Cron**
  - Pró: integrado com a hospedagem.
  - Contra: timeout de 60s (Hobby) / 300s (Pro) — não cabe os ~3 min do seed. Exigiria queue + worker para fazer assíncrono, complexidade desproporcional.
- **Render Cron Jobs / Railway Cron**
  - Pró: serviço dedicado, simples.
  - Contra: pago, e amarra o sync à hospedagem do gateway.
- **AWS EventBridge → Lambda**
  - Lambda tem 15 min de limite, caberia. Mas exige conta AWS + infra adicional.
- **VM com cron do SO**
  - Pró: simples.
  - Contra: precisa manter VM ligada só para isso.

## Consequências

### Positivas

- **Zero custo** dentro de 2.000 min/mês grátis (cada run usa ~3-4 min → ~15 min/mês).
- **Independente da hospedagem** do gateway — pode mudar Vercel → Render sem mexer no sync.
- **Logs centralizados** no GitHub (90 dias de retenção default).
- **Alertas automáticos**: e-mail default do GitHub + issue auto-criada em falha agendada.
- **Trigger manual** sempre disponível pela UI (`workflow_dispatch`), com modo dry-run.

### Negativas / trade-offs

- **GitHub Actions atrasa schedules em horas de pico** — runs agendados podem rodar com até 1h+ de atraso. Aceitável para sync semanal, ruim para algo near-real-time.
- **Secrets duplicados**: o repo precisa ter `DOBRO_API_DATABASE_URL`, `CURSEDUCA_ACCESS_TOKEN`, `CURSEDUCA_API_KEY` configurados via Settings → Secrets. Manter sincronizado com o `.env` local (manualmente).
- **Pega o JWT que estiver no secret no momento** — se o token expirar, falha até que alguém atualize o secret. Sem mecanismo de refresh automático.
- **Sem deduplicação cross-runner** real — `concurrency` do GHA evita runs paralelos da mesma branch, mas não impede que alguém rode `pnpm seed` localmente ao mesmo tempo. Como o seed é idempotente ([ADR-0006](./0006-seed-idempotent-upsert.md)), o pior cenário é só desperdício de rede.

### Neutras / a observar

- Se em algum momento precisarmos de sync mais frequente (diário ou horário), reavaliar — pode valer enfileirar (BullMQ/SQS) e ter worker dedicado.
- Se o seed crescer muito (10k+ aulas e levar >10 min), considerar dividir em chunks ou usar GitHub-hosted larger runner.

## Operação

### Setup inicial

Secrets a configurar em `Settings → Secrets and variables → Actions`:

- `DOBRO_API_DATABASE_URL` (secret)
- `CURSEDUCA_ACCESS_TOKEN` (secret)
- `CURSEDUCA_API_KEY` (secret)
- `CURSEDUCA_BASE_URL` (variable, opcional — default no workflow)
- `CURSEDUCA_PAGE_SIZE` (variable, opcional — default `100`)

### Renovação do JWT

Toda vez que o `CURSEDUCA_ACCESS_TOKEN` expirar:

1. Logar no painel Curseduca como admin
2. Capturar o novo JWT (DevTools → Application → Storage)
3. Atualizar o secret `CURSEDUCA_ACCESS_TOKEN` no GitHub

A Fase 3 (sync automatizada robusta) deve incluir mecanismo de detecção do `exp` do JWT e abertura de issue antes do token expirar.

## Referências

- [Workflow YAML](../../.github/workflows/weekly-seed.yml)
- [`docs/guides/github-actions-cron.md`](../guides/github-actions-cron.md) — guia operacional
- [ADR-0006 — Seed idempotente](./0006-seed-idempotent-upsert.md)
- [ADR-0009 — Auth Bearer + api_key](./0009-curseduca-bearer-auth.md)
- [GitHub Actions — events.schedule](https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#schedule)
