import { describe, it, expect, beforeAll } from 'vitest';
import app, { type Env } from './index.js';
import { createMockD1 } from './test-setup.js';

describe('Registro de Vendas - Integração', () => {
  let env: Env;
  let productId: string;
  let unitCost: number;

  async function request(path: string, options?: { method?: string; body?: unknown }) {
    const res = await app.request(
      path,
      {
        method: options?.method ?? 'GET',
        headers: options?.body ? { 'Content-Type': 'application/json' } : undefined,
        body: options?.body ? JSON.stringify(options.body) : undefined,
      },
      env
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = (await res.json()) as any;
    return { status: res.status, data };
  }

  beforeAll(async () => {
    env = { DB: createMockD1(), AUTH_SECRET: 'test-secret' };

    const caixa = await request('/api/ingredients', {
      method: 'POST',
      body: {
        name: 'Caixa',
        category: 'Embalagem',
        type: 'packaging',
        purchase_price_cents: 2000,
        purchase_quantity: 10,
        purchase_unit: 'un',
        reference_unit: 'un',
      },
    });

    const prod = await request('/api/products', {
      method: 'POST',
      body: {
        name: 'Caixa de Brigadeiros',
        sale_price_cents: 3000,
        components: [
          { component_type: 'packaging', ingredient_id: caixa.data.data.id, quantity: 1, unit: 'un' },
        ],
      },
    });
    expect(prod.status).toBe(201);
    productId = prod.data.data.id;
    unitCost = prod.data.data.cost_summary.total_cost_cents;
  });

  it('Deve registrar venda usando o preço do produto e congelar o custo', async () => {
    const res = await request('/api/sales', {
      method: 'POST',
      body: { product_id: productId, quantity: 2, sold_at: '2026-12-05' },
    });
    expect(res.status).toBe(201);
    expect(res.data.data.product_name).toBe('Caixa de Brigadeiros');
    expect(res.data.data.unit_price_cents).toBe(3000);
    expect(res.data.data.total_cents).toBe(6000);
    expect(res.data.data.unit_cost_cents).toBe(Math.round(unitCost));
  });

  it('Deve aceitar preço personalizado e resumir o mês', async () => {
    await request('/api/sales', {
      method: 'POST',
      body: { product_id: productId, quantity: 1, unit_price_cents: 2500, sold_at: '2026-12-20' },
    });
    // Venda de outro mês não entra no resumo
    await request('/api/sales', {
      method: 'POST',
      body: { product_id: productId, quantity: 5, sold_at: '2026-11-30' },
    });

    const res = await request('/api/sales?month=2026-12');
    expect(res.status).toBe(200);
    const { sales, summary } = res.data.data;
    expect(sales).toHaveLength(2);
    expect(summary.items_sold).toBe(3);
    expect(summary.revenue_cents).toBe(8500);
    expect(summary.cost_cents).toBe(Math.round(unitCost) * 3);
    expect(summary.profit_cents).toBe(8500 - Math.round(unitCost) * 3);
    expect(summary.top_products[0].name).toBe('Caixa de Brigadeiros');
  });

  it('Deve validar entrada e permitir excluir venda', async () => {
    expect((await request('/api/sales?month=2026-13')).status).toBe(400);
    expect(
      (await request('/api/sales', { method: 'POST', body: { product_id: 'x', quantity: 0, sold_at: 'hoje' } }))
        .status
    ).toBe(400);
    expect(
      (
        await request('/api/sales', {
          method: 'POST',
          body: { product_id: 'inexistente', quantity: 1, sold_at: '2026-12-01' },
        })
      ).status
    ).toBe(400);

    const list = await request('/api/sales?month=2026-11');
    const id = list.data.data.sales[0].id;
    expect((await request(`/api/sales/${id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await request(`/api/sales/${id}`, { method: 'DELETE' })).status).toBe(404);
  });

  it('Deve incluir vendas no backup', async () => {
    const res = await request('/api/backup/export');
    expect(res.data.data.sales.length).toBeGreaterThan(0);
  });
});
