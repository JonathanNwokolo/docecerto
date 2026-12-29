import type { CreateProduct, UpdateProduct } from '@doce-certo/contracts';
import {
  areUnitsCompatible,
  calculateBreakEvenPrice,
  calculateMarginPriceWithFee,
  calculateMarkupPriceWithFee,
  calculateProfitMetrics,
  calculateUnitCost,
  calculateUsageCost,
  convertUnit,
} from '@doce-certo/core';
import { RecipeRepository } from './recipe.repository.js';
import { SettingsRepository } from './settings.repository.js';
import type { IngredientRow } from './ingredient.repository.js';

export interface ProductRow {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  description: string | null;
  image_url: string | null;
  pricing_method: 'markup' | 'margin';
  markup_percentage: number | null;
  margin_percentage: number | null;
  sale_price_cents: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface ProductComponentRow {
  id: string;
  product_id: string;
  recipe_id: string | null;
  ingredient_id: string | null;
  quantity: number;
  unit: string;
  component_type: 'recipe' | 'ingredient' | 'packaging';
}

export interface ProductComponentDetail {
  id: string;
  component_type: 'recipe' | 'ingredient' | 'packaging';
  recipe_id: string | null;
  ingredient_id: string | null;
  name: string;
  quantity: number;
  unit: string;
  cost_cents: number;
}

export interface ProductCostSummary {
  recipes_cost_cents: number;
  ingredients_cost_cents: number;
  packaging_cost_cents: number;
  total_cost_cents: number;
}

export interface ProductPricingSummary {
  active_fees_percentage: number;
  suggested_price_cents: number;
  break_even_price_cents: number;
  effective_sale_price_cents: number;
  fee_amount_cents: number;
  net_revenue_cents: number;
  estimated_profit_cents: number;
  profit_margin_percent: number;
  return_on_cost_percent: number;
  is_below_break_even: boolean;
  pricing_error: string | null;
}

export interface ProductWithDetails extends ProductRow {
  components: ProductComponentDetail[];
  cost_summary: ProductCostSummary;
  pricing_summary: ProductPricingSummary;
  /** Cost when the price was last set or confirmed; null when never recorded */
  last_priced_cost_cents: number | null;
}

export interface ProductPriceHistoryRow {
  id: string;
  product_id: string;
  sale_price_cents: number;
  cost_cents: number;
  markup_percentage: number | null;
  margin_percentage: number | null;
  fees_applied: string | null;
  recorded_at: string;
}

export interface CostSnapshotRow {
  id: string;
  product_id: string;
  total_cost_cents: number;
  breakdown_json: string;
  snapshot_at: string;
}

export class ProductValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductValidationError';
  }
}

export class ProductRepository {
  private recipeRepo: RecipeRepository;
  private settingsRepo: SettingsRepository;

  constructor(private db: D1Database) {
    this.recipeRepo = new RecipeRepository(db);
    this.settingsRepo = new SettingsRepository(db);
  }

  async list(userId: string): Promise<ProductWithDetails[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM products
         WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY updated_at DESC`
      )
      .bind(userId)
      .all<ProductRow>();

    const rows = result.results ?? [];
    const hydrated: ProductWithDetails[] = [];
    for (const row of rows) {
      hydrated.push(await this.hydrateProduct(row, userId));
    }
    return hydrated;
  }

  async getById(id: string, userId: string): Promise<ProductWithDetails | null> {
    const row = await this.db
      .prepare(`SELECT * FROM products WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
      .bind(id, userId)
      .first<ProductRow>();

    if (!row) return null;
    return this.hydrateProduct(row, userId);
  }

  async create(userId: string, data: CreateProduct): Promise<ProductWithDetails> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const settings = await this.settingsRepo.getPricingSettings(userId);

    await this.validateComponents(userId, data.components ?? []);

    const markupPct = data.markup_percentage ?? settings.default_markup;
    const marginPct = data.margin_percentage ?? settings.default_margin;

