import { describe, it, expect, beforeAll } from 'vitest';
import app, { type Env } from './index.js';
import { createMockD1 } from './test-setup.js';

describe('Módulos de Relatórios e Backup JSON - Integração', () => {
  let env: Env;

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

    const ing = await request('/api/ingredients', {
      method: 'POST',
      body: {
        name: 'Leite Condensado',
        category: 'Laticínio',
        type: 'raw_material',
        purchase_price_cents: 800,
        purchase_quantity: 395,
        purchase_unit: 'g',
        reference_unit: 'g',
      },
    });

    const rec = await request('/api/recipes', {
      method: 'POST',
      body: {
        name: 'Beijinho',
        category: 'Doce',
        yield_amount: 20,
        yield_unit: 'un',
        misc_percentage: 0.1,
        labor_hours: 0,
        ingredients: [{ ingredient_id: ing.data.data.id, quantity: 395, unit: 'g' }],
      },
    });

    await request('/api/products', {
      method: 'POST',
      body: {
        name: 'Caixa 10 Beijinhos',
        category: 'Docinho',
        pricing_method: 'markup',
        markup_percentage: 0.8,
        components: [
          { component_type: 'recipe', recipe_id: rec.data.data.id, quantity: 10, unit: 'un' },
        ],
      },
    });
  });

  it('Deve gerar resumo de relatórios com ranking de produtos e histórico recente', async () => {
    const res = await request('/api/reports/summary');
    expect(res.status).toBe(200);
    expect(res.data.data.counts.ingredients).toBe(1);
    expect(res.data.data.counts.recipes).toBe(1);
    expect(res.data.data.counts.products).toBe(1);
    expect(res.data.data.products_ranking.length).toBe(1);
    expect(res.data.data.recent_price_changes.length).toBe(1);
  });

  it('Deve exportar backup JSON completo e restaurar em banco limpo', async () => {
    const exportRes = await request('/api/backup/export');
    expect(exportRes.status).toBe(200);
    expect(exportRes.data.version).toBe('1.0');
    expect(exportRes.data.data.ingredients.length).toBe(1);
    expect(exportRes.data.data.products.length).toBe(1);

    // Simula restauração em um novo banco limpo
    const freshEnv: Env = {
      DB: createMockD1(),
      AUTH_SECRET: 'test-secret',
    };

    const restoreRes = await app.request(
      '/api/backup/restore',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(exportRes.data),
      },
      freshEnv
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const restoreBody = (await restoreRes.json()) as any;
    expect(restoreRes.status).toBe(200);
    expect(restoreBody.data.restored).toBe(true);
    expect(restoreBody.data.counts.products).toBe(1);

    const summaryAfter = await app.request('/api/reports/summary', {}, freshEnv);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const summaryBody = (await summaryAfter.json()) as any;
    expect(summaryBody.data.counts.ingredients).toBe(1);
    expect(summaryBody.data.counts.recipes).toBe(1);
    expect(summaryBody.data.counts.products).toBe(1);

    const recipesAfter = await app.request('/api/recipes', {}, freshEnv);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recipesBody = (await recipesAfter.json()) as any;
    expect(recipesBody.data[0].misc_percentage).toBe(0.1);
  });
});
