import type { CreateSale } from '@doce-certo/contracts';
import { ProductRepository } from './product.repository.js';

export interface SaleRow {
  id: string;
  user_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price_cents: number;
  unit_cost_cents: number;
  sold_at: string;
  notes: string | null;
  created_at: string;
}

export interface SaleDTO extends SaleRow {
  total_cents: number;
  total_cost_cents: number;
  profit_cents: number;
}

export interface SalesSummary {
  month: string;
  sales_count: number;
  items_sold: number;
  revenue_cents: number;
  cost_cents: number;
  profit_cents: number;
  margin_percent: number;
  top_products: { name: string; quantity: number; revenue_cents: number; profit_cents: number }[];
}

export class SaleValidationError extends Error {}

function toDTO(row: SaleRow): SaleDTO {
  const total = row.unit_price_cents * row.quantity;
  const cost = row.unit_cost_cents * row.quantity;
  return { ...row, total_cents: total, total_cost_cents: cost, profit_cents: total - cost };
}

/** Returns [start, endExclusive) ISO dates for a YYYY-MM month. */
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return [`${month}-01`, `${next}-01`];
}

export class SaleRepository {
  constructor(private db: D1Database) {}

  async listByMonth(userId: string, month: string): Promise<SaleDTO[]> {
    const [start, end] = monthRange(month);
    const res = await this.db
      .prepare(
        `SELECT * FROM sales WHERE user_id = ? AND sold_at >= ? AND sold_at < ?
         ORDER BY sold_at DESC, created_at DESC`
      )
      .bind(userId, start, end)
      .all<SaleRow>();
    return (res.results ?? []).map(toDTO);
  }

  summarize(month: string, sales: SaleDTO[]): SalesSummary {
    const revenue = sales.reduce((a, s) => a + s.total_cents, 0);
    const cost = sales.reduce((a, s) => a + s.total_cost_cents, 0);
    const byProduct = new Map<string, SalesSummary['top_products'][number]>();
    for (const s of sales) {
      const key = s.product_id ?? s.product_name;
      const cur = byProduct.get(key) ?? { name: s.product_name, quantity: 0, revenue_cents: 0, profit_cents: 0 };
      cur.quantity += s.quantity;
      cur.revenue_cents += s.total_cents;
      cur.profit_cents += s.profit_cents;
      byProduct.set(key, cur);
    }
    return {
      month,
      sales_count: sales.length,
      items_sold: sales.reduce((a, s) => a + s.quantity, 0),
      revenue_cents: revenue,
      cost_cents: cost,
      profit_cents: revenue - cost,
      margin_percent: revenue > 0 ? Number((((revenue - cost) / revenue) * 100).toFixed(2)) : 0,
      top_products: [...byProduct.values()].sort((a, b) => b.revenue_cents - a.revenue_cents).slice(0, 5),
    };
  }

  async create(userId: string, input: CreateSale): Promise<SaleDTO> {
    const product = await new ProductRepository(this.db).getById(input.product_id, userId);
    if (!product) throw new SaleValidationError('Produto não encontrado');

    const row: SaleRow = {
      id: crypto.randomUUID(),
      user_id: userId,
      product_id: product.id,
      product_name: product.name,
      quantity: input.quantity,
      unit_price_cents:
        input.unit_price_cents ?? product.pricing_summary.effective_sale_price_cents,
      unit_cost_cents: Math.round(product.cost_summary.total_cost_cents),
      sold_at: input.sold_at,
      notes: input.notes?.trim() || null,
      created_at: new Date().toISOString(),
    };

    await this.db
      .prepare(
        `INSERT INTO sales (id, user_id, product_id, product_name, quantity, unit_price_cents, unit_cost_cents, sold_at, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.user_id,
        row.product_id,
        row.product_name,
        row.quantity,
        row.unit_price_cents,
        row.unit_cost_cents,
        row.sold_at,
        row.notes,
        row.created_at
      )
      .run();

    return toDTO(row);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const res = await this.db
      .prepare(`DELETE FROM sales WHERE id = ? AND user_id = ?`)
      .bind(id, userId)
      .run();
    return (res.meta.changes ?? 0) > 0;
  }
}
