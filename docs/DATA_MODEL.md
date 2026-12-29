# Doce Certo — Modelo de Dados

## Convenções

- IDs: UUID v4 (texto).
- Timestamps: ISO 8601 em UTC (`created_at`, `updated_at`).
- Valores monetários: INTEGER em centavos.
- Quantidades: REAL com precisão decimal.
- Exclusão lógica: campo `deleted_at` quando aplicável.
- Todas as tabelas possuem `created_at` e `updated_at`.

---

## Tabelas

### users

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| email | TEXT UNIQUE NOT NULL | |
| password_hash | TEXT NOT NULL | bcrypt/argon2 |
| name | TEXT | Opcional |
| created_at | TEXT NOT NULL | ISO 8601 |
| updated_at | TEXT NOT NULL | ISO 8601 |

Usuária única. Cadastro público desabilitado.

---

### ingredients

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| user_id | TEXT FK NOT NULL | → users.id |
| name | TEXT NOT NULL | |
| category | TEXT NOT NULL | ex: "farinha", "chocolate", "embalagem" |
| type | TEXT NOT NULL | "raw_material" \| "packaging" |
| purchase_price_cents | INTEGER NOT NULL | Preço da última compra |
| purchase_quantity | REAL NOT NULL | Quantidade comprada |
| purchase_unit | TEXT NOT NULL | "kg", "g", "L", "ml", "un" |
| reference_unit | TEXT NOT NULL | Unidade de uso nas receitas |
| loss_percentage | REAL DEFAULT 0 | 0 a 1 (exclusivo) |
| last_purchase_date | TEXT | ISO 8601 |
| notes | TEXT | Opcional |
| created_at | TEXT NOT NULL | |
| updated_at | TEXT NOT NULL | |
| deleted_at | TEXT | Exclusão lógica |

Índices: `user_id`, `category`, `type`.

---

### ingredient_price_history

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| ingredient_id | TEXT FK NOT NULL | → ingredients.id |
| price_cents | INTEGER NOT NULL | Preço registrado |
| quantity | REAL NOT NULL | Quantidade da compra |
| unit | TEXT NOT NULL | Unidade |
| recorded_at | TEXT NOT NULL | Quando foi registrado |
| source | TEXT | "manual", "import" |

Preserva histórico mesmo após atualização do ingrediente.

---

### recipes

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| user_id | TEXT FK NOT NULL | → users.id |
| name | TEXT NOT NULL | |
| category | TEXT | ex: "massa", "recheio", "cobertura" |
| description | TEXT | |
| yield_amount | REAL NOT NULL | Rendimento numérico |
| yield_unit | TEXT NOT NULL | "un", "g", "ml", "porções" |
| prep_time_minutes | INTEGER | Tempo de preparo |
| labor_hours | REAL | Horas de mão de obra |
| misc_percentage | REAL | Gastos miúdos sobre o custo dos ingredientes (0 a 1) |
| notes | TEXT | |
| created_at | TEXT NOT NULL | |
| updated_at | TEXT NOT NULL | |
| deleted_at | TEXT | |

Índices: `user_id`, `category`.

---

### recipe_ingredients

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| recipe_id | TEXT FK NOT NULL | → recipes.id |
| ingredient_id | TEXT FK NOT NULL | → ingredients.id |
| quantity | REAL NOT NULL | Quantidade na unidade de referência |
| unit | TEXT NOT NULL | Unidade de uso |
| notes | TEXT | |

Vincula ingredientes a receitas.

---

### recipe_components

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| parent_recipe_id | TEXT FK NOT NULL | → recipes.id |
| child_recipe_id | TEXT FK NOT NULL | → recipes.id |
| quantity | REAL NOT NULL | Quanto da sub-receita é usada |
| unit | TEXT NOT NULL | Unidade |
| sort_order | INTEGER DEFAULT 0 | Ordem de montagem |

Permite receitas compostas (massa + recheio + cobertura).
**Validação:** impedir referências circulares.

---

