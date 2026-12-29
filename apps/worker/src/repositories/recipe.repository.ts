import type { CreateRecipe, UpdateRecipe } from '@doce-certo/contracts';
import {
  areUnitsCompatible,
  calculateLaborCost,
  calculateMiscCost,
  calculateUnitCost,
  calculateUsageCost,
  convertUnit,
} from '@doce-certo/core';
import { SettingsRepository } from './settings.repository.js';
import type { IngredientRow } from './ingredient.repository.js';

export interface RecipeRow {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  description: string | null;
  yield_amount: number;
  yield_unit: string;
  prep_time_minutes: number | null;
  labor_hours: number | null;
  misc_percentage: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface RecipeIngredientRow {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  quantity: number;
  unit: string;
  notes: string | null;
}

interface RecipeComponentRow {
  id: string;
  parent_recipe_id: string;
  child_recipe_id: string;
  quantity: number;
  unit: string;
  sort_order: number;
}

export interface RecipeIngredientDetail {
  id: string;
  ingredient_id: string;
  ingredient_name: string;
  quantity: number;
  unit: string;
  notes: string | null;
  cost_cents: number;
}

export interface RecipeComponentDetail {
  id: string;
  child_recipe_id: string;
  child_recipe_name: string;
  quantity: number;
  unit: string;
  sort_order: number;
  cost_cents: number;
}

export interface RecipeCostSummary {
  ingredients_cost_cents: number;
  sub_recipes_cost_cents: number;
  labor_cost_cents: number;
  fixed_cost_cents: number;
  misc_cost_cents: number;
  total_cost_cents: number;
  unit_cost_cents: number;
}

export interface RecipeWithDetails extends RecipeRow {
  ingredients: RecipeIngredientDetail[];
  components: RecipeComponentDetail[];
  cost_summary: RecipeCostSummary;
}

export class RecipeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecipeValidationError';
  }
}

export class RecipeRepository {
  private settingsRepo: SettingsRepository;

  constructor(private db: D1Database) {
    this.settingsRepo = new SettingsRepository(db);
  }

  async list(userId: string): Promise<RecipeWithDetails[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM recipes
         WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY updated_at DESC`
      )
      .bind(userId)
      .all<RecipeRow>();

    const rows = result.results ?? [];
    const detailed: RecipeWithDetails[] = [];
    for (const row of rows) {
      detailed.push(await this.hydrateRecipe(row, userId, new Set()));
    }
    return detailed;
  }

  async getById(id: string, userId: string): Promise<RecipeWithDetails | null> {
    const row = await this.db
      .prepare(`SELECT * FROM recipes WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
      .bind(id, userId)
      .first<RecipeRow>();

    if (!row) return null;
    return this.hydrateRecipe(row, userId, new Set());
  }

  async create(userId: string, data: CreateRecipe): Promise<RecipeWithDetails> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await this.validateIngredientsInput(userId, data.ingredients ?? []);
    await this.validateComponentsInput(userId, id, data.components ?? []);

