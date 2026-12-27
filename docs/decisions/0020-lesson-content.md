# ADR-0020 — Texto, materiais e rascunhos das aulas

- **Status**: Accepted
- **Data**: 2026-12-26
- **Autores**: Pablo

## Contexto

A plataforma nova precisa mostrar as aulas iguais às da Curseduca. O relatório que o seed lê (`/api/reports/lessons`) não traz o texto nem os materiais. Ele também mistura aulas em rascunho, que o aluno não vê, sem dizer quais são.

## Decisão

O `pnpm seed` lê também `GET /contents/:id/modules`, que mostra cada curso como o aluno vê. Dela saem:

- a descrição da aula, em `lessons.content`;
- os materiais, em `lesson_materials`, na mesma ordem;
- a publicação: aula que não aparece ali fica com `is_published = false`.

Aula de texto (tipo 9) tem ainda um **texto principal**, no lugar do vídeo, que só vem de `GET /bff/aulas/:uuid/watch`. Ele entra antes da descrição, sem repetir o que já está nela. Essa rota só responde se o dono da chave estiver matriculado no curso; quando recusa, o seed avisa e mantém o texto que está no banco.

Depois de cursos e aulas, o seed compara com o banco e grava só o que mudou.

Curso que volta sem nenhuma aula publicada não é alterado: pode ser uma falha da Curseduca, e esconder tudo seria pior. O seed avisa no log.

A API entrega o HTML como veio. **Quem exibe precisa limpar antes.**

## Alternativas consideradas

- **Não importar os rascunhos** — os que já estão no banco continuariam aparecendo.
- **Tirar os rascunhos da resposta da API** — mudaria o resultado para quem já usa a rota. O campo `isPublished` deixa cada site decidir.

## Consequências

- A migration precisa ser aplicada **antes** de publicar esta versão.
- Os arquivos continuam em `files.curseduca.com`. O resumo do seed traz `filesOnlyOnCurseduca`, que tem que ser **zero** antes do cancelamento.

## Referências

- [Como rodar o seed](../guides/seed-runbook.md)
