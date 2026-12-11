# Doce Certo

> "Precifique com clareza. Venda com lucro."

Sistema de gestão de custos e precificação para confeitaria (multiusuário, dados isolados por conta).

## Stack

- **Frontend:** React + Vite + TypeScript + Tailwind CSS + PWA (hospedado na Vercel)
- **Backend:** Cloudflare Workers + Hono + TypeScript
- **Banco:** Cloudflare D1 (SQLite)
- **Monorepo:** pnpm workspaces

## Estrutura

```
doce-certo/
├── apps/
│   ├── web/          # Frontend React + PWA
│   └── worker/       # API Cloudflare Workers + Hono
├── packages/
│   ├── core/         # Motor financeiro e regras de negócio
│   └── contracts/    # Tipos e schemas compartilhados
├── migrations/       # Migrations SQL versionadas para D1
├── docs/             # Documentação técnica
└── tests/            # Testes E2E e integração
```

## Pré-requisitos

- Node.js >= 20
- pnpm >= 9
- Wrangler CLI (`npx wrangler`)
- Conta gratuita no Cloudflare

## Desenvolvimento Local

```bash
# Instalar dependências
pnpm install

# Rodar frontend
pnpm --filter web dev

# Rodar worker localmente
pnpm --filter worker dev

# Executar testes
pnpm test

# Executar migrations no D1 local
pnpm --filter worker db:migrate:local
```

## Deploy

```bash
# Deploy do worker
pnpm --filter worker deploy

# Frontend: deploy na Vercel (ver docs/DEPLOY.md)
```

## Documentação

- [PRD](docs/PRD.md) — Requisitos do produto
- [Arquitetura](docs/ARCHITECTURE.md) — Decisões técnicas
- [Modelo de Dados](docs/DATA_MODEL.md) — Esquema do banco
- [Regras de Cálculo](docs/CALCULATION_RULES.md) — Fórmulas financeiras
- [Roadmap](docs/ROADMAP.md) — Fases de implementação

## Licença

Projeto pessoal. Uso interno.