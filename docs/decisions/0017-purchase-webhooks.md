# ADR-0017 — Webhooks de compra da Hubla e da TMB

- **Status**: Accepted
- **Data**: 2026-12-25
- **Autores**: Pablo

## Contexto

Com o fim da Curseduca, a dobro-api precisa saber sozinha quem comprou, até quando tem acesso e quem perdeu. As compras do DevQuest e do Builders Club acontecem na Hubla e na TMB. A Comunidade Builders Club já recebe os avisos das duas, e aproveitamos o que ela aprendeu em produção.

Da documentação da Hubla:

- os avisos **não chegam em ordem** e podem se repetir;
- cada assinatura traz um contador (`version`), o status real e os `credits`, que são os **dias de acesso** restantes;
- o id do produto muda conforme o evento: ora é o do produto, ora o da oferta principal.

## Decisão

1. **Guardamos a situação da compra, não uma sequência de eventos.** Cada aviso informa o estado atual da assinatura ou do pedido, e o acesso é ajustado a ele. Repetir um aviso não muda nada, e um aviso com contador menor que o já aplicado é descartado.
2. **Na Hubla, a expiração vem do aviso.** Em pagamento único, é a data do aviso mais os `credits`, ou seja, o "Tempo de acesso ao produto" da oferta. Mudar o prazo lá não exige mudar nada aqui.
3. **Assinatura recorrente fica sem data.** A renovação não reenvia os créditos, e uma data bloquearia quem está em dia. Quem encerra é o aviso de desativação.
4. **Na TMB, a expiração vem do cadastro** (`accessDays` no catálogo), porque ela não informa prazo. Conta da primeira compra: regularizar um atraso não estende o acesso.
5. **Inadimplência suspende; cancelamento, estorno e reembolso encerram.** Na TMB, o atraso vem no aviso da venda. Na Hubla, vem do "Parcelamento inteligente" (`smart_installment.*`), que tem contador próprio (`installment_version`). O acesso volta, com o prazo original, quando a plataforma avisa que regularizou. Na Hubla, só o aviso de parcelamento devolve: o da assinatura não sabe do atraso.
6. **Suspender ou encerrar vale também para o acesso que a compra deu na Curseduca.** Sem isso, o aluno continuaria entrando pela turma importada. Não há código em comum entre as duas, então ligamos pela data: turma em que o aluno entrou de 1 dia antes a 3 dias depois da compra. Se nenhuma bater, nada é alterado e o registro fica com `CONFERIR`. A importação da Curseduca não desfaz uma suspensão.
7. **Vale o e-mail digitado no checkout.** A conta Hubla pode ter outro e-mail, antigo.
8. **Compra reativa aluno inativo**, e a importação da Curseduca não volta a bloqueá-lo.
9. **Oferta fora do cadastro não libera nada** e fica registrada. No DevQuest, o cadastro é do produto, então oferta nova já funciona. A exceção é a lista `HUBLA_OFFERS_WITHOUT_ACCESS`, hoje só com o Backend Upgrade. Na TMB, cada oferta é cadastrada, porque o aviso não traz o produto. No Builders, é por oferta, porque é ela que define o nível. A Black Infinita libera os dois: Builders elite e DevQuest sem o acompanhamento.

## Alternativas consideradas

- **Descartar repetidos por uma chave de evento**, como na Comunidade Builders Club — na TMB, a chave é pedido + status. Um aluno que atrasa, paga e atrasa de novo gera a mesma chave, e o segundo aviso seria ignorado.
- **Tabela de prazos por oferta da Hubla** — duplicaria uma configuração que já existe lá.
- **Usar os eventos de fatura para liberar** — não trazem créditos nem o contador da assinatura.

## Consequências

### Positivas

- O acesso fica correto mesmo com avisos repetidos ou fora de ordem.
- `webhook_events` responde "por que esta compra não liberou?".

### Negativas / trade-offs

- Se o aviso de desativação de uma recorrente se perder, o acesso continua. Confira falhas no histórico da Hubla.
- A ligação com a Curseduca por data é uma aproximação. Os casos `CONFERIR` precisam de revisão manual.

### Neutras / a observar

- **LGPD**: guardamos e-mail e nome do aluno e o id da compra. CPF, telefone, endereço e valores são descartados. `webhook_events` não tem dados pessoais.
- Só o atraso **novo** suspende. Quem já estava em atraso no histórico fica como está ([ADR-0018](./0018-purchase-history.md)).

## Referências

- [Guia dos webhooks](../guides/webhooks.md)
- [`src/modules/webhooks/`](../../src/modules/webhooks/)
- [Eventos da Hubla](https://hubla.gitbook.io/docs/webhooks/eventos)
