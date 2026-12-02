# Doce Certo — Guia de Deploy (Cloudflare Free Tier)

Este guia coloca o **Doce Certo** no ar usando 100% cotas gratuitas da Cloudflare (**Workers + D1 + Pages**).

## Pré-requisitos

1. Conta gratuita na [Cloudflare](https://dash.cloudflare.com/).
2. Autenticação local do Wrangler:
   ```bash
   npx wrangler login
   ```

---

## 1. Criar e migrar o banco D1

```bash
# Criar banco D1 de produção
npx wrangler d1 create doce-certo-db
```

Copie o `database_id` retornado e atualize em `apps/worker/wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "doce-certo-db"
database_id = "<SEU_DATABASE_ID>"
migrations_dir = "../../migrations"
```

Execute a migration inicial no banco remoto:

```bash
pnpm --filter worker exec wrangler d1 execute doce-certo-db --remote --file=../../migrations/0001_initial_schema.sql
```

---

## 2. Configurar segredos e subir o Worker (API)

Gere uma chave aleatória forte para assinar as sessões (`AUTH_SECRET`):

```bash
pnpm --filter worker exec wrangler secret put AUTH_SECRET
```

Em `apps/worker/wrangler.toml`, adicione as variáveis de produção (ou configure no painel da Cloudflare):

```toml
[vars]
ENVIRONMENT = "production"
ALLOWED_ORIGIN = "https://doce-certo.pages.dev"
```

Faça o deploy do Worker:

```bash
pnpm --filter worker deploy
```

Anote a URL publicada (ex.: `https://doce-certo-worker.<seu-subdominio>.workers.dev`).

---

## 3. Build e Deploy do Frontend PWA (Cloudflare Pages)

No painel da **Cloudflare Pages** (ou via Wrangler):
- **Build command:** `pnpm --filter web build`
- **Build output directory:** `apps/web/dist`
- **Variável de ambiente:** `VITE_API_BASE_URL=https://doce-certo-worker.<seu-subdominio>.workers.dev`

Ou via CLI:

```bash
VITE_API_BASE_URL=https://doce-certo-worker.<seu-subdominio>.workers.dev pnpm --filter web build
npx wrangler pages deploy apps/web/dist --project-name=doce-certo
```

---

## 4. Primeiro acesso (Configuração da Proprietária)

1. Abra a URL do PWA no celular Android e toque em **"Adicionar à tela inicial"** para instalar o app.
2. Na primeira abertura em produção, o app exibirá a tela **Criar conta e entrar**.
3. Cadastre seu nome, e-mail e uma senha forte (mínimo 8 caracteres).
4. Após esse passo, o cadastro público é **bloqueado automaticamente** e todas as rotas passam a exigir seu login com cookie `HttpOnly` + `Secure` + `SameSite=Strict`.

---

## 5. Backup periódico

Acesse a aba **Relatórios → Backup e restauração (JSON)** e toque em **Exportar JSON** regularmente para manter uma cópia local dos seus dados.
