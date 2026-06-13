# ADR-0009 — Autenticação Curseduca: Bearer JWT **e** api_key (ambos)

- **Status**: Accepted (supersedes parte do ADR-0003)
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

No setup inicial ([ADR-0003](./0003-curseduca-endpoints.md)) decidimos usar apenas o esquema `api_key` (header `api_key: <chave>`) porque o swagger listava esse esquema em `securitySchemes`.

Ao rodar o primeiro `pnpm seed:dry-run`, a chamada de `/api/reports/contents` retornou:

```
HTTP/1.1 403 Forbidden
{ "message": "No access token was provided.", ... }
```

Após investigação manual com `curl`, descobrimos o comportamento real dos endpoints `/api/reports/*`:

| Headers enviados | Resposta |
| ---------------- | -------- |
| só `api_key` | `403 No access token was provided` |
| só `Authorization: Bearer` | `401 No API key was provided` |
| **`Authorization: Bearer` + `api_key`** | `200 OK` |

Ou seja, **ambos os headers são obrigatórios simultaneamente** — não é "um ou outro", como o swagger sugeria.

## Decisão

O `CurseducaService` envia **sempre os dois headers** em toda chamada:

```ts
this.http = axios.create({
  baseURL: env.cursedudaBaseUrl,
  headers: {
    Accept: 'application/json',
    Authorization: `Bearer ${env.cursedudaAccessToken}`, // identifica o usuário
    api_key: env.cursedudaApiKey,                        // identifica o tenant/aplicação
  },
});
```

E o `envSchema` (Zod) marca **ambas** as variáveis como **obrigatórias** — falta de qualquer uma das duas aborta o boot:

```ts
CURSEDUCA_API_KEY: z.string().min(1, 'CURSEDUCA_API_KEY é obrigatória'),
CURSEDUCA_ACCESS_TOKEN: z.string().min(1, 'CURSEDUCA_ACCESS_TOKEN (Bearer JWT) é obrigatória'),
```

## Alternativas consideradas

- **Tentar primeiro com `api_key`, fazer fallback para Bearer no 403**
  - Pró: tentaria os dois automaticamente.
  - Contra: gastaria uma chamada extra a cada request. **E não resolveria** — agora sabemos que precisamos dos DOIS, não de UM ou outro.
- **Só Bearer, sem `api_key`**
  - Não funciona: `/api/reports/*` recusa.
- **Confiar só no swagger (decisão original)**
  - Não funcionou. O swagger está desalinhado com a implementação real.

## Consequências

### Positivas

- Seed funciona consistentemente — testado contra produção da Curseduca em 2026-06-13 (43 cursos / 1.853 aulas recebidas).
- Validação de env (Zod) avisa imediatamente se qualquer das duas credenciais estiver faltando.

### Negativas / trade-offs

- **JWT expira** (claim `exp`). Quando vencer, o seed começa a falhar com 401/403. Mitigação por enquanto: renovar manualmente no `.env`.
- **JWT pertence a um usuário humano** (claim `user.id`, `user.email`, `roles: ["ADMIN"]`). Auditoria do lado da Curseduca atribui todas as chamadas a esse usuário. Em produção, seria ideal um token de "serviço" — não existe na Curseduca hoje.
- **Duas credenciais no `.env`**, ambas sensíveis. `.env` está no `.gitignore`. Nunca commitar, nunca logar.
- Não dá pra confiar 100% no swagger da Curseduca daqui pra frente — qualquer endpoint novo precisa ser validado contra a API real antes de codificar.

### Neutras / a observar

- Se a Curseduca expor _client credentials_ ou um endpoint de refresh, criar ADR sucessor.
- Em Fase 3 (sync periódico), precisaremos de:
  - Detecção de token expirado (parse do `exp` + alerta).
  - Ou geração programática de novo token.

## Pegadinhas relacionadas (descobertas no mesmo episódio)

Documentadas aqui porque foram detectadas no mesmo round de investigação:

1. **`/api/reports/lessons` retorna `hasmore` (minúsculo)**, enquanto `/api/reports/contents` retorna `hasMore` (camelCase). Nosso `paginate()` aceita os dois agora — mas é um sinal de que o servidor da Curseduca tem inconsistências de schema.
2. **Limite real de `/api/reports/lessons` é 100 por página** (confirmado por experimentação; o swagger não documenta isso explicitamente).

## Referências

- Erro original: `terminals/4.txt` (execução `pnpm run seed:dry-run` em 2026-06-13).
- Headers do JWT atual: `{ alg: HS256, typ: JWT }`; claim `user.roles: ["ADMIN"]`.
- [`CurseducaService`](../../src/integrations/curseduca/curseduca.service.ts)
- [`docs/architecture/curseduca-integration.md`](../architecture/curseduca-integration.md)
- [ADR-0003 — Endpoints da Curseduca](./0003-curseduca-endpoints.md)