### products

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| user_id | TEXT FK NOT NULL | → users.id |
| name | TEXT NOT NULL | |
| category | TEXT | ex: "bolo", "brigadeiro", "brownie" |
| description | TEXT | |
| image_url | TEXT | Opcional |
| pricing_method | TEXT NOT NULL | "markup" \| "margin" |
| markup_percentage | REAL | Percentual de markup (0 a N) |
| margin_percentage | REAL | Percentual de margem (0 a 1 exclusivo) |
| sale_price_cents | INTEGER | Preço de venda atual |
| created_at | TEXT NOT NULL | |
| updated_at | TEXT NOT NULL | |
| deleted_at | TEXT | |

Índices: `user_id`, `category`.

---

### product_components

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| product_id | TEXT FK NOT NULL | → products.id |
| recipe_id | TEXT FK | → recipes.id (opcional) |
| ingredient_id | TEXT FK | → ingredients.id (para embalagem direta) |
| quantity | REAL NOT NULL | Quantidade usada |
| unit | TEXT NOT NULL | Unidade |
| component_type | TEXT NOT NULL | "recipe" \| "ingredient" \| "packaging" |

Um produto pode ser composto por receitas, ingredientes diretos e embalagens.

---

### pricing_settings

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| user_id | TEXT FK NOT NULL | → users.id |
| hourly_rate_cents | INTEGER | Valor da hora de trabalho |
| monthly_fixed_costs_cents | INTEGER | Soma das despesas fixas |
| productive_hours_monthly | REAL | Horas produtivas no mês |
| default_markup | REAL | Markup padrão |
| default_margin | REAL | Margem padrão |
| updated_at | TEXT NOT NULL | |

Configurações globais de precificação da usuária.

---

### sales_fees

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| user_id | TEXT FK NOT NULL | → users.id |
| name | TEXT NOT NULL | ex: "Maquininha", "iFood" |
| percentage | REAL NOT NULL | 0 a 1 (exclusivo) |
| active | INTEGER DEFAULT 1 | Booleano |
| created_at | TEXT NOT NULL | |
| updated_at | TEXT NOT NULL | |

Taxas variáveis aplicadas na precificação.

---

### product_price_history

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| product_id | TEXT FK NOT NULL | → products.id |
| sale_price_cents | INTEGER NOT NULL | |
| cost_cents | INTEGER NOT NULL | Custo no momento |
| markup_percentage | REAL | |
| margin_percentage | REAL | |
| fees_applied | TEXT | JSON das taxas usadas |
| recorded_at | TEXT NOT NULL | |

Histórico de preços de venda do produto.

---

### cost_snapshots

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| product_id | TEXT FK NOT NULL | → products.id |
| total_cost_cents | INTEGER NOT NULL | |
| breakdown_json | TEXT NOT NULL | Detalhamento do custo |
| snapshot_at | TEXT NOT NULL | Momento do cálculo |

Snapshot imutável do custo calculado em um ponto no tempo.

---

### backup_metadata

| Coluna | Tipo | Notas |
|--------|------|-------|
| id | TEXT PK | UUID |
| filename | TEXT NOT NULL | Nome do arquivo no R2 |
| size_bytes | INTEGER NOT NULL | |
| record_count | INTEGER | Total de registros |
| checksum | TEXT | SHA-256 para integridade |
| created_at | TEXT NOT NULL | |
| type | TEXT NOT NULL | "auto" \| "manual" |

Rastreia backups realizados.

---

## Relacionamentos

```
users 1──N ingredients
users 1──N recipes
users 1──N products
users 1──1 pricing_settings
users 1──N sales_fees

ingredients 1──N ingredient_price_history
ingredients 1──N recipe_ingredients

recipes 1──N recipe_ingredients
recipes 1──N recipe_components (parent)
recipes 1──N recipe_components (child)
recipes 1──N product_components

products 1──N product_components
products 1──N product_price_history
products 1──N cost_snapshots
```

---

## Decisões

1. **Centavos inteiros** para evitar erros de ponto flutuante em comparações e somas.
2. **UUID** em vez de auto-increment para segurança e portabilidade.
3. **Exclusão lógica** em entidades principais para preservar histórico.
4. **Snapshots imutáveis** garantem que precificações passadas não sejam alteradas.
5. **JSON para breakdown** permite flexibilidade sem perder estrutura relacional.
6. **Tabelas separadas para histórico** mantêm a tabela principal leve.