    await this.db
      .prepare(
        `INSERT INTO recipes (
          id, user_id, name, category, description,
          yield_amount, yield_unit, prep_time_minutes, labor_hours, misc_percentage, notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        userId,
        data.name,
        data.category ?? null,
        data.description ?? null,
        data.yield_amount,
        data.yield_unit,
        data.prep_time_minutes ?? null,
        data.labor_hours ?? null,
        data.misc_percentage ?? 0,
        data.notes ?? null,
        now,
        now
      )
      .run();

    await this.replaceRecipeIngredients(id, data.ingredients ?? []);
    await this.replaceRecipeComponents(id, data.components ?? []);

    return (await this.getById(id, userId))!;
  }

  async update(id: string, userId: string, data: UpdateRecipe): Promise<RecipeWithDetails | null> {
    const existing = await this.db
      .prepare(`SELECT * FROM recipes WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
      .bind(id, userId)
      .first<RecipeRow>();

    if (!existing) return null;

    if (data.ingredients !== undefined) {
      await this.validateIngredientsInput(userId, data.ingredients);
    }
    if (data.components !== undefined) {
      await this.validateComponentsInput(userId, id, data.components);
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
    if (data.yield_amount !== undefined) {
      fields.push('yield_amount = ?');
      values.push(data.yield_amount);
    }
    if (data.yield_unit !== undefined) {
      fields.push('yield_unit = ?');
      values.push(data.yield_unit);
    }
    if (data.prep_time_minutes !== undefined) {
      fields.push('prep_time_minutes = ?');
      values.push(data.prep_time_minutes);
    }
    if (data.labor_hours !== undefined) {
      fields.push('labor_hours = ?');
      values.push(data.labor_hours);
    }
    if (data.misc_percentage !== undefined) {
      fields.push('misc_percentage = ?');
      values.push(data.misc_percentage);
    }
    if (data.notes !== undefined) {
      fields.push('notes = ?');
      values.push(data.notes);
    }

    values.push(id, userId);

    await this.db
      .prepare(`UPDATE recipes SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`)
      .bind(...values)
      .run();

    if (data.ingredients !== undefined) {
      await this.replaceRecipeIngredients(id, data.ingredients);
    }
    if (data.components !== undefined) {
      await this.replaceRecipeComponents(id, data.components);
    }

    return this.getById(id, userId);
  }

  async softDelete(id: string, userId: string): Promise<boolean> {
    const now = new Date().toISOString();
    const result = await this.db
      .prepare(
        `UPDATE recipes SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL`
      )
      .bind(now, now, id, userId)
      .run();

    return result.meta.changes > 0;
  }

  private async validateIngredientsInput(
    userId: string,
    items: NonNullable<CreateRecipe['ingredients']>
  ): Promise<void> {
    for (const item of items) {
      const ing = await this.db
        .prepare(`SELECT * FROM ingredients WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
        .bind(item.ingredient_id, userId)
        .first<IngredientRow>();

      if (!ing) {
        throw new RecipeValidationError('Ingrediente informado não encontrado');
      }

      if (!areUnitsCompatible(item.unit, ing.reference_unit)) {
        throw new RecipeValidationError(
          `Unidade (${item.unit}) incompatível com "${ing.name}" (${ing.reference_unit})`
        );
      }
    }
  }

  private async validateComponentsInput(
    userId: string,
    parentRecipeId: string,
    components: NonNullable<CreateRecipe['components']>
  ): Promise<void> {
    for (const comp of components) {
      if (comp.child_recipe_id === parentRecipeId) {
        throw new RecipeValidationError('Uma receita não pode referenciar a si mesma');
      }

      const child = await this.db
        .prepare(`SELECT id FROM recipes WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
        .bind(comp.child_recipe_id, userId)
        .first<{ id: string }>();

      if (!child) {
        throw new RecipeValidationError('Sub-receita informada não encontrada');
      }

      const createsCycle = await this.hasPathTo(comp.child_recipe_id, parentRecipeId, new Set());
      if (createsCycle) {
        throw new RecipeValidationError('Referência circular detectada entre sub-receitas');
      }
    }
  }

  private async hasPathTo(
    currentId: string,
    targetId: string,
    visited: Set<string>
  ): Promise<boolean> {
    if (currentId === targetId) return true;
    if (visited.has(currentId)) return false;
    visited.add(currentId);

    const children = await this.db
      .prepare(`SELECT child_recipe_id FROM recipe_components WHERE parent_recipe_id = ?`)
      .bind(currentId)
      .all<{ child_recipe_id: string }>();

    for (const row of children.results ?? []) {
      if (await this.hasPathTo(row.child_recipe_id, targetId, visited)) {
        return true;
      }
    }
    return false;
  }

  private async replaceRecipeIngredients(
    recipeId: string,
    items: NonNullable<CreateRecipe['ingredients']>
  ): Promise<void> {
    await this.db
      .prepare(`DELETE FROM recipe_ingredients WHERE recipe_id = ?`)
      .bind(recipeId)
      .run();

    for (const item of items) {
      await this.db
        .prepare(
          `INSERT INTO recipe_ingredients (id, recipe_id, ingredient_id, quantity, unit, notes)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          recipeId,
          item.ingredient_id,
          item.quantity,
          item.unit,
          item.notes ?? null
        )
        .run();
    }
  }

  private async replaceRecipeComponents(
    recipeId: string,
    components: NonNullable<CreateRecipe['components']>
  ): Promise<void> {
    await this.db
      .prepare(`DELETE FROM recipe_components WHERE parent_recipe_id = ?`)
      .bind(recipeId)
      .run();

    for (let i = 0; i < components.length; i++) {
      const comp = components[i];
      await this.db
        .prepare(
          `INSERT INTO recipe_components (id, parent_recipe_id, child_recipe_id, quantity, unit, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          recipeId,
          comp.child_recipe_id,
          comp.quantity,
          comp.unit,
          comp.sort_order ?? i
        )
        .run();
    }
  }

  private async hydrateRecipe(
    row: RecipeRow,
    userId: string,
    visiting: Set<string>
  ): Promise<RecipeWithDetails> {
    const nextVisiting = new Set(visiting);
    nextVisiting.add(row.id);

    const settings = await this.settingsRepo.getPricingSettings(userId);

    // Load ingredients
    const riResult = await this.db
      .prepare(`SELECT * FROM recipe_ingredients WHERE recipe_id = ?`)
      .bind(row.id)
      .all<RecipeIngredientRow>();

    const ingredientDetails: RecipeIngredientDetail[] = [];
    let ingredientsCostCents = 0;

    for (const ri of riResult.results ?? []) {
      const ing = await this.db
        .prepare(`SELECT * FROM ingredients WHERE id = ?`)
        .bind(ri.ingredient_id)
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
        const usageInRef = convertUnit(ri.quantity, ri.unit, ing.reference_unit);
        costCents = calculateUsageCost(unitCost, usageInRef);
      } catch {
        costCents = 0;
      }

      ingredientsCostCents += costCents;
      ingredientDetails.push({
        id: ri.id,
        ingredient_id: ri.ingredient_id,
        ingredient_name: ing.name,
        quantity: ri.quantity,
        unit: ri.unit,
        notes: ri.notes,
        cost_cents: costCents,
      });
    }

    // Load sub-recipes
    const rcResult = await this.db
      .prepare(
        `SELECT * FROM recipe_components WHERE parent_recipe_id = ? ORDER BY sort_order ASC`
      )
      .bind(row.id)
      .all<RecipeComponentRow>();

    const componentDetails: RecipeComponentDetail[] = [];
    let subRecipesCostCents = 0;

    for (const rc of rcResult.results ?? []) {
      if (nextVisiting.has(rc.child_recipe_id)) continue;

      const childRow = await this.db
        .prepare(`SELECT * FROM recipes WHERE id = ? AND deleted_at IS NULL`)
        .bind(rc.child_recipe_id)
        .first<RecipeRow>();

      if (!childRow) continue;

      const childHydrated = await this.hydrateRecipe(childRow, userId, nextVisiting);
      let effectiveQuantity = rc.quantity;
      if (areUnitsCompatible(rc.unit, childRow.yield_unit)) {
        effectiveQuantity = convertUnit(rc.quantity, rc.unit, childRow.yield_unit);
      }
      const ratio = effectiveQuantity / childRow.yield_amount;
      const costCents = Math.round(childHydrated.cost_summary.total_cost_cents * ratio);

      subRecipesCostCents += costCents;
      componentDetails.push({
        id: rc.id,
        child_recipe_id: rc.child_recipe_id,
        child_recipe_name: childRow.name,
        quantity: rc.quantity,
        unit: rc.unit,
        sort_order: rc.sort_order,
        cost_cents: costCents,
      });
    }

    const laborHours = row.labor_hours ?? 0;
    const laborCostCents = calculateLaborCost(settings.hourly_rate_cents, laborHours);
    const fixedCostCents = Math.round(settings.fixed_cost_per_hour_cents * laborHours);
    // Sub-recipes already carry their own small expenses, so only direct ingredients count here
    const miscCostCents = calculateMiscCost(ingredientsCostCents, row.misc_percentage ?? 0);
    const totalCostCents =
      ingredientsCostCents + subRecipesCostCents + laborCostCents + fixedCostCents + miscCostCents;
    const unitCostCents = Math.round(totalCostCents / row.yield_amount);

    return {
      ...row,
      ingredients: ingredientDetails,
      components: componentDetails,
      cost_summary: {
        ingredients_cost_cents: ingredientsCostCents,
        sub_recipes_cost_cents: subRecipesCostCents,
        labor_cost_cents: laborCostCents,
        fixed_cost_cents: fixedCostCents,
        misc_cost_cents: miscCostCents,
        total_cost_cents: totalCostCents,
        unit_cost_cents: unitCostCents,
      },
    };
  }
}
