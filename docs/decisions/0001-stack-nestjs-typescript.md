# ADR-0001 — Stack: NestJS + TypeScript

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

A dobro-api será um **gateway HTTP** que cresce em escopo a partir de um seed inicial (Fase 0) até virar uma API multi-feature com autenticação, sync periódico e observabilidade. Precisamos de:

- Tipagem forte (vamos lidar com DTOs de API externa e schema de banco).
- Framework com **DI** e estrutura previsível para evitar bagunça conforme o projeto cresce.
- Bom suporte a **CLI commands** (precisamos do `seed` agora, e provavelmente outros depois).
- Ecossistema maduro com integrações prontas (config, validation, prisma, openapi/swagger, queues, scheduling).

## Decisão

Adotamos **Node.js 20+ com TypeScript 5 e NestJS 10**.

- HTTP server: `@nestjs/platform-express`.
- DI nativo do Nest com `@Module()`/`@Injectable()`.
- Comandos CLI (como o seed) via `NestFactory.createApplicationContext` — reaproveita os mesmos módulos sem subir HTTP.

## Alternativas consideradas

- **Fastify cru + tsyringe / awilix**
  - Pró: mais leve, menos magia.
  - Contra: precisamos montar do zero validação, config, DI, ciclo de vida, scheduling. Não vale o trabalho neste estágio.
- **Hono (Node ou Bun)**
  - Pró: moderno, performático.
  - Contra: ecossistema mais novo, sem padrão claro para escalar features (DI, lifecycle).
- **Express + classes manuais**
  - Pró: simples.
  - Contra: vira boilerplate quando crescer.
- **NestJS com Fastify adapter (`@nestjs/platform-fastify`)**
  - Pode virar substituição futura quando o gateway estiver maduro e quisermos cada ms a mais. Hoje, `platform-express` é o caminho mais documentado.

## Consequências

### Positivas

- Estrutura escalável e padrão de mercado — fácil onboardar gente nova.
- DI permite testar serviços facilmente (mock `CurseducaService` em testes do `SeedService`).
- O `NestFactory.createApplicationContext` permite reusar módulos em CLIs sem código duplicado.

### Negativas / trade-offs

- Curva de "boilerplate" inicial (módulos, decorators).
- Overhead ínfimo em runtime — não relevante neste contexto.

### Neutras / a observar

- Se a Fase 1 demandar serverless (Lambda/Vercel), Nest cabe — mas teríamos que avaliar `nest-serverless` ou Fastify adapter.

## Referências

- [NestJS docs](https://docs.nestjs.com/)
- [TypeScript 5 release notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html)