    await this.db
      .prepare(
        `INSERT INTO products (
          id, user_id, name, category, description, image_url,
          pricing_method, markup_percentage, margin_percentage, sale_price_cents,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        userId,
        data.name,
        data.category ?? null,
        data.description ?? null,
        data.image_url ?? null,
        data.pricing_method ?? 'markup',
        markupPct,
        marginPct,
        data.sale_price_cents ?? null,
        now,
        now
      )
      .run();

    await this.replaceComponents(id, data.components ?? []);

    const created = (await this.getById(id, userId))!;
    await this.recordSnapshotAndHistory(created, userId);
    return created;
  }

  async update(
    id: string,
    userId: string,
    data: UpdateProduct
  ): Promise<ProductWithDetails | null> {
    const existing = await this.db
      .prepare(`SELECT * FROM products WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
      .bind(id, userId)
      .first<ProductRow>();

    if (!existing) return null;

    if (data.components !== undefined) {
      await this.validateComponents(userId, data.components);
    }

    const now = new Date().toISOString();
    const fields: string[] = ['updated_at = ?'];
    const values: unknown[] = [now];

    if (data.name !== undefined) {
      fields.push('name = ?');
      values.push(data.name);
    }
    if (data.category !== undefined) {
      fields.push('category = ?');
      values.push(data.category);
    }
    if (data.description !== undefined) {
      fields.push('description = ?');
      values.push(data.description);
    }
    if (data.image_url !== undefined) {
      fields.push('image_url = ?');
      values.push(data.image_url);
    }
    if (data.pricing_method !== undefined) {
      fields.push('pricing_method = ?');
      values.push(data.pricing_method);
    }
    if (data.markup_percentage !== undefined) {
      fields.push('markup_percentage = ?');
      values.push(data.markup_percentage);
    }
    if (data.margin_percentage !== undefined) {
      fields.push('margin_percentage = ?');
      values.push(data.margin_percentage);
    }
    if (data.sale_price_cents !== undefined) {
      fields.push('sale_price_cents = ?');
      values.push(data.sale_price_cents);
    }

    values.push(id, userId);

    await this.db
      .prepare(`UPDATE products SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`)
      .bind(...values)
      .run();

    if (data.components !== undefined) {
      await this.replaceComponents(id, data.components);
    }

    const updated = (await this.getById(id, userId))!;
    const pricingChanged =
      data.sale_price_cents !== undefined ||
      data.pricing_method !== undefined ||
      data.markup_percentage !== undefined ||
      data.margin_percentage !== undefined ||
      data.components !== undefined;

    if (pricingChanged) {
      await this.recordSnapshotAndHistory(updated, userId);
    }

    return updated;
  }

  async softDelete(id: string, userId: string): Promise<boolean> {
    const now = new Date().toISOString();
    const result = await this.db
      .prepare(
        `UPDATE products SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL`
      )
      .bind(now, now, id, userId)
      .run();

    return result.meta.changes > 0;
  }

  async createManualSnapshot(id: string, userId: string): Promise<CostSnapshotRow | null> {
    const product = await this.getById(id, userId);
    if (!product) return null;
    return this.recordSnapshotAndHistory(product, userId);
  }

