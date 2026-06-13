# ADR-0008 — Estrutura de pastas em camadas

- **Status**: Accepted
- **Data**: 2026-06-13
- **Autores**: Pablo

## Contexto

Aplicação Nest tende a crescer rápido. Sem uma convenção clara, vira "pasta de _controllers_ e pasta de _services_" — não escala para múltiplas features e dificulta navegação.

## Decisão

Adotamos um layout **orientado a domínios/responsabilidades técnicas**, com cada pasta sendo um `@Module()` Nest independente:

```
src/
├── main.ts                    # entrypoint HTTP (Fase 1)
├── app.module.ts              # composição raiz
├── config/                    # @ConfigModule: env + Zod
│   ├── env.ts                 # schema Zod
│   ├── env.service.ts         # getters tipados
│   └── config.module.ts
├── prisma/                    # @PrismaModule: cliente Prisma
│   ├── prisma.module.ts
│   └── prisma.service.ts
├── integrations/              # tudo que fala com APIs externas
│   └── curseduca/             # uma subpasta por integração
│       ├── curseduca.module.ts
│       ├── curseduca.service.ts
│       └── curseduca.types.ts # DTOs da API externa
└── seed/                      # CLI: importação inicial
    ├── seed.ts                # entrypoint da CLI
    ├── seed.module.ts
    └── seed.service.ts
```

Conforme a Fase 1 chegar, adicionaremos:

```
src/
├── modules/                   # features de domínio do gateway
│   ├── courses/
│   │   ├── courses.module.ts
│   │   ├── courses.controller.ts
│   │   ├── courses.service.ts
│   │   └── dto/
│   └── lessons/
│       └── ...
```

## Regras de dependência

1. **`config/` e `prisma/`** são `@Global()` — todo mundo pode consumir, ninguém depende de quem está acima.
2. **`integrations/`** depende só de `config/` (env) e tipos próprios. Não conhece o domínio (`modules/`).
3. **`seed/`** depende de `integrations/curseduca` e `prisma`, mas **não** depende de `modules/` — seed é nível "infra/ops", não regra de negócio.
4. **`modules/`** (Fase 1) podem depender de `prisma/` e, eventualmente, de `integrations/` para enriquecer respostas. Não devem depender uns dos outros — comunicação via eventos quando precisar.

## Alternativas consideradas

- **Feature-first puro** (`src/courses/`, `src/lessons/`, ...)
  - Pró: mais "DDD".
  - Contra: na Fase 0 ainda não temos features de domínio — só infra e seed. Seria prematuro.
- **Estrutura plana** (controllers/, services/, ...)
  - Não escala. Já descartamos.
- **Single-file modules** (tudo em um único `.ts` por feature)
  - Sem benefício real para um projeto que vai crescer.

## Consequências

### Positivas

- Onboard fica simples: cada pasta = um módulo Nest = uma responsabilidade.
- Fácil substituir uma integração inteira sem tocar no resto (ex: trocar Curseduca por outro LMS amanhã = mexer só em `integrations/`).

### Negativas / trade-offs

- Pequena duplicação de boilerplate (cada pasta tem um `.module.ts`). É o custo do isolamento.

### Neutras / a observar

- Quando o número de integrações externas crescer, podemos extrair `integrations/` para uma lib interna num monorepo.

## Referências

- [NestJS — Module structure](https://docs.nestjs.com/modules)
- [Estrutura atual no repositório](../../src/)
