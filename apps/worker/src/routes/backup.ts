import { Hono } from 'hono';
import { z } from 'zod';
import type { AppVariables, Env } from '../index.js';

const backup = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const restoreSchema = z.object({
  version: z.string().min(1),
  exported_at: z.string().optional(),
  data: z.object({
    ingredients: z.array(z.record(z.unknown())).default([]),
    ingredient_price_history: z.array(z.record(z.unknown())).default([]),
    recipes: z.array(z.record(z.unknown())).default([]),
    recipe_ingredients: z.array(z.record(z.unknown())).default([]),
    recipe_components: z.array(z.record(z.unknown())).default([]),
    products: z.array(z.record(z.unknown())).default([]),
    product_components: z.array(z.record(z.unknown())).default([]),
    pricing_settings: z.array(z.record(z.unknown())).default([]),
    sales_fees: z.array(z.record(z.unknown())).default([]),
    product_price_history: z.array(z.record(z.unknown())).default([]),
    cost_snapshots: z.array(z.record(z.unknown())).default([]),
    sales: z.array(z.record(z.unknown())).default([]),
  }),
});

backup.get('/export', async (c) => {
  const db = c.env.DB;
  const userId = c.get('userId');
  const [
    ingredients,
    ingredientPriceHistory,
    recipes,
    recipeIngredients,
    recipeComponents,
    products,
    productComponents,
    pricingSettings,
    salesFees,
    productPriceHistory,
    costSnapshots,
    salesRows,
  ] = await Promise.all([
    db.prepare(`SELECT * FROM ingredients WHERE user_id = ?`).bind(userId).all(),
    db
      .prepare(
        `SELECT h.* FROM ingredient_price_history h
         INNER JOIN ingredients i ON i.id = h.ingredient_id
         WHERE i.user_id = ?`
      )
      .bind(userId)
      .all(),
    db.prepare(`SELECT * FROM recipes WHERE user_id = ?`).bind(userId).all(),
    db
      .prepare(
        `SELECT ri.* FROM recipe_ingredients ri
         INNER JOIN recipes r ON r.id = ri.recipe_id
         WHERE r.user_id = ?`
      )
      .bind(userId)
      .all(),
    db
      .prepare(
        `SELECT rc.* FROM recipe_components rc
         INNER JOIN recipes r ON r.id = rc.parent_recipe_id
         WHERE r.user_id = ?`
      )
      .bind(userId)
      .all(),
    db.prepare(`SELECT * FROM products WHERE user_id = ?`).bind(userId).all(),
    db
      .prepare(
        `SELECT pc.* FROM product_components pc
         INNER JOIN products p ON p.id = pc.product_id
         WHERE p.user_id = ?`
      )
      .bind(userId)
      .all(),
    db.prepare(`SELECT * FROM pricing_settings WHERE user_id = ?`).bind(userId).all(),
    db.prepare(`SELECT * FROM sales_fees WHERE user_id = ?`).bind(userId).all(),
    db
      .prepare(
        `SELECT pph.* FROM product_price_history pph
         INNER JOIN products p ON p.id = pph.product_id
         WHERE p.user_id = ?`
      )
      .bind(userId)
      .all(),
    db
      .prepare(
        `SELECT cs.* FROM cost_snapshots cs
         INNER JOIN products p ON p.id = cs.product_id
         WHERE p.user_id = ?`
      )
      .bind(userId)
      .all(),
    db.prepare(`SELECT * FROM sales WHERE user_id = ?`).bind(userId).all(),
  ]);

  const exportedAt = new Date().toISOString();
  const payload = {
    version: '1.0',
    exported_at: exportedAt,
    data: {
      ingredients: ingredients.results ?? [],
      ingredient_price_history: ingredientPriceHistory.results ?? [],
      recipes: recipes.results ?? [],
      recipe_ingredients: recipeIngredients.results ?? [],
      recipe_components: recipeComponents.results ?? [],
      products: products.results ?? [],
      product_components: productComponents.results ?? [],
      pricing_settings: pricingSettings.results ?? [],
      sales_fees: salesFees.results ?? [],
      product_price_history: productPriceHistory.results ?? [],
      cost_snapshots: costSnapshots.results ?? [],
      sales: salesRows.results ?? [],
    },
  };

  const serialized = JSON.stringify(payload);
  const recordCount = Object.values(payload.data).reduce((acc, arr) => acc + arr.length, 0);
  const filename = `doce-certo-backup-${exportedAt.slice(0, 10)}.json`;

  await db
    .prepare(
      `INSERT INTO backup_metadata (id, filename, size_bytes, record_count, checksum, created_at, type)
       VALUES (?, ?, ?, ?, ?, ?, 'manual')`
    )
    .bind(crypto.randomUUID(), filename, serialized.length, recordCount, null, exportedAt)
    .run();

  return c.json(payload);
});

