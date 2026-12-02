import type { CreateIngredient, UpdateIngredient } from '@doce-certo/contracts';
import { calculateUnitCost, convertUnit } from '@doce-certo/core';

export interface IngredientRow {
  id: string;
  user_id: string;
  name: string;
  category: string;
  type: string;
  purchase_price_cents: number;
  purchase_quantity: number;
  purchase_unit: string;
  reference_unit: string;
  loss_percentage: number;
  last_purchase_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface IngredientWithCost extends IngredientRow {
  unit_cost_cents: number;
  unit_cost_exact_cents: number;
}

export interface IngredientPriceHistoryRow {
  id: string;
  ingredient_id: string;
  price_cents: number;
  quantity: number;
  unit: string;
  recorded_at: string;
  source: string;
}

export class IngredientRepository {
  constructor(private db: D1Database) {}

  async create(userId: string, data: CreateIngredient): Promise<IngredientWithCost> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await this.db
      .prepare(
        `INSERT INTO ingredients (
          id, user_id, name, category, type,
          purchase_price_cents, purchase_quantity, purchase_unit, reference_unit,
          loss_percentage, last_purchase_date, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        userId,
        data.name,
        data.category,
        data.type,
        data.purchase_price_cents,
        data.purchase_quantity,
        data.purchase_unit,
        data.reference_unit,
        data.loss_percentage ?? 0,
        data.last_purchase_date ?? null,
        data.notes ?? null,
        now,
        now
      )
      .run();

    // Record initial price in history
    await this.db
      .prepare(
        `INSERT INTO ingredient_price_history (id, ingredient_id, price_cents, quantity, unit, recorded_at, source)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        id,
        data.purchase_price_cents,
        data.purchase_quantity,
        data.purchase_unit,
        now,
        'manual'
      )
      .run();

    return this.getById(id) as Promise<IngredientWithCost>;
  }

  async list(userId: string): Promise<IngredientWithCost[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM ingredients
         WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY updated_at DESC`
      )
      .bind(userId)
      .all<IngredientRow>();

    return (result.results ?? []).map((row) => this.addUnitCost(row));
  }

  async getById(id: string): Promise<IngredientWithCost | null> {
    const row = await this.db
      .prepare(`SELECT * FROM ingredients WHERE id = ? AND deleted_at IS NULL`)
      .bind(id)
      .first<IngredientRow>();

    if (!row) return null;
    return this.addUnitCost(row);
  }

  async update(id: string, data: UpdateIngredient): Promise<IngredientWithCost | null> {
    const existing = await this.db
      .prepare(`SELECT * FROM ingredients WHERE id = ? AND deleted_at IS NULL`)
      .bind(id)
      .first<IngredientRow>();

    if (!existing) return null;

    const now = new Date().toISOString();
    const priceChanged =
      (data.purchase_price_cents !== undefined &&
        data.purchase_price_cents !== existing.purchase_price_cents) ||
      (data.purchase_quantity !== undefined &&
        data.purchase_quantity !== existing.purchase_quantity) ||
      (data.purchase_unit !== undefined && data.purchase_unit !== existing.purchase_unit);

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
    if (data.type !== undefined) {
      fields.push('type = ?');
      values.push(data.type);
    }
    if (data.purchase_price_cents !== undefined) {
      fields.push('purchase_price_cents = ?');
      values.push(data.purchase_price_cents);
    }
    if (data.purchase_quantity !== undefined) {
      fields.push('purchase_quantity = ?');
      values.push(data.purchase_quantity);
    }
    if (data.purchase_unit !== undefined) {
      fields.push('purchase_unit = ?');
      values.push(data.purchase_unit);
    }
    if (data.reference_unit !== undefined) {
      fields.push('reference_unit = ?');
      values.push(data.reference_unit);
    }
    if (data.loss_percentage !== undefined) {
      fields.push('loss_percentage = ?');
      values.push(data.loss_percentage);
    }
    if (data.last_purchase_date !== undefined) {
      fields.push('last_purchase_date = ?');
      values.push(data.last_purchase_date);
    }
    if (data.notes !== undefined) {
      fields.push('notes = ?');
      values.push(data.notes);
    }

    values.push(id);

    await this.db
      .prepare(`UPDATE ingredients SET ${fields.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run();

    if (priceChanged) {
      const updated = await this.db
        .prepare(`SELECT * FROM ingredients WHERE id = ?`)
        .bind(id)
        .first<IngredientRow>();

      if (updated) {
        await this.db
          .prepare(
            `INSERT INTO ingredient_price_history (id, ingredient_id, price_cents, quantity, unit, recorded_at, source)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            crypto.randomUUID(),
            id,
            updated.purchase_price_cents,
            updated.purchase_quantity,
            updated.purchase_unit,
            now,
            'manual'
          )
          .run();
      }
    }

    return this.getById(id);
  }

  async softDelete(id: string): Promise<boolean> {
    const now = new Date().toISOString();
    const result = await this.db
      .prepare(
        `UPDATE ingredients SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`
      )
      .bind(now, now, id)
      .run();

    return result.meta.changes > 0;
  }

  async getPriceHistory(ingredientId: string): Promise<IngredientPriceHistoryRow[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM ingredient_price_history
         WHERE ingredient_id = ?
         ORDER BY recorded_at DESC, rowid DESC`
      )
      .bind(ingredientId)
      .all<IngredientPriceHistoryRow>();

    return result.results ?? [];
  }

  private addUnitCost(row: IngredientRow): IngredientWithCost {
    try {
      const quantityInReferenceUnit = convertUnit(
        row.purchase_quantity,
        row.purchase_unit,
        row.reference_unit
      );
      const unitCost = calculateUnitCost(
        row.purchase_price_cents,
        quantityInReferenceUnit,
        row.loss_percentage
      );
      return {
        ...row,
        unit_cost_cents: unitCost.round().toNumber(),
        unit_cost_exact_cents: unitCost.toDP(4).toNumber(),
      };
    } catch {
      return { ...row, unit_cost_cents: 0, unit_cost_exact_cents: 0 };
    }
  }
}
