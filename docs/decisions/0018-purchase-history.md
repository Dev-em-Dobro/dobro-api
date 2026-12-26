# ADR-0018 — Histórico de compras da Hubla e da TMB

- **Status**: Accepted
- **Data**: 2026-12-25
- **Autores**: Pablo

## Contexto

Os webhooks só conhecem as compras feitas depois de ligados. Das anteriores, temos o acesso importado da Curseduca, sem ligação com a compra. Sem o histórico, um atraso ou reembolso de uma compra antiga não encontraria o que suspender ou encerrar.

A Hubla exporta faturas, com o id da assinatura e o da oferta, mas sem o prazo. A TMB exporta pedidos, com o nome da oferta, mas sem o código dela.

## Decisão

1. **O histórico só acrescenta.** Ninguém perde acesso nem tem o prazo reduzido: havendo mais de um acesso, vale o que vence por último.
2. **Quem já está em atraso não é suspenso.** A compra é gravada como suspensa só para guardar o prazo, sem mexer no acesso da Curseduca. O relatório lista os casos.
3. **O arquivo não vence o webhook nem a Curseduca.** Uma compra que já chegou por webhook não é alterada, e um aluno inativo na Curseduca continua inativo.
4. **O código da compra é o mesmo do webhook** (assinatura na Hubla, pedido na TMB). Assim, o próximo aviso atualiza o registro em vez de criar outro.
5. **O prazo é contado da data do pagamento.** Na Hubla, usamos o "Tempo de acesso ao produto" de cada oferta, copiado do painel (`hubla-offers.ts`). Na TMB, o `accessDays` do catálogo.
6. **Sem `--apply`, o comando só gera o relatório.**

## Alternativas consideradas

- **Suspender quem está em atraso** — mudaria de uma vez o acesso de dezenas de alunos, por uma regra que não existia quando compraram.
- **Usar a tabela de vendas do n8n** — só tem a Hubla, desde março de 2026, sem reembolso nem id da assinatura.
- **Deduzir o prazo pelo nome da oferta** — há ofertas chamadas "2 anos" configuradas com 1 ano.

## Consequências

- Atrasos e reembolsos futuros de compras antigas passam a funcionar.
- A lista de prazos da Hubla é uma cópia do painel em 25/12/2026. Só serve ao histórico: nas compras novas, o prazo vem no aviso.
- Oferta com nome diferente no arquivo da TMB aparece como `SEM_CADASTRO`, e não é importada.
- Assinaturas mensais não são importadas.
- Ainda faltam Ticto, Hotmart e Provi/Principia. Cada uma precisa só de um leitor em `src/seed/history/`.

## Referências

- [Como rodar](../guides/seed-runbook.md#histórico-de-compras-pnpm-importhistory)
- [ADR-0017 — Webhooks](./0017-purchase-webhooks.md)
