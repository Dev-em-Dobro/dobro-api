# ADR-0021 — Quem é membro do Builders Club

- **Status**: Accepted
- **Data**: 2026-12-26
- **Autores**: Pablo

## Contexto

O Builders Club tem plataforma e banco próprios. A dobro-api só conhecia os acessos vindos da Curseduca e das compras novas, então **todo membro do Builders aparecia com cadeado** em "Treinamentos".

Importar as compras da Hubla e da TMB não resolveria tudo: a comunidade também tem acessos liberados à mão, equipe, conta revogada e troca de plano.

## Decisão

1. **A plataforma do Builders é a fonte da verdade.** Ao consultar os acessos de um aluno, a dobro-api pergunta a ela (`POST /api/integracoes/dobro-api/membro`, com `x-api-key`) se o e-mail pode entrar lá e com qual plano (`free`, `pro` ou `elite`). **O gratuito também libera o card**: quem limita o que ele vê é a comunidade.
2. **A última resposta fica gravada** como um acesso de origem `BUILDERS_CLUB`, um por aluno. Se o Builders não responder, vale ela. Falha nunca é lida como "não é membro".
3. **Havendo resposta, ela vale mais que as compras** registradas aqui para esse produto. As compras só valem enquanto o Builders nunca respondeu sobre o aluno.
4. **Quem só tem o Builders é cadastrado na primeira consulta**, com e-mail e nome, para conseguir criar a senha. Isso inclui o gratuito. Quem não tem conta lá não gera cadastro.
5. **Sem cadastro e sem resposta, a API devolve `503`**, e não `404`: dizer que o aluno não existe seria um chute.
6. **A mesma pergunta não se repete por 1 minuto**, e uma falha pausa as consultas por 30 segundos, para não atrasar cada página.

O e-mail vai no corpo da requisição, para não ficar em log de endereço.

## Alternativas consideradas

- **Só as compras da Hubla e da TMB** — cria uma segunda lista, que pode discordar da do Builders.
- **Ler o banco do Builders direto** — prenderia as duas bases ao mesmo formato e daria acesso a dados que não usamos.
- **Copiar todos os membros de tempos em tempos** — quem comprasse hoje só entraria na próxima cópia.

## Consequências

### Positivas

- O card do Builders fica igual ao que a comunidade libera, sem importar planilha.
- Nenhum dado além de e-mail, nome e nível.

### Negativas / trade-offs

- A primeira consulta de cada aluno espera pelo Builders (limite de 5 segundos).
- Uma mudança no Builders pode levar até 1 minuto para aparecer.
- `INACTIVE` continua bloqueando tudo: um aluno inativo na Curseduca vê o Builders com cadeado, mesmo sendo membro.

## Referências

- [`src/integrations/builders-club`](../../src/integrations/builders-club)
- [`src/modules/members/builders-access.service.ts`](../../src/modules/members/builders-access.service.ts)
- Spec F168 no repositório da Comunidade Builders Club
