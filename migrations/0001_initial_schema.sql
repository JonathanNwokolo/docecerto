-- Doce Certo — Initial Schema Migration
-- Cloudflare D1 (SQLite)

-- Users table (single user system)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Ingredients
CREATE TABLE IF NOT EXISTS ingredients (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('raw_material', 'packaging')),
  purchase_price_cents INTEGER NOT NULL CHECK (purchase_price_cents >= 0),
  purchase_quantity REAL NOT NULL CHECK (purchase_quantity > 0),
  purchase_unit TEXT NOT NULL CHECK (purchase_unit IN ('kg', 'g', 'L', 'ml', 'un')),
  reference_unit TEXT NOT NULL CHECK (reference_unit IN ('kg', 'g', 'L', 'ml', 'un')),
  loss_percentage REAL NOT NULL DEFAULT 0 CHECK (loss_percentage >= 0 AND loss_percentage < 1),
  last_purchase_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_ingredients_user_id ON ingredients(user_id);
CREATE INDEX IF NOT EXISTS idx_ingredients_category ON ingredients(category);
CREATE INDEX IF NOT EXISTS idx_ingredients_type ON ingredients(type);

-- Ingredient price history
CREATE TABLE IF NOT EXISTS ingredient_price_history (
  id TEXT PRIMARY KEY,
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
  source TEXT DEFAULT 'manual'
);

CREATE INDEX IF NOT EXISTS idx_ingredient_price_history_ingredient_id ON ingredient_price_history(ingredient_id);

-- Recipes
CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  category TEXT,
  description TEXT,
  yield_amount REAL NOT NULL CHECK (yield_amount > 0),
  yield_unit TEXT NOT NULL,
  prep_time_minutes INTEGER,
  labor_hours REAL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_recipes_user_id ON recipes(user_id);
CREATE INDEX IF NOT EXISTS idx_recipes_category ON recipes(category);

-- Recipe ingredients
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL REFERENCES recipes(id),
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_recipe_id ON recipe_ingredients(recipe_id);
CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_ingredient_id ON recipe_ingredients(ingredient_id);

-- Recipe components (sub-recipes)
CREATE TABLE IF NOT EXISTS recipe_components (
  id TEXT PRIMARY KEY,
  parent_recipe_id TEXT NOT NULL REFERENCES recipes(id),
  child_recipe_id TEXT NOT NULL REFERENCES recipes(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  CHECK (parent_recipe_id != child_recipe_id)
);

CREATE INDEX IF NOT EXISTS idx_recipe_components_parent ON recipe_components(parent_recipe_id);
CREATE INDEX IF NOT EXISTS idx_recipe_components_child ON recipe_components(child_recipe_id);

-- Products
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  category TEXT,
  description TEXT,
  image_url TEXT,
  pricing_method TEXT NOT NULL DEFAULT 'markup' CHECK (pricing_method IN ('markup', 'margin')),
  markup_percentage REAL,
  margin_percentage REAL,
  sale_price_cents INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

-- Product components
CREATE TABLE IF NOT EXISTS product_components (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  recipe_id TEXT REFERENCES recipes(id),
  ingredient_id TEXT REFERENCES ingredients(id),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  component_type TEXT NOT NULL CHECK (component_type IN ('recipe', 'ingredient', 'packaging'))
);

CREATE INDEX IF NOT EXISTS idx_product_components_product_id ON product_components(product_id);

-- Pricing settings
CREATE TABLE IF NOT EXISTS pricing_settings (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id),
  hourly_rate_cents INTEGER NOT NULL DEFAULT 0 CHECK (hourly_rate_cents >= 0),
  monthly_fixed_costs_cents INTEGER NOT NULL DEFAULT 0 CHECK (monthly_fixed_costs_cents >= 0),
  productive_hours_monthly REAL NOT NULL DEFAULT 160 CHECK (productive_hours_monthly > 0),
  default_markup REAL NOT NULL DEFAULT 0.5 CHECK (default_markup >= 0),
  default_margin REAL NOT NULL DEFAULT 0.3 CHECK (default_margin >= 0 AND default_margin < 1),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sales fees
CREATE TABLE IF NOT EXISTS sales_fees (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  percentage REAL NOT NULL CHECK (percentage >= 0 AND percentage < 1),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sales_fees_user_id ON sales_fees(user_id);

-- Product price history
CREATE TABLE IF NOT EXISTS product_price_history (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  sale_price_cents INTEGER NOT NULL,
  cost_cents INTEGER NOT NULL,
  markup_percentage REAL,
  margin_percentage REAL,
  fees_applied TEXT,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_product_price_history_product_id ON product_price_history(product_id);

-- Cost snapshots (immutable)
CREATE TABLE IF NOT EXISTS cost_snapshots (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  total_cost_cents INTEGER NOT NULL,
  breakdown_json TEXT NOT NULL,
  snapshot_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cost_snapshots_product_id ON cost_snapshots(product_id);

-- Backup metadata
CREATE TABLE IF NOT EXISTS backup_metadata (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  record_count INTEGER,
  checksum TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  type TEXT NOT NULL CHECK (type IN ('auto', 'manual'))
);