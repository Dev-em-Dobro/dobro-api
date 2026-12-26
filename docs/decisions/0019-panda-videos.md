# ADR-0019 — Vídeos da Curseduca copiados para o Panda

- **Status**: Accepted
- **Data**: 2026-12-26
- **Autores**: Pablo

## Contexto

A maior parte das aulas já usa o Panda, mas 112 vídeos ficavam hospedados na própria Curseduca. Com o cancelamento dela, essas aulas parariam. Os vídeos foram copiados para a pasta "0 - Aulas DQ Curseduca" do Panda.

A Curseduca continua informando os ids antigos, e o seed semanal regrava as aulas com o que ela informa.

## Decisão

O `pnpm seed` faz a troca na importação: se o vídeo da aula está em [`panda-videos.ts`](../../src/seed/panda-videos.ts), a aula é gravada com o endereço do Panda. Assim, rodar o seed de novo não desfaz a troca.

O resumo do seed traz `videosOnlyOnCurseduca`, com as aulas cujo vídeo ainda só existe na Curseduca. Tem que ser **zero** antes do cancelamento.

## Alternativas consideradas

- **Trocar direto no banco** — o seed de domingo traria os endereços antigos de volta.
- **Trocar na resposta da API** — esconderia do banco o endereço que o aluno realmente usa.

## Consequências

- Vídeo novo hospedado na Curseduca precisa ser copiado para o Panda e entrar na lista.
- As legendas importadas da Curseduca continuam no banco. O `seed:subtitles` passa a procurar no Panda, e só acrescenta ou atualiza.

## Referências

- [Como rodar o seed](../guides/seed-runbook.md)
