# Webhooks de compra

| Plataforma | Rota | Header do token | Variável |
| ---------- | ---- | --------------- | -------- |
| Hubla | `POST /api/v1/webhooks/hubla` | `x-hubla-token` | `HUBLA_WEBHOOK_TOKEN` |
| TMB | `POST /api/v1/webhooks/tmb` | `x-tmb-token` | `TMB_WEBHOOK_TOKEN` |

Não usam `x-api-key`. Sem a variável configurada, a rota responde `503`. As regras estão no [ADR-0017](../decisions/0017-purchase-webhooks.md).

## Antes de ligar

1. Aplique as migrations e rode `pnpm seed:products`, que cadastra as ofertas de [`products.catalog.ts`](../../src/seed/products.catalog.ts).
2. Configure os tokens no ambiente.

## Configurar na Hubla

Crie um webhook **novo**, sem mexer no da Comunidade Builders Club: cada um tem o próprio token.

1. Em **Integrações**, crie um webhook e copie o token da aba **Autenticação** para `HUBLA_WEBHOOK_TOKEN`.
2. Crie a regra com a URL acima, para estes produtos: Builders Club, DevQuest 2.0 - Black Friday e os cinco do DevQuest (Dev em Dobro, Clássico, Imersão, DevQuest Full Stack 2.0 e DevQuest Full Stack). Produto fora da regra não gera aviso.
3. Marque só estes eventos:

| Evento | Efeito |
| ------ | ------ |
| Membro: acesso concedido | libera |
| Membro: acesso removido | encerra |
| Assinatura ativada | libera |
| Assinatura desativada | encerra |
| Fatura reembolsada | encerra, inclusive a turma da Curseduca |
| Parcelamento inteligente: em atraso | suspende, inclusive a turma da Curseduca |
| Parcelamento inteligente: em andamento | devolve o acesso suspenso |
| Parcelamento inteligente: concluído | devolve o acesso suspenso |

4. Use o teste da regra. A resposta esperada é `200` com `"detail": "aviso de teste"`, sem criar aluno.

## Configurar na TMB

Em **Produtos → Integrações**, escolha o produto e abra **Webhook → Vendas**. Cadastre a URL com a chave `x-tmb-token` e o valor de `TMB_WEBHOOK_TOKEN`.

| Pedido | Financeiro | Efeito |
| ------ | ---------- | ------ |
| Efetivado | Adimplente | libera |
| qualquer | Inadimplente | suspende até regularizar |
| Cancelado, estornado ou reembolsado | qualquer | encerra |

## Cadastrar uma oferta

Inclua o código no produto, em `products.catalog.ts`, e rode `pnpm seed:products`. Na TMB, toda oferta nova precisa ser cadastrada, com `accessDays`: sem ele, o acesso não expira. O nome (`label`) deve ser igual ao do painel, porque a importação do histórico acha a oferta por ele.

Na Hubla, uma oferta nova do DevQuest já funciona. Se ela **não** deve liberar o produto, inclua o código em `HUBLA_OFFERS_WITHOUT_ACCESS`. É o caso do Backend Upgrade.

## Conferir o que chegou

```sql
-- Ofertas sem cadastro, reembolsos a conferir e falhas
SELECT received_at, source, type, external_id, outcome, detail
FROM webhook_events
WHERE outcome = 'FAILED' OR detail LIKE 'oferta sem acesso cadastrado%' OR detail LIKE '%CONFERIR%'
ORDER BY received_at DESC;
```

Depois de cadastrar uma oferta que faltava, reenvie o aviso pelo histórico da Hubla.