  async getHistory(id: string, userId: string) {
    const product = await this.db
      .prepare(`SELECT id FROM products WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
      .bind(id, userId)
      .first<{ id: string }>();

    if (!product) return null;

    const [priceHistory, costSnapshots] = await Promise.all([
      this.db
        .prepare(
          `SELECT * FROM product_price_history
           WHERE product_id = ?
           ORDER BY recorded_at DESC, rowid DESC`
        )
        .bind(id)
        .all<ProductPriceHistoryRow>(),
      this.db
        .prepare(
          `SELECT * FROM cost_snapshots
           WHERE product_id = ?
           ORDER BY snapshot_at DESC, rowid DESC`
        )
        .bind(id)
        .all<CostSnapshotRow>(),
    ]);

    return {
      price_history: priceHistory.results ?? [],
      cost_snapshots: costSnapshots.results ?? [],
    };
  }

  private async recordSnapshotAndHistory(
    product: ProductWithDetails,
    userId: string
  ): Promise<CostSnapshotRow> {
    const now = new Date().toISOString();
    const snapshotId = crypto.randomUUID();
    const activeFees = (await this.settingsRepo.listSalesFees(userId)).filter((f) => f.active);

    const breakdownJson = JSON.stringify({
      cost_summary: product.cost_summary,
      components: product.components,
    });

    await this.db
      .prepare(
        `INSERT INTO cost_snapshots (id, product_id, total_cost_cents, breakdown_json, snapshot_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(snapshotId, product.id, product.cost_summary.total_cost_cents, breakdownJson, now)
      .run();

    await this.db
      .prepare(
        `INSERT INTO product_price_history (
          id, product_id, sale_price_cents, cost_cents,
          markup_percentage, margin_percentage, fees_applied, recorded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        product.id,
        product.pricing_summary.effective_sale_price_cents,
        product.cost_summary.total_cost_cents,
        product.markup_percentage,
        product.margin_percentage,
        JSON.stringify(activeFees.map((f) => ({ name: f.name, percentage: f.percentage }))),
        now
      )
      .run();

    return {
      id: snapshotId,
      product_id: product.id,
      total_cost_cents: product.cost_summary.total_cost_cents,
      breakdown_json: breakdownJson,
      snapshot_at: now,
    };
  }

  private async validateComponents(
    userId: string,
    components: NonNullable<CreateProduct['components']>
  ): Promise<void> {
    for (const comp of components) {
      if (comp.component_type === 'recipe') {
        const recipe = await this.db
          .prepare(`SELECT id FROM recipes WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
          .bind(comp.recipe_id!, userId)
          .first<{ id: string }>();
        if (!recipe) {
          throw new ProductValidationError('Receita informada no produto não encontrada');
        }
      } else {
        const ing = await this.db
          .prepare(`SELECT * FROM ingredients WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
          .bind(comp.ingredient_id!, userId)
          .first<IngredientRow>();
        if (!ing) {
          throw new ProductValidationError('Ingrediente/embalagem informado não encontrado');
        }
        if (!areUnitsCompatible(comp.unit, ing.reference_unit)) {
          throw new ProductValidationError(
            `Unidade (${comp.unit}) incompatível com "${ing.name}" (${ing.reference_unit})`
          );
        }
      }
    }
  }

  private async replaceComponents(
    productId: string,
    components: NonNullable<CreateProduct['components']>
  ): Promise<void> {
    await this.db
      .prepare(`DELETE FROM product_components WHERE product_id = ?`)
      .bind(productId)
      .run();

    for (const comp of components) {
      await this.db
        .prepare(
          `INSERT INTO product_components (
            id, product_id, recipe_id, ingredient_id, quantity, unit, component_type
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          productId,
          comp.component_type === 'recipe' ? (comp.recipe_id ?? null) : null,
          comp.component_type !== 'recipe' ? (comp.ingredient_id ?? null) : null,
          comp.quantity,
          comp.unit,
          comp.component_type
        )
        .run();
    }
  }

  private async hydrateProduct(row: ProductRow, userId: string): Promise<ProductWithDetails> {
    const compResult = await this.db
      .prepare(`SELECT * FROM product_components WHERE product_id = ?`)
      .bind(row.id)
      .all<ProductComponentRow>();

    const components: ProductComponentDetail[] = [];
    let recipesCost = 0;
    let ingredientsCost = 0;
    let packagingCost = 0;

    for (const comp of compResult.results ?? []) {
      if (comp.component_type === 'recipe' && comp.recipe_id) {
        const recipe = await this.recipeRepo.getById(comp.recipe_id, userId);
        if (!recipe) continue;

        let effectiveQty = comp.quantity;
        if (areUnitsCompatible(comp.unit, recipe.yield_unit)) {
          effectiveQty = convertUnit(comp.quantity, comp.unit, recipe.yield_unit);
        }
        const costCents = Math.round(
          recipe.cost_summary.total_cost_cents * (effectiveQty / recipe.yield_amount)
        );
        recipesCost += costCents;
        components.push({
          id: comp.id,
          component_type: 'recipe',
          recipe_id: comp.recipe_id,
          ingredient_id: null,
          name: recipe.name,
          quantity: comp.quantity,
          unit: comp.unit,
          cost_cents: costCents,
        });
      } else if (comp.ingredient_id) {
        const ing = await this.db
          .prepare(`SELECT * FROM ingredients WHERE id = ?`)
          .bind(comp.ingredient_id)
          .first<IngredientRow>();
        if (!ing) continue;

        let costCents = 0;
        try {
          const purchaseInRef = convertUnit(
            ing.purchase_quantity,
            ing.purchase_unit,
            ing.reference_unit
          );
          const unitCost = calculateUnitCost(
            ing.purchase_price_cents,
            purchaseInRef,
            ing.loss_percentage
          );
          const usageInRef = convertUnit(comp.quantity, comp.unit, ing.reference_unit);
          costCents = calculateUsageCost(unitCost, usageInRef);
        } catch {
          costCents = 0;
        }

        if (comp.component_type === 'packaging') {
          packagingCost += costCents;
        } else {
          ingredientsCost += costCents;
        }

        components.push({
          id: comp.id,
          component_type: comp.component_type,
          recipe_id: null,
          ingredient_id: comp.ingredient_id,
          name: ing.name,
          quantity: comp.quantity,
          unit: comp.unit,
          cost_cents: costCents,
        });
      }
    }

    const totalCostCents = recipesCost + ingredientsCost + packagingCost;
    const fees = (await this.settingsRepo.listSalesFees(userId)).filter((f) => f.active);
    const activeFeesPct = fees.reduce((acc, f) => acc + f.percentage, 0);

    let suggestedPriceCents = 0;
    let breakEvenPriceCents = 0;
    let pricingError: string | null = null;

    try {
      breakEvenPriceCents = calculateBreakEvenPrice(totalCostCents, activeFeesPct);
      if (row.pricing_method === 'margin') {
        suggestedPriceCents = calculateMarginPriceWithFee(
          totalCostCents,
          row.margin_percentage ?? 0.3,
          activeFeesPct
        );
      } else {
        suggestedPriceCents = calculateMarkupPriceWithFee(
          totalCostCents,
          row.markup_percentage ?? 0.5,
          activeFeesPct
        );
      }
    } catch (err) {
      pricingError = err instanceof Error ? err.message : 'Erro ao calcular precificação';
    }

    const effectiveSalePriceCents =
      row.sale_price_cents !== null && row.sale_price_cents !== undefined
        ? row.sale_price_cents
        : suggestedPriceCents;

    const feeAmountCents = Math.round(effectiveSalePriceCents * activeFeesPct);
    const netRevenueCents = Math.max(0, effectiveSalePriceCents - feeAmountCents);
    const metrics = calculateProfitMetrics(netRevenueCents, totalCostCents);
    const lastPriced = await this.db
      .prepare(
        `SELECT cost_cents FROM product_price_history
         WHERE product_id = ? ORDER BY recorded_at DESC, rowid DESC LIMIT 1`
      )
      .bind(row.id)
      .first<{ cost_cents: number }>();
    const isBelowBreakEven =
      breakEvenPriceCents > 0 && effectiveSalePriceCents < breakEvenPriceCents;

    return {
      ...row,
      components,
      last_priced_cost_cents: lastPriced?.cost_cents ?? null,
      cost_summary: {
        recipes_cost_cents: recipesCost,
        ingredients_cost_cents: ingredientsCost,
        packaging_cost_cents: packagingCost,
        total_cost_cents: totalCostCents,
      },
      pricing_summary: {
        active_fees_percentage: Number(activeFeesPct.toFixed(4)),
        suggested_price_cents: suggestedPriceCents,
        break_even_price_cents: breakEvenPriceCents,
        effective_sale_price_cents: effectiveSalePriceCents,
        fee_amount_cents: feeAmountCents,
        net_revenue_cents: netRevenueCents,
        estimated_profit_cents: metrics.profitCents,
        profit_margin_percent:
          effectiveSalePriceCents > 0
            ? Number(((metrics.profitCents / effectiveSalePriceCents) * 100).toFixed(2))
            : 0,
        return_on_cost_percent: metrics.returnOnCost,
        is_below_break_even: isBelowBreakEven,
        pricing_error: pricingError,
      },
    };
  }
}
