# ADR-0014 — Produtos e acessos na dobro-api

- **Status**: Accepted
- **Data**: 2026-12-25
- **Autores**: Pablo

## Contexto

A dobro-api vai substituir a Curseduca como fonte da verdade de alunos e acessos da nova plataforma (`cursos.devemdobro.com`). Até aqui ela só sabia **quem é aluno**, não **o que cada um pode acessar nem até quando**.

- O mesmo aluno pode ter acesso ao mesmo produto por mais de uma origem (Curseduca, Hubla, TMB, Ticto, Hotmart, Provi/Principia).
- Reembolso, cancelamento e inadimplência chegam por compra, não por aluno.
- O Builders Club tem níveis (pro/elite) e compras vitalícias.

## Decisão

1. **`Product` é separado de `Course`.** Produto é o que se compra e aparece em "Treinamentos". Curso é conteúdo. `ProductCourse` liga os dois.
2. **`ProductExternalRef` traduz os códigos externos.** Grupo da Curseduca, oferta da Hubla e `code` da TMB apontam para um produto e, se houver, um nível (`plan`). Cadastrar uma oferta nova não exige deploy.
3. **`AccessGrant` guarda uma linha por compra ou grupo**, nunca uma por produto. A chave única é `(member_id, product_id, source, external_id)`, o que torna importações e webhooks idempotentes.
4. **O aluno acessa um produto se ao menos um acesso estiver valendo**: `status = ACTIVE`, já iniciado e não expirado. Com vários valendo, vale a expiração mais distante, e `expires_at = null` significa sem expiração.
5. **`SUSPENDED` é reversível** (inadimplência). **`REVOKED` é encerrado** (reembolso, cancelamento).
6. **`Member.status = INACTIVE` bloqueia tudo**, independentemente dos acessos.
7. **O Builders Club continua na plataforma dele**, e é ela quem diz quem é membro ([ADR-0021](./0021-builders-club-membership.md)). Aqui também registramos a compra, recebida pelos webhooks da Hubla e da TMB, e `Product.platformUrl` leva o aluno para lá depois de validar o acesso no login. O login do Builders é mantido: não há login único entre as duas. O layout da área do DevQuest será construído a partir do código do Builders.

A expiração é calculada na leitura. Não há job que altere o status quando a data passa.

## Alternativas consideradas

- **Lista de produtos direto no aluno** — mais simples, mas o reembolso de uma compra derrubaria o acesso vindo de outra.
- **Usar `Course` como produto** — não representa combos, níveis nem itens que ainda não têm conteúdo na Curseduca.
- **Mapear ofertas por variável de ambiente**, como na Comunidade Builders Club — exige deploy a cada oferta nova.

## Consequências

### Positivas

- Dá para responder "por que este aluno tem acesso?" olhando origem, compra e motivo.
- Reprocessar um evento ou uma importação não duplica acessos.

### Negativas / trade-offs

- O acesso depende de `ProductExternalRef` estar cadastrado. Código desconhecido precisa ser reportado, nunca ignorado em silêncio.
- Um produto com histórico de acessos não pode ser apagado (`onDelete: Restrict`). Para tirá-lo da vitrine de quem não comprou, use `is_listed = false`.

### Neutras / a observar

- **LGPD**: passamos a guardar origem e identificador da compra, com a finalidade de controlar acesso. Valores pagos, CPF e telefone continuam de fora ([ADR-0013](./0013-members-module.md)).
- A carga inicial dos acessos vem da Curseduca ([ADR-0016](./0016-curseduca-access-import.md)).

## Referências

- [`prisma/schema.prisma`](../../prisma/schema.prisma)
- [`src/common/access/access.rules.ts`](../../src/common/access/access.rules.ts)
