# Doce Certo — Roadmap de Implementação

## Status Atual: v1.0 Completa

- [x] **Fundação** — Monorepo pnpm, schema SQL D1, motor financeiro `@doce-certo/core` e contratos Zod `@doce-certo/contracts`.
- [x] **Etapa 1 — Ingredientes** — CRUD completo, conversão de unidades (`kg/g`, `L/ml`), perda, histórico de preços e tela mobile-first.
- [x] **Etapa 2 — Receitas e Custos** — Receitas compostas com sub-receitas, bloqueio de referência circular, mão de obra, rateio de despesas fixas e taxas de venda.
- [x] **Etapa 3 — Produtos e Precificação** — Composição de produtos, simulador de markup/margem com taxas, alerta de ponto de equilíbrio e snapshots imutáveis.
- [x] **Etapa 4 — Dashboard, Relatórios e Backup** — Indicadores reais, ranking de rentabilidade, histórico de variações e exportação/restauração em JSON.
- [x] **Etapa 5 — Autenticação, PWA e Deploy** — Login multiusuário (dados isolados) com PBKDF2 + cookie `HttpOnly`/`SameSite=Strict`, ícones PWA, SPA `_redirects` e [guia de deploy](DEPLOY.md).

## Ideias para v2 (Futuro)

- Backup semanal automático via Cron Trigger + Cloudflare R2.
- Fila de sincronização offline para edições sem internet.
- Gráficos de evolução de margem por produto.
