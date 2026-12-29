import { describe, it, expect, beforeAll } from 'vitest';
import app, { type Env } from './index.js';
import { createMockD1 } from './test-setup.js';

describe('Módulos de Produtos e Precificação - Integração', () => {
  let env: Env;
  let chocolateId: string;
  let caixaId: string;
  let brigadeiroRecipeId: string;
  let productId: string;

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
    env = {
      DB: createMockD1(),
      AUTH_SECRET: 'test-secret',
    };

    // Zera hora/fixo para cálculo limpo de receita no teste
    await request('/api/settings/pricing', {
      method: 'PUT',
      body: {
        hourly_rate_cents: 0,
        monthly_fixed_costs_cents: 0,
        productive_hours_monthly: 160,
        default_markup: 0.5,
        default_margin: 0.3,
      },
    });

    // Taxa ativa de 5%
    await request('/api/settings/fees', {
      method: 'POST',
      body: { name: 'Maquininha', percentage: 0.05, active: true },
    });

    // Chocolate: 1kg por R$ 45,00 -> 4.5c/g -> 1000g = 4500c -> rende 30 un -> 150c/un
    const choc = await request('/api/ingredients', {
      method: 'POST',
      body: {
        name: 'Massa Pronta Chocolate',
        category: 'Chocolate',
        type: 'raw_material',
        purchase_price_cents: 4500,
        purchase_quantity: 1,
        purchase_unit: 'kg',
        reference_unit: 'g',
      },
    });
    chocolateId = choc.data.data.id;

    // Caixa: 10 un por R$ 20,00 -> 200c/un
    const caixa = await request('/api/ingredients', {
      method: 'POST',
      body: {
        name: 'Caixa 6 Doces',
        category: 'Embalagem',
        type: 'packaging',
        purchase_price_cents: 2000,
        purchase_quantity: 10,
        purchase_unit: 'un',
        reference_unit: 'un',
      },
    });
    caixaId = caixa.data.data.id;

    // Receita Brigadeiro: 1000g chocolate = 4500c, rende 30 un (150c/un)
    const rec = await request('/api/recipes', {
      method: 'POST',
      body: {
        name: 'Brigadeiro Tradicional',
        category: 'Doce',
        yield_amount: 30,
        yield_unit: 'un',
        labor_hours: 0,
        ingredients: [{ ingredient_id: chocolateId, quantity: 1000, unit: 'g' }],
      },
    });
    brigadeiroRecipeId = rec.data.data.id;
  });

  it('Deve criar produto com receita + embalagem e calcular preço sugerido com taxa', async () => {
    // 6 brigadeiros (900c) + 1 caixa (200c) = 1100c
    // Markup 50% com taxa 5%: (1100 * 1.5) / 0.95 = 1650 / 0.95 = 1737c
    const res = await request('/api/products', {
      method: 'POST',
      body: {
        name: 'Caixa com 6 Brigadeiros',
        category: 'Brigadeiro',
        pricing_method: 'markup',
        markup_percentage: 0.5,
        components: [
          { component_type: 'recipe', recipe_id: brigadeiroRecipeId, quantity: 6, unit: 'un' },
          { component_type: 'packaging', ingredient_id: caixaId, quantity: 1, unit: 'un' },
        ],
      },
    });

    expect(res.status).toBe(201);
    productId = res.data.data.id;
    expect(res.data.data.cost_summary.recipes_cost_cents).toBe(900);
    expect(res.data.data.cost_summary.packaging_cost_cents).toBe(200);
    expect(res.data.data.cost_summary.total_cost_cents).toBe(1100);
    expect(res.data.data.pricing_summary.suggested_price_cents).toBe(1737);
    expect(res.data.data.pricing_summary.is_below_break_even).toBe(false);
  });

  it('Deve detectar preço de venda abaixo do ponto de equilíbrio e registrar histórico/snapshot', async () => {
    const updateRes = await request(`/api/products/${productId}`, {
      method: 'PUT',
      body: { sale_price_cents: 1000 },
    });

    expect(updateRes.status).toBe(200);
    expect(updateRes.data.data.pricing_summary.is_below_break_even).toBe(true);
    expect(updateRes.data.data.pricing_summary.estimated_profit_cents).toBeLessThan(0);

    const historyRes = await request(`/api/products/${productId}/history`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.data.data.price_history.length).toBe(2);
    expect(historyRes.data.data.cost_snapshots.length).toBe(2);
  });

  it('Deve guardar o custo do último preço definido e atualizá-lo ao confirmar', async () => {
    const before = await request(`/api/products/${productId}`);
    const oldCost = before.data.data.cost_summary.total_cost_cents;
    expect(before.data.data.last_priced_cost_cents).toBe(oldCost);

    await request(`/api/ingredients/${caixaId}`, {
      method: 'PUT',
      body: { purchase_price_cents: 100000 },
    });
    const after = await request(`/api/products/${productId}`);
    const newCost = after.data.data.cost_summary.total_cost_cents;
    expect(newCost).toBeGreaterThan(oldCost);
    expect(after.data.data.last_priced_cost_cents).toBe(oldCost);

    await request(`/api/products/${productId}/snapshot`, { method: 'POST' });
    const confirmed = await request(`/api/products/${productId}`);
    expect(confirmed.data.data.last_priced_cost_cents).toBe(newCost);
  });

  it('Deve calcular simulação de precificação e bloquear combinação inválida de taxa + margem', async () => {
    const okRes = await request('/api/pricing/calculate', {
      method: 'POST',
      body: {
        cost_cents: 8000,
        pricing_method: 'markup',
        markup_percentage: 0.5,
        fee_percentage: 0.05,
      },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.data.data.suggested_price_cents).toBe(12632);

    const badRes = await request('/api/pricing/calculate', {
      method: 'POST',
      body: {
        cost_cents: 8000,
        pricing_method: 'margin',
        margin_percentage: 0.85,
        fee_percentage: 0.2,
      },
    });
    expect(badRes.status).toBe(400);
  });
});