backup.post('/restore', async (c) => {
  const body = await c.req.json();
  const parsed = restoreSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Arquivo de backup inválido', details: parsed.error.flatten() }, 400);
  }

  const db = c.env.DB;
  const userId = c.get('userId');
  const d = parsed.data.data;

  // Clear existing user data respecting foreign keys
  await db
    .prepare(
      `DELETE FROM cost_snapshots WHERE product_id IN (SELECT id FROM products WHERE user_id = ?)`
    )
    .bind(userId)
    .run();
  await db
    .prepare(
      `DELETE FROM product_price_history WHERE product_id IN (SELECT id FROM products WHERE user_id = ?)`
    )
    .bind(userId)
    .run();
  await db
    .prepare(
      `DELETE FROM product_components WHERE product_id IN (SELECT id FROM products WHERE user_id = ?)`
    )
    .bind(userId)
    .run();
  await db.prepare(`DELETE FROM products WHERE user_id = ?`).bind(userId).run();

  await db
    .prepare(
      `DELETE FROM recipe_components WHERE parent_recipe_id IN (SELECT id FROM recipes WHERE user_id = ?)`
    )
    .bind(userId)
    .run();
  await db
    .prepare(
      `DELETE FROM recipe_ingredients WHERE recipe_id IN (SELECT id FROM recipes WHERE user_id = ?)`
    )
    .bind(userId)
    .run();
  await db.prepare(`DELETE FROM recipes WHERE user_id = ?`).bind(userId).run();

  await db
    .prepare(
      `DELETE FROM ingredient_price_history WHERE ingredient_id IN (SELECT id FROM ingredients WHERE user_id = ?)`
    )
    .bind(userId)
    .run();
  await db.prepare(`DELETE FROM ingredients WHERE user_id = ?`).bind(userId).run();
  await db.prepare(`DELETE FROM sales_fees WHERE user_id = ?`).bind(userId).run();
  await db.prepare(`DELETE FROM sales WHERE user_id = ?`).bind(userId).run();
  await db.prepare(`DELETE FROM pricing_settings WHERE user_id = ?`).bind(userId).run();

  // Re-insert in parent -> child order
  for (const row of d.pricing_settings) {
    await db
      .prepare(
        `INSERT INTO pricing_settings (id, user_id, hourly_rate_cents, monthly_fixed_costs_cents, productive_hours_monthly, default_markup, default_margin, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id ?? crypto.randomUUID(),
        userId,
        row.hourly_rate_cents ?? 0,
        row.monthly_fixed_costs_cents ?? 0,
        row.productive_hours_monthly ?? 160,
        row.default_markup ?? 0.5,
        row.default_margin ?? 0.3,
        row.updated_at ?? new Date().toISOString()
      )
      .run();
  }

  for (const row of d.sales_fees) {
    await db
      .prepare(
        `INSERT INTO sales_fees (id, user_id, name, percentage, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        userId,
        row.name,
        row.percentage,
        row.active ? 1 : 0,
        row.created_at ?? new Date().toISOString(),
        row.updated_at ?? new Date().toISOString()
      )
      .run();
  }

  for (const row of d.ingredients) {
    await db
      .prepare(
        `INSERT INTO ingredients (
          id, user_id, name, category, type, purchase_price_cents, purchase_quantity,
          purchase_unit, reference_unit, loss_percentage, last_purchase_date, notes,
          created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        userId,
        row.name,
        row.category,
        row.type,
        row.purchase_price_cents,
        row.purchase_quantity,
        row.purchase_unit,
        row.reference_unit,
        row.loss_percentage ?? 0,
        row.last_purchase_date ?? null,
        row.notes ?? null,
        row.created_at ?? new Date().toISOString(),
        row.updated_at ?? new Date().toISOString(),
        row.deleted_at ?? null
      )
      .run();
  }

  for (const row of d.ingredient_price_history) {
    await db
      .prepare(
        `INSERT INTO ingredient_price_history (id, ingredient_id, price_cents, quantity, unit, recorded_at, source)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.ingredient_id,
        row.price_cents,
        row.quantity,
        row.unit,
        row.recorded_at ?? new Date().toISOString(),
        row.source ?? 'import'
      )
      .run();
  }

  for (const row of d.recipes) {
    await db
      .prepare(
        `INSERT INTO recipes (
          id, user_id, name, category, description, yield_amount, yield_unit,
          prep_time_minutes, labor_hours, notes, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        userId,
        row.name,
        row.category ?? null,
        row.description ?? null,
        row.yield_amount,
        row.yield_unit,
        row.prep_time_minutes ?? null,
        row.labor_hours ?? null,
        row.notes ?? null,
        row.created_at ?? new Date().toISOString(),
        row.updated_at ?? new Date().toISOString(),
        row.deleted_at ?? null
      )
      .run();
  }

  for (const row of d.recipe_ingredients) {
    await db
      .prepare(
        `INSERT INTO recipe_ingredients (id, recipe_id, ingredient_id, quantity, unit, notes)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(row.id, row.recipe_id, row.ingredient_id, row.quantity, row.unit, row.notes ?? null)
      .run();
  }

  for (const row of d.recipe_components) {
    await db
      .prepare(
        `INSERT INTO recipe_components (id, parent_recipe_id, child_recipe_id, quantity, unit, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.parent_recipe_id,
        row.child_recipe_id,
        row.quantity,
        row.unit,
        row.sort_order ?? 0
      )
      .run();
  }

  for (const row of d.products) {
    await db
      .prepare(
        `INSERT INTO products (
          id, user_id, name, category, description, image_url, pricing_method,
          markup_percentage, margin_percentage, sale_price_cents, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        userId,
        row.name,
        row.category ?? null,
        row.description ?? null,
        row.image_url ?? null,
        row.pricing_method ?? 'markup',
        row.markup_percentage ?? null,
        row.margin_percentage ?? null,
        row.sale_price_cents ?? null,
        row.created_at ?? new Date().toISOString(),
        row.updated_at ?? new Date().toISOString(),
        row.deleted_at ?? null
      )
      .run();
  }

  for (const row of d.product_components) {
    await db
      .prepare(
        `INSERT INTO product_components (id, product_id, recipe_id, ingredient_id, quantity, unit, component_type)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.product_id,
        row.recipe_id ?? null,
        row.ingredient_id ?? null,
        row.quantity,
        row.unit,
        row.component_type
      )
      .run();
  }

  for (const row of d.product_price_history) {
    await db
      .prepare(
        `INSERT INTO product_price_history (id, product_id, sale_price_cents, cost_cents, markup_percentage, margin_percentage, fees_applied, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.product_id,
        row.sale_price_cents,
        row.cost_cents,
        row.markup_percentage ?? null,
        row.margin_percentage ?? null,
        row.fees_applied ?? null,
        row.recorded_at ?? new Date().toISOString()
      )
      .run();
  }

  for (const row of d.cost_snapshots) {
    await db
      .prepare(
        `INSERT INTO cost_snapshots (id, product_id, total_cost_cents, breakdown_json, snapshot_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.product_id,
        row.total_cost_cents,
        row.breakdown_json,
        row.snapshot_at ?? new Date().toISOString()
      )
      .run();
  }

  for (const row of d.sales) {
    await db
      .prepare(
        `INSERT INTO sales (id, user_id, product_id, product_name, quantity, unit_price_cents, unit_cost_cents, sold_at, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id ?? crypto.randomUUID(),
        userId,
        row.product_id ?? null,
        row.product_name ?? 'Produto',
        row.quantity ?? 1,
        row.unit_price_cents ?? 0,
        row.unit_cost_cents ?? 0,
        row.sold_at,
        row.notes ?? null,
        row.created_at ?? new Date().toISOString()
      )
      .run();
  }

  return c.json({
    data: {
      restored: true,
      counts: {
        ingredients: d.ingredients.length,
        recipes: d.recipes.length,
        products: d.products.length,
        sales_fees: d.sales_fees.length,
        sales: d.sales.length,
      },
    },
  });
});

export default backup;
