# ADR-0012 — Autenticação por API key (header `x-api-key`)

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

A dobro-api expõe um catálogo de conteúdos — não deve ser pública. Precisamos de uma camada de autenticação **leve** para esta fase, já que:

- Consumidores são **apps internos** controlados (não usuários finais).
- Não há ainda necessidade de identificar individualmente usuários (sem permissões finas por usuário).
- Não queremos ainda introduzir fluxos de login/JWT/refresh.

## Decisão

Autenticação por **API key estática** enviada no header **`x-api-key`**.

- O `EnvService` lê `DOBRO_API_KEYS` (lista separada por vírgula).
- Um `ApiKeyGuard` registrado como `APP_GUARD` global compara o header com a lista permitida.
- O decorator `@Public()` desabilita o guard para rotas específicas (ex: `/health` e o Swagger UI servido em `/docs`).

```yaml
# .env
DOBRO_API_KEYS=client-app-123,internal-job-abc
```

Sem o header válido:

```http
HTTP/1.1 401 Unauthorized
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Header x-api-key ausente"
}
```

## Alternativas consideradas

- **JWT com login**
  - Pró: padrão robusto, identifica usuários.
  - Contra: prematuro — não temos modelo de usuários no gateway, não há fluxo de login a ser oferecido. Custo de implementação alto sem benefício imediato.
- **OAuth client_credentials (M2M)**
  - Pró: padrão para integração M2M.
  - Contra: exige issuer / endpoint de token, complica deploy. Adicionar quando o projeto crescer.
- **Sem auth (rotas públicas)**
  - Contra: expõe conteúdo da plataforma para qualquer um na internet.
- **mTLS**
  - Pró: muito seguro.
  - Contra: complexo de operar com clientes diversos.

## Consequências

### Positivas

- Implementação em ~30 linhas: 1 guard + 1 decorator + 1 env.
- Rotação trivial: muda o `.env` (e a env do GitHub Actions / produção) e pronto.
- Múltiplas keys ao mesmo tempo — permite rotação sem downtime (mantém a antiga + nova até todos clientes migrarem).
- Diferentes consumidores podem usar keys distintas (auditoria via observabilidade futura).

### Negativas / trade-offs

- **API keys não identificam** qual consumidor está chamando (sem `clientId`/`name` por key). Auditoria fica genérica. Pode evoluir para tabela `api_clients` no banco quando precisar.
- **Revogação manual**: precisa redeploy / reload de env para invalidar key vazada. Para reagir mais rápido, considerar armazenar keys no banco e cachear em memória com TTL.
- **API keys são bearer tokens** — quem tem o valor pode usar. Mitigações:
  - Sempre transportar via HTTPS (responsabilidade da hospedagem).
  - Não logar o header `x-api-key` (já não logamos por default).
  - Rotacionar periodicamente.

### Neutras / a observar

- Quando houver necessidade de **rate limit por consumidor**, será preciso identificar quem chamou (ou armazenar a key em si como `clientId`). Repensar este ADR nesse momento.
- Em ambientes serverless onde múltiplas instâncias rodam, as keys ficam consistentes porque vêm da env — não há divergência entre nós.

## Implementação

- [`src/auth/api-key.guard.ts`](../../src/auth/api-key.guard.ts) — `ApiKeyGuard`
- [`src/auth/public.decorator.ts`](../../src/auth/public.decorator.ts) — `@Public()`
- [`src/auth/auth.module.ts`](../../src/auth/auth.module.ts) — registra como `APP_GUARD`
- [`src/config/env.ts`](../../src/config/env.ts) — `DOBRO_API_KEYS` validado e parseado pelo Zod

## Referências

- [ADR-0011 — Convenções da API](./0011-rest-api-conventions.md)
- [NestJS Guards](https://docs.nestjs.com/guards)
