# Doce Certo — Guia de Deploy

Arquitetura de produção (cotas gratuitas):

- **API:** Cloudflare Workers + D1 (`apps/worker`)
- **Frontend PWA:** Vercel (`apps/web`) — produção atual: `https://docecerto-rouge.vercel.app`

O app é **multiusuário**: qualquer pessoa pode criar sua conta, e os dados de cada conta ficam isolados.

## Pré-requisitos

```bash
pnpm install
pnpm --filter worker exec wrangler login
```

---

## 1. Criar e migrar o banco D1 (uma vez)

```bash
pnpm --filter worker exec wrangler d1 create doce-certo-db
```

Copie o `database_id` retornado para `apps/worker/wrangler.toml` (substituindo `local-doce-certo-db`).

```bash
pnpm --filter worker db:migrate:remote
```

---

## 2. Segredo e deploy da API

```bash
# Gere uma chave forte (ex.: openssl rand -base64 48) e cole quando pedir
pnpm --filter worker exec wrangler secret put AUTH_SECRET
```

Confira em `apps/worker/wrangler.toml`:

```toml
[vars]
ENVIRONMENT = "production"
ALLOWED_ORIGIN = "https://docecerto-rouge.vercel.app"   # domínio(s) do front, separados por vírgula
```

```bash
pnpm --filter worker deploy
```

Anote a URL publicada (ex.: `https://doce-certo-worker.<seu-subdominio>.workers.dev`).

---

## 3. Frontend na Vercel

Projeto Vercel com **Root Directory** `apps/web` e:

- **Build command:** `pnpm build`
- **Output directory:** `dist`
- **Variável de ambiente:** `VITE_API_BASE_URL=https://doce-certo-worker.<seu-subdominio>.workers.dev`

Faça um novo deploy após definir a variável (ela é embutida no build).

> **Atenção (iPhone/Safari):** front (`vercel.app`) e API (`workers.dev`) em domínios diferentes usam cookie
> de terceiros (`SameSite=None`), que o Safari bloqueia. Para funcionar em iPhone, sirva a API no mesmo domínio:
> use um domínio próprio (ex.: `app.seudominio.com` + `api.seudominio.com`) ou um rewrite `/api/*` na Vercel
> apontando para o Worker e deixe `VITE_API_BASE_URL` vazio.

---

## 4. Primeiro acesso

1. Abra a URL do PWA no celular e use **"Adicionar à tela inicial"**.
2. Toque em **Criar conta**, informe nome, e-mail e senha (mínimo 8 caracteres).
3. Cada pessoa cria a própria conta; ninguém vê os dados de outra conta.

---

## 5. Backup

**Relatórios → Backup e restauração (JSON) → Exportar JSON** regularmente.
