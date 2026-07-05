# Guia — Sincronização de legendas

Importa legendas/transcrições (VTT/SRT) das aulas de vídeo para a tabela `lesson_subtitles`, a partir de dois provedores:

| Provedor | Fonte | Credenciais |
| -------- | ----- | ----------- |
| **Curseduca (Cplayer)** | `GET player.curseduca.pro/videos/{uuid}` → `captions[].file` | `CURSEDUCA_ACCESS_TOKEN` + `CURSEDUCA_API_KEY` |
| **Panda Video** | `GET /subtitles/{id}` na API v2 | `PANDA_VIDEO_API_KEY` |

## Pré-requisitos

1. Migrations aplicadas (`pnpm prisma:migrate:deploy`) — inclui `lesson_subtitles`.
2. Seed de conteúdos já rodado (`pnpm seed`) — as aulas precisam existir no banco.
3. Variáveis no `.env`:

```env
# Curseduca (obrigatório para vídeos Cplayer)
CURSEDUCA_ACCESS_TOKEN="..."
CURSEDUCA_API_KEY="..."
CURSEDUCA_PLAYER_BASE_URL="https://player.curseduca.pro"

# Panda (opcional — só para aulas "Vídeo - Panda")
PANDA_VIDEO_API_URL="https://api-v2.pandavideo.com.br"
PANDA_VIDEO_API_KEY="..."
```

> A chave Panda vem do [dashboard](https://dashboard.pandavideo.com) em **Configurações → Avançado** — não da página de docs. Header: `Authorization: <chave>` (sem `Bearer`).

## Comandos

```bash
# Simular sem gravar
pnpm seed:subtitles:dry-run

# Importar legendas
pnpm seed:subtitles
```

## O que o seed faz

```mermaid
flowchart LR
    A[Lessons de vídeo no banco] --> B{Provedor}
    B -- Curseduca --> C[filePath = UUID do vídeo]
    C --> D[GET /videos/uuid no Cplayer]
    D --> E[Baixa VTT de captions.file]
    B -- Panda --> F[filePath = URL m3u8]
    F --> G[Resolve external_id → id interno]
    G --> H[GET /subtitles/id na Panda]
    E --> I[upsert lesson_subtitles]
    H --> I
```

- Identifica o provedor por `type_identifier` (`Vídeo - Panda` / `Vídeo - Curseduca`) e pelo `file_path`.
- Panda: o UUID na URL do CDN é `video_external_id`; a API de legendas usa o `id` interno (resolvido automaticamente).
- Idempotente: `upsert` por `(lesson_id, language)`.

### Saída esperada

```json
{
  "lessonsProcessed": 1721,
  "subtitlesSaved": 569,
  "skippedNoVideo": 5,
  "skippedUnsupported": 0,
  "skippedNoSubtitles": 1150,
  "errors": 0
}
```

| Campo | Significado |
| ----- | ----------- |
| `subtitlesSaved` | Legendas gravadas ou que seriam gravadas (dry-run) |
| `skippedNoSubtitles` | Vídeo encontrado, mas sem legenda no provedor |
| `skippedNoVideo` | UUID não resolvido (vídeo removido ou conta Panda diferente) |

## Consultar via API

```bash
KEY="sua-api-key"
curl -H "x-api-key: $KEY" "http://localhost:3000/api/v1/lessons/42/subtitles"
```

Resposta (array):

```jsonc
[
  {
    "id": 1,
    "language": "pt-BR",
    "format": "vtt",
    "label": "07-usando-o-discord.srt",
    "source": "CURSEDUCA",
    "syncedAt": "2026-07-05T00:35:00.000Z",
    "content": "WEBVTT\n\n00:00:00.000 --> ..."
  }
]
```

## Troubleshooting

| Problema | Causa provável | Ação |
| -------- | -------------- | ---- |
| Panda `401 Unauthorized` | Chave inválida ou com `Bearer` | Regenerar no dashboard; testar com `curl -H "Authorization: KEY" https://api-v2.pandavideo.com.br/videos?limit=1` |
| Panda `404 Video not found` | Vídeo em outra conta Panda | Normal para parte do catálogo; o seed ignora e segue |
| 0 aulas processadas | Seed de conteúdos não rodou | Executar `pnpm seed` antes |
| Curseduca sem captions | Vídeo sem legenda no Cplayer | Upload ou IA de transcrição no painel Curseduca |

## Referências

- [Integração Curseduca (Cplayer)](../architecture/curseduca-integration.md)
- [Endpoints REST](./api-endpoints.md)
- [Panda Video — Subtitles](https://docs.pandavideo.com/reference/subtitles.md)
