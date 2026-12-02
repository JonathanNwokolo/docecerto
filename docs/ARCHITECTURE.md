# Doce Certo — Arquitetura Técnica

## Visão Geral

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────┐
│   PWA (React)   │────▶│  Cloudflare      │────▶│  Cloudflare │
│   Mobile-first  │◀────│  Workers (Hono)  │◀────│  D1 (SQLite)│
└─────────────────┘     └──────────────────┘     └─────────────┘
                               │
                               ▼
                        ┌─────────────┐
                        │  Cloudflare │
                        │  R2 (Backup)│
                        └─────────────┘
```

## Decisões Arquiteturais

### 1. Monorepo com pnpm workspaces

**Decisão:** Estrutura monorepo com `apps/` e `packages/`.

**Justificativa:**
- Compartilhamento de tipos (`@doce-certo/contracts`) entre frontend e backend.
- Motor financeiro (`@doce-certo/core`) isolado e testável independentemente.
- Desenvolvimento paralelo sem conflitos de versão.
- Single source of truth para schemas Zod.

### 2. Cloudflare Stack (Workers + D1 + R2)

**Decisão:** Infraestrutura 100% Cloudflare Free Tier.

**Limites Gratuitos (verificar sempre):**
- **Workers:** 100.000 requisições/dia.
- **D1:** 5GB armazenamento, 5M leituras/dia, 100K escritas/dia.
- **R2:** 10GB armazenamento, 1M leituras/mês, 1M escritas/mês.

**Justificativa:**
- Sem custos recorrentes dentro das cotas.
- Edge computing = baixa latência global.
- D1 é SQLite nativo = familiar e portátil.
- R2 sem taxas de egress = backup viável.

### 3. Valores Monetários em Centavos Inteiros

**Decisão:** Armazenar dinheiro como INTEGER (centavos).

**Justificativa:**
- Evita erros de ponto flutuante em somas e comparações.
- SQLite INTEGER é exato; REAL não é.
- Conversão apenas na apresentação (divisão por 100).
- Biblioteca `decimal.js` para cálculos intermediários complexos.

### 4. Motor Financeiro Isolado

**Decisão:** Lógica de precificação em `@doce-certo/core`, sem dependências de UI ou banco.

**Justificativa:**
- Testável unitariamente sem mocks de DB ou DOM.
- Reutilizável no worker (cálculo server-side) e no web (simulação client-side).
- Regras de negócio documentadas via testes.
- Facilita auditoria de cálculos financeiros.

### 5. Autenticação Simples (Single User)

**Decisão:** Login individual sem cadastro público.

**Implementação planejada:**
- Better Auth se compatível com Workers/D1.
- Alternativa: JWT assinado com secret no Workers KV/env var.
- Cookies HttpOnly + Secure + SameSite=Strict.
- Rate limiting no login via Workers KV (contador temporário).

**Justificativa:**
- Usuária única = complexidade mínima.
- Sem serviço externo pago (Auth0, Clerk, etc.).
- Sessão persistente sem dependência de email/SMS.

### 6. PWA Mobile-First

**Decisão:** React + Vite + vite-plugin-pwa.

**Justificativa:**
- Instalável no Android sem Play Store.
- Funciona offline (cache de assets via Workbox).
- Navegação inferior padrão mobile.
- Touch targets ≥ 44px.
- Safe-area-inset para notch/home indicator.

### 7. Migrations Versionadas

**Decisão:** Arquivos SQL numerados em `migrations/`.

**Justificativa:**
- D1 suporta execução direta de SQL.
- Versionamento explícito (0001_, 0002_...).
- Rollback manual possível (backup antes de migrar).
- Sem ORM pesado = controle total do schema.

### 8. Histórico Imutável

**Decisão:** Tabelas separadas para histórico (`*_price_history`, `cost_snapshots`).

**Justificativa:**
- Snapshots são imutáveis após criação.
- Atualização de ingrediente recalcula custos atuais, mas preserva precificações passadas.
- Auditoria completa sem complexidade temporal.
- Exclusão lógica (`deleted_at`) nas entidades principais.

## Estrutura de Pacotes

```
packages/
├── core/           # Motor financeiro puro
│   ├── pricing.ts  # Funções de cálculo
│   └── *.test.ts   # Testes unitários
└── contracts/      # Schemas Zod compartilhados
    └── schemas.ts  # Validações e tipos

apps/
├── web/            # Frontend React + PWA
│   ├── src/
│   │   ├── components/  # UI reutilizável
│   │   ├── pages/       # Telas
│   │   ├── hooks/       # Lógica de estado
│   │   └── services/    # Chamadas à API
│   └── public/          # Assets estáticos
└── worker/         # Backend Cloudflare Workers
    ├── src/
    │   ├── routes/      # Handlers HTTP
    │   ├── repositories/# Acesso a dados
    │   └── services/    # Lógica de negócio
    └── wrangler.toml    # Configuração Cloudflare
```

## Fluxo de Dados

### Cadastro de Ingrediente
```
Web Form → Zod Validation → POST /api/ingredients → Worker Service → D1 INSERT
                                                                    ↓
                                                    ingredient_price_history INSERT
```

### Cálculo de Preço
```
Web Simulator → @doce-certo/core (client-side preview)
              → POST /api/pricing/calculate → Worker → @doce-certo/core → Response
```

### Backup Automático
```
Cron Trigger (semanal) → Worker → SELECT * FROM all tables → JSON → R2 PUT
                                                              ↓
                                              backup_metadata INSERT
```

## Segurança

- **Secrets:** Apenas via `wrangler secret put` ou `.dev.vars` local.
- **CORS:** Whitelist de origens conhecidas.
- **Input Validation:** Zod em todas as rotas de entrada.
- **SQL Injection:** Prepared statements do D1 (nunca concatenação).
- **XSS:** React escapa por padrão; CSP headers no Worker.
- **Rate Limiting:** KV-based counter para login attempts.

## Riscos e Mitigações

| Risco | Mitigação |
|-------|-----------|
| Exceder cota gratuita D1 | Monitoramento via dashboard; cache agressivo no Worker |
| Better Auth incompatível | Fallback para JWT customizado (já documentado) |
| R2 cobrar por excesso | Limite de 12 backups semanais; compressão gzip |
| Perda de dados | Exportação JSON manual sempre disponível |
| Offline incompleto | Sync queue para writes pendentes |

## Referências

- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [Cloudflare D1 Docs](https://developers.cloudflare.com/d1/)
- [Better Auth Docs](https://www.better-auth.com/)
- [Decimal.js Docs](https://mikemcl.github.io/decimal.js/)
- [PWA Best Practices](https://web.dev/progressive-web-apps/)