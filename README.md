<div align="center">

<img src="apps/web/public/pwa-192x192.png" width="96" alt="Doce Certo" />

# Doce Certo

**Precifique com clareza. Venda com lucro.**

Calculadora de custos e preço de venda para confeiteiros: informe o que usou e quanto pagou,
escolha sua porcentagem de lucro e veja na hora o preço certo e quanto vai ganhar.

[**Acessar o app →**](https://docecerto-rouge.vercel.app)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-API-E36002?logo=hono&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-CSS-06B6D4?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instalável-5A0FC8?logo=pwa&logoColor=white)

</div>

---

## O problema

Muitos confeiteiros definem preço "no olho" ou copiando a concorrência e acabam vendendo
com margem baixa — ou no prejuízo — sem perceber. Calcular o custo real exige converter
embalagens (1 kg, lata de 395 g), ratear o que foi usado de cada item, somar embalagem,
gás e tempo, e ainda considerar a taxa da maquininha.

O **Doce Certo** faz essa conta por você e mostra o resultado de forma direta.

## Telas

<table>
  <tr>
    <td width="66%"><img src="docs/screenshots/calculo-rapido.png" alt="Cálculo de preço" /></td>
    <td><img src="docs/screenshots/mobile-calculo.png" alt="Cálculo rápido no celular" /></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/produtos.png" alt="Produtos e simulador de preço" /></td>
  </tr>
</table>

## Funcionalidades

- **Cálculo como tela inicial** — modelos prontos (brigadeiro, bolo de pote, brownie, bolo de
  festa) ou do zero. O app sugere a embalagem comum de cada ingrediente e lembra os preços já
  usados; dá para dizer "usei tudo", "metade" ou medir em xícara e colher.
- **Trabalho e gastos miúdos com um toque** — tempo de preparo e uma estimativa editável para
  gás, luz, plástico e etiqueta, sempre visíveis na conta.
- **Preço novo, doces avisados** — quando um ingrediente sobe, o app lista os doces afetados e
  oferece um preço atualizado.
- **Simulador de preço** — lucro sobre o custo (markup) ou margem na venda, com tabela
  comparativa de porcentagens, taxa de venda e alerta de preço abaixo do ponto de equilíbrio.
- **Ingredientes, receitas e produtos** — histórico de preços, perda, sub-receitas (com
  bloqueio de referência circular), mão de obra e rateio de custos fixos.
- **Multiusuário** — cada conta enxerga apenas os próprios dados.
- **Backup** — exportação e restauração completas em JSON.
- **PWA** — instalável no celular, interface pensada primeiro para mobile.

## Arquitetura

Monorepo `pnpm` com regras de negócio isoladas da interface e da API:

```
apps/
  web/        React + Vite + Tailwind (PWA) — hospedado na Vercel
  worker/     API REST em Hono sobre Cloudflare Workers + banco D1 (SQLite)
packages/
  core/       Motor financeiro puro (decimal.js): conversões, custos, markup, margem, taxas
  contracts/  Schemas Zod compartilhados entre front e API
migrations/   SQL versionado do D1
docs/         PRD, arquitetura, modelo de dados e regras de cálculo
```

```mermaid
flowchart LR
  U[Navegador / PWA] -->|/api/* mesmo domínio| V[Vercel]
  V -->|rewrite| W[Cloudflare Worker · Hono]
  W --> D[(D1 · SQLite)]
  W -.usa.-> C[packages/core]
  U -.usa.-> C
```

**Decisões que valem destacar**

- **Dinheiro em centavos inteiros** e cálculos com `decimal.js` — sem erros de ponto flutuante.
- **Mesmas fórmulas no front e na API** via `@doce-certo/core`: o preço exibido no simulador é
  exatamente o que o servidor calcula.
- **Validação única com Zod** em `@doce-certo/contracts`, reaproveitada pelos dois lados.
- **Autenticação própria**: senha com PBKDF2 (Web Crypto) e sessão assinada em cookie
  `HttpOnly` + `Secure`. A API é servida pelo mesmo domínio do front (rewrite da Vercel),
  então o cookie é first-party e funciona também no Safari/iPhone. Com "Manter conectado", a
  sessão dura 30 dias a partir do último uso; sem ele, termina ao fechar o navegador.
- **Isolamento por usuário** em todas as consultas, coberto por teste de integração.
- **Custo zero de infraestrutura** — tudo roda nos planos gratuitos da Cloudflare e da Vercel.

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/CALCULATION_RULES.md](docs/CALCULATION_RULES.md) e [docs/DATA_MODEL.md](docs/DATA_MODEL.md).

## Rodando localmente

Pré-requisitos: Node.js 20+ e pnpm 9+.

```bash
pnpm install

# segredo local da sessão (arquivo não versionado)
cp apps/worker/.dev.vars.example apps/worker/.dev.vars

# cria as tabelas no D1 local
pnpm db:migrate:local

# em dois terminais
pnpm dev:api   # http://localhost:8789
pnpm dev:web   # http://localhost:5173
```

Abra http://localhost:5173 e crie uma conta.

## Testes

```bash
pnpm test
```

- `packages/core` — fórmulas financeiras (markup, margem, taxas, ponto de equilíbrio, conversões).
- `apps/worker` — testes de integração da API com SQLite em memória: autenticação, isolamento
  entre contas, ingredientes, receitas, produtos, precificação, relatórios e backup.
- `apps/web` — formatação monetária e o motor do cálculo rápido.

## Deploy

Passo a passo em [docs/DEPLOY.md](docs/DEPLOY.md) (Cloudflare Workers + D1 para a API, Vercel para o front).

## Autor

Feito por **Jonathan Nwokolo** — [GitHub](https://github.com/JonathanNwokolo)
