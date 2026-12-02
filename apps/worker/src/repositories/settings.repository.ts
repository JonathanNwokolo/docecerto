import type {
  UpdatePricingSettings,
  CreateSalesFee,
  UpdateSalesFee,
} from '@doce-certo/contracts';
import { calculateFixedCostPerHour } from '@doce-certo/core';

export interface PricingSettingsRow {
  id: string;
  user_id: string;
  hourly_rate_cents: number;
  monthly_fixed_costs_cents: number;
  productive_hours_monthly: number;
  default_markup: number;
  default_margin: number;
  updated_at: string;
}

export interface PricingSettingsWithDerived extends PricingSettingsRow {
  fixed_cost_per_hour_cents: number;
}

export interface SalesFeeRow {
  id: string;
  user_id: string;
  name: string;
  percentage: number;
  active: number;
  created_at: string;
  updated_at: string;
}

export interface SalesFeeDTO {
  id: string;
  user_id: string;
  name: string;
  percentage: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export class SettingsRepository {
  constructor(private db: D1Database) {}

  async getPricingSettings(userId: string): Promise<PricingSettingsWithDerived> {
    let row = await this.db
      .prepare(`SELECT * FROM pricing_settings WHERE user_id = ?`)
      .bind(userId)
      .first<PricingSettingsRow>();

    if (!row) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await this.db
        .prepare(
          `INSERT INTO pricing_settings (
            id, user_id, hourly_rate_cents, monthly_fixed_costs_cents,
            productive_hours_monthly, default_markup, default_margin, updated_at
          ) VALUES (?, ?, 2500, 50000, 160, 0.5, 0.3, ?)`
        )
        .bind(id, userId, now)
        .run();

      row = (await this.db
        .prepare(`SELECT * FROM pricing_settings WHERE user_id = ?`)
        .bind(userId)
        .first<PricingSettingsRow>())!;
    }

    return this.withDerived(row);
  }

  async updatePricingSettings(
    userId: string,
    data: UpdatePricingSettings
  ): Promise<PricingSettingsWithDerived> {
    await this.getPricingSettings(userId);

    const now = new Date().toISOString();
    const fields: string[] = ['updated_at = ?'];
    const values: unknown[] = [now];

    if (data.hourly_rate_cents !== undefined) {
      fields.push('hourly_rate_cents = ?');
      values.push(data.hourly_rate_cents);
    }
    if (data.monthly_fixed_costs_cents !== undefined) {
      fields.push('monthly_fixed_costs_cents = ?');
      values.push(data.monthly_fixed_costs_cents);
    }
    if (data.productive_hours_monthly !== undefined) {
      fields.push('productive_hours_monthly = ?');
      values.push(data.productive_hours_monthly);
    }
    if (data.default_markup !== undefined) {
      fields.push('default_markup = ?');
      values.push(data.default_markup);
    }
    if (data.default_margin !== undefined) {
      fields.push('default_margin = ?');
      values.push(data.default_margin);
    }

    values.push(userId);

    await this.db
      .prepare(`UPDATE pricing_settings SET ${fields.join(', ')} WHERE user_id = ?`)
      .bind(...values)
      .run();

    return this.getPricingSettings(userId);
  }

  async listSalesFees(userId: string): Promise<SalesFeeDTO[]> {
    const result = await this.db
      .prepare(`SELECT * FROM sales_fees WHERE user_id = ? ORDER BY created_at DESC`)
      .bind(userId)
      .all<SalesFeeRow>();

    return (result.results ?? []).map(this.mapSalesFee);
  }

  async createSalesFee(userId: string, data: CreateSalesFee): Promise<SalesFeeDTO> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await this.db
      .prepare(
        `INSERT INTO sales_fees (id, user_id, name, percentage, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(id, userId, data.name, data.percentage, data.active ? 1 : 0, now, now)
      .run();

    const row = (await this.db
      .prepare(`SELECT * FROM sales_fees WHERE id = ?`)
      .bind(id)
      .first<SalesFeeRow>())!;

    return this.mapSalesFee(row);
  }

  async updateSalesFee(
    id: string,
    userId: string,
    data: UpdateSalesFee
  ): Promise<SalesFeeDTO | null> {
    const existing = await this.db
      .prepare(`SELECT * FROM sales_fees WHERE id = ? AND user_id = ?`)
      .bind(id, userId)
      .first<SalesFeeRow>();

    if (!existing) return null;

    const now = new Date().toISOString();
    const fields: string[] = ['updated_at = ?'];
    const values: unknown[] = [now];

    if (data.name !== undefined) {
      fields.push('name = ?');
      values.push(data.name);
    }
    if (data.percentage !== undefined) {
      fields.push('percentage = ?');
      values.push(data.percentage);
    }
    if (data.active !== undefined) {
      fields.push('active = ?');
      values.push(data.active ? 1 : 0);
    }

    values.push(id, userId);

    await this.db
      .prepare(`UPDATE sales_fees SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`)
      .bind(...values)
      .run();

    const updated = (await this.db
      .prepare(`SELECT * FROM sales_fees WHERE id = ?`)
      .bind(id)
      .first<SalesFeeRow>())!;

    return this.mapSalesFee(updated);
  }

  async deleteSalesFee(id: string, userId: string): Promise<boolean> {
    const result = await this.db
      .prepare(`DELETE FROM sales_fees WHERE id = ? AND user_id = ?`)
      .bind(id, userId)
      .run();

    return result.meta.changes > 0;
  }

  private withDerived(row: PricingSettingsRow): PricingSettingsWithDerived {
    const fixedCostPerHour = calculateFixedCostPerHour(
      row.monthly_fixed_costs_cents,
      row.productive_hours_monthly
    );
    return {
      ...row,
      fixed_cost_per_hour_cents: fixedCostPerHour,
    };
  }

  private mapSalesFee(row: SalesFeeRow): SalesFeeDTO {
    return {
      ...row,
      active: Boolean(row.active),
    };
  }
}
