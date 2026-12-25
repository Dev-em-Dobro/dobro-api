# ADR-0016 — Importação de acessos da Curseduca

- **Status**: Accepted
- **Data**: 2026-12-25
- **Autores**: Pablo

Substitui, no [ADR-0013](./0013-members-module.md), o filtro de alunos ativos e o cruzamento de turmas só em memória.

## Contexto

Para cancelar a Curseduca, a dobro-api precisa saber o que cada aluno acessa e até quando, e precisamos provar que nada se perdeu na migração. Consultando a API real em 25/12/2026, vimos que:

- o acesso é por **turma**, e turmas diferentes liberam conjuntos de cursos diferentes;
- `expiresAt` pode vir vazio quando o prazo é da turma. O vencimento real está em `accessExpiresAt`;
- em turmas `LIFETIME`, alguns vínculos têm data vencida e o aluno **continua entrando**;
- a maioria dos alunos `ACTIVE` já não tem nenhuma turma valendo. Conta ativa não significa acesso.

## Decisão

1. **O catálogo fica em código**, em [`products.catalog.ts`](../../src/seed/products.catalog.ts): quais turmas liberam cada produto e quais cursos o produto tem. Mudanças passam por revisão e histórico no Git.
2. **Cada vínculo com turma vira um `AccessGrant`** de origem `CURSEDUCA`, um por produto da turma. Alunos inativos e vínculos encerrados também entram, para sabermos quem perdeu o acesso.
3. **Turma `LIFETIME` nunca vence**, mesmo que o vínculo tenha data.
4. **Na dúvida, não libera nem revoga.** Se a Curseduca nega o acesso sem motivo aparente, não liberamos. Se uma turma não é lida por completo, os acessos dela ficam como estão e o comando termina com erro.
5. **A importação só altera acessos de origem `CURSEDUCA`.** Hubla, TMB e manuais nunca são tocados.
6. **`pnpm audit:access` confere o resultado** usando o `hasAccess` da Curseduca, e não a regra da importação. Assim, um erro na regra aparece no relatório.

## Esta importação é temporária

A Curseduca deixará de ser a fonte da verdade. Na virada:

1. rodar `seed:products`, `seed:members` e `audit:access` pela última vez;
2. **desligar a sincronização de alunos.** Depois da virada, ela desfaria mudanças feitas aqui;
3. os acessos importados continuam valendo até vencer e passam a ser mantidos pela dobro-api.

> ⚠️ **Webhooks da Hubla e da TMB**: um reembolso feito depois da virada precisa encerrar também o acesso de origem `CURSEDUCA` daquela compra. Senão, o aluno reembolsado continua entrando.

## Alternativas consideradas

- **Um produto por turma** — fiel, mas expõe na nova plataforma mais de 30 nomes internos da operação.
- **Copiar a regra de datas da Curseduca sem usar `hasAccess`** — não detectaria exceções como a das turmas vitalícias.
- **Cadastrar o catálogo direto no banco** — sem revisão, sem histórico e fácil de divergir entre ambientes.

## Consequências

### Positivas

- Dá para provar, aluno por aluno, que o acesso é o mesmo nos dois lados.
- Rodar de novo não duplica nem altera o que já está certo.

### Negativas / trade-offs

- Turma nova na Curseduca exige atualizar o catálogo. Até lá ela aparece como "sem produto" no log e no relatório.
- `GET /members` passa a devolver também alunos inativos. Quem consome a API deve checar `status`.

### Neutras / a observar

- **Em aberto: matrículas individuais** (`/api/reports/enrollments`) não são importadas. Em 25/12/2026, 511 alunos ativos tinham matrícula dentro do prazo em cursos que as turmas deles não cobrem, 406 deles sem nenhuma turma valendo. Falta decidir se isso é acesso de verdade ou sobra de turmas antigas. O `audit:access` não olha para elas.
- Alunos sem e-mail não são importados, porque não teriam como entrar. O relatório os lista pelo id.
- Alunos **apagados** na Curseduca não são removidos daqui. Se tiverem acesso, aparecem no relatório como `ACESSO_A_MAIS`.
- Os relatórios contêm e-mails. Ficam em `reports/`, fora do Git, e devem ser apagados após o uso.

## Referências

- [`src/seed/curseduca-access.rules.ts`](../../src/seed/curseduca-access.rules.ts)
- [`src/seed/audit-access.rules.ts`](../../src/seed/audit-access.rules.ts)
- [Runbook do seed](../guides/seed-runbook.md)
