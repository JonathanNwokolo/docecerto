# Doce Certo — Product Requirements Document

## Identidade

- **Nome:** Doce Certo
- **Frase:** "Precifique com clareza. Venda com lucro."
- **Público:** Confeiteira individual (usuária única)
- **Dispositivo principal:** Smartphone Android
- **Formato:** PWA responsiva e instalável
- **Idioma:** pt-BR
- **Moeda:** BRL

## Objetivo

Permitir que a usuária cadastre ingredientes, crie receitas, defina produtos e precifique com base em custos reais, markup/margem e taxas de venda, visualizando lucro e rentabilidade sem precisar entender fórmulas financeiras.

## Requisitos Não Negociáveis

1. **Gratuidade integral** — sem serviços pagos, apenas cotas gratuitas do Cloudflare (Workers, D1, R2).
2. **Persistência permanente** — sem TTL, exclusão automática ou limpeza por inatividade.
3. **Backup e restauração** — exportação JSON manual, backup semanal automático (se gratuito), retenção de 12 cópias.

## Módulos Funcionais

| # | Módulo | Descrição |
|---|--------|-----------|
| 01 | Dashboard | Visão geral com atalhos e indicadores |
| 02 | Ingredientes | CRUD, conversões, histórico de preços |
| 03 | Receitas | Composições reutilizáveis, rendimento |
| 04 | Produtos | Apresentações comerciais vinculadas a receitas |
| 05 | Precificação | Motor financeiro (markup, margem, taxas) |
| 06 | Custos Adicionais | Mão de obra, fixos, outros diretos |
| 07 | Relatórios | Custo, lucro, evolução, histórico |

## Fora do Escopo (v1)

Controle de estoque físico, gestão de clientes/encomendas/entregas, NF-e, WhatsApp, IA, multiempresa, assinaturas.

## Stack Tecnológica

- **Frontend:** React + Vite + TypeScript (strict) + Tailwind CSS + PWA
- **Backend:** Cloudflare Workers + Hono + TypeScript + Zod
- **Banco:** Cloudflare D1 (SQLite) + migrations versionadas
- **Backups:** Cloudflare R2 (condicionado à gratuidade) + exportação JSON
- **Dev:** pnpm + Vitest + React Testing Library + Playwright + Wrangler

## Autenticação

Usuária única, login individual, cadastro público desabilitado, sessões seguras (HttpOnly, Secure, SameSite), Better Auth se compatível com Workers/D1.

## UX Diretrizes

Mobile-first, botões grandes, formulários curtos, navegação inferior, valores em reais, feedback visual, confirmações, estados vazios explicativos, paleta creme/caramelo/verde sálvia.