import { describe, it, expect, beforeAll } from 'vitest';
import app, { type Env } from './index.js';
import { createMockD1 } from './test-setup.js';

describe('Módulos de Receitas e Configurações de Custos - Integração', () => {
  let env: Env;
  let farinhaId: string;
  let chocolateId: string;
  let brigadeiroRecipeId: string;
  let boloRecipeId: string;
  let feeId: string;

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

    // Farinha: 1kg por R$ 6,00 → 0,6 centavos/g → 300g = 180 centavos (R$ 1,80)
    const farinha = await request('/api/ingredients', {
      method: 'POST',
      body: {
        name: 'Farinha de Trigo',
        category: 'Farinha',
        type: 'raw_material',
        purchase_price_cents: 600,
        purchase_quantity: 1,
        purchase_unit: 'kg',
        reference_unit: 'g',
      },
    });
    farinhaId = farinha.data.data.id;

    // Chocolate: 1kg por R$ 40,00 → 4 centavos/g → 200g = 800 centavos (R$ 8,00)
    const chocolate = await request('/api/ingredients', {
      method: 'POST',
      body: {
        name: 'Chocolate Nobre',
        category: 'Chocolate',
        type: 'raw_material',
        purchase_price_cents: 4000,
        purchase_quantity: 1,
        purchase_unit: 'kg',
        reference_unit: 'g',
      },
    });
    chocolateId = chocolate.data.data.id;
  });

  describe('Configurações de Custos e Taxas', () => {
    it('Deve buscar e atualizar configurações de mão de obra e custos fixos', async () => {
      const getRes = await request('/api/settings/pricing');
      expect(getRes.status).toBe(200);
      expect(getRes.data.data.hourly_rate_cents).toBe(2500);

      // Hora: R$ 20,00 (2000c); Fixos: R$ 1.600,00 (160000c) / 160h = R$ 10,00/h (1000c)
      const putRes = await request('/api/settings/pricing', {
        method: 'PUT',
        body: {
          hourly_rate_cents: 2000,
          monthly_fixed_costs_cents: 160000,
          productive_hours_monthly: 160,
          default_markup: 0.6,
          default_margin: 0.35,
        },
      });
      expect(putRes.status).toBe(200);
      expect(putRes.data.data.hourly_rate_cents).toBe(2000);
      expect(putRes.data.data.fixed_cost_per_hour_cents).toBe(1000);
    });

    it('Deve criar, atualizar e excluir taxas de venda', async () => {
      const createRes = await request('/api/settings/fees', {
        method: 'POST',
        body: { name: 'Maquininha Crédito', percentage: 0.0499, active: true },
      });
      expect(createRes.status).toBe(201);
      feeId = createRes.data.data.id;

      const listRes = await request('/api/settings/fees');
      expect(listRes.status).toBe(200);
      expect(listRes.data.data.length).toBe(1);

      const updateRes = await request(`/api/settings/fees/${feeId}`, {
        method: 'PUT',
        body: { active: false },
      });
      expect(updateRes.status).toBe(200);
      expect(updateRes.data.data.active).toBe(false);

      const delRes = await request(`/api/settings/fees/${feeId}`, { method: 'DELETE' });
      expect(delRes.status).toBe(200);
    });
  });

  describe('Receitas e Sub-receitas', () => {
    it('Deve criar receita com ingredientes, mão de obra e custo fixo rateado', async () => {
      // 200g chocolate = 800c; 1h mão de obra = 2000c; 1h custo fixo = 1000c -> total = 3800c
      // Rende 20 un -> 190c/un
      const res = await request('/api/recipes', {
        method: 'POST',
        body: {
          name: 'Brigadeiro Gourmet',
          category: 'recheio',
          yield_amount: 20,
          yield_unit: 'un',
          labor_hours: 1,
          ingredients: [{ ingredient_id: chocolateId, quantity: 200, unit: 'g' }],
        },
      });

      expect(res.status).toBe(201);
      brigadeiroRecipeId = res.data.data.id;
      expect(res.data.data.cost_summary.ingredients_cost_cents).toBe(800);
      expect(res.data.data.cost_summary.labor_cost_cents).toBe(2000);
      expect(res.data.data.cost_summary.fixed_cost_cents).toBe(1000);
      expect(res.data.data.cost_summary.total_cost_cents).toBe(3800);
      expect(res.data.data.cost_summary.unit_cost_cents).toBe(190);
    });

    it('Deve somar gastos miúdos só sobre os ingredientes e permitir alterar', async () => {
      // 200g chocolate = 800c; 10% de gastos miúdos = 80c; sem tempo -> 880c
      const res = await request('/api/recipes', {
        method: 'POST',
        body: {
          name: 'Com gastos miúdos',
          yield_amount: 10,
          yield_unit: 'un',
          misc_percentage: 0.1,
          ingredients: [{ ingredient_id: chocolateId, quantity: 200, unit: 'g' }],
        },
      });
      expect(res.status).toBe(201);
      expect(res.data.data.cost_summary.misc_cost_cents).toBe(80);
      expect(res.data.data.cost_summary.total_cost_cents).toBe(880);

      const put = await request(`/api/recipes/${res.data.data.id}`, {
        method: 'PUT',
        body: { misc_percentage: 0 },
      });
      expect(put.data.data.cost_summary.total_cost_cents).toBe(800);
    });

    it('Deve criar receita composta usando sub-receita', async () => {
      // 300g farinha = 180c + 10 un brigadeiro (metade da receita = 1900c) + 0.5h (1000c MO + 500c fixo) = 3580c
      const res = await request('/api/recipes', {
        method: 'POST',
        body: {
          name: 'Bolo Recheado',
          category: 'bolo',
          yield_amount: 1,
          yield_unit: 'un',
          labor_hours: 0.5,
          ingredients: [{ ingredient_id: farinhaId, quantity: 300, unit: 'g' }],
          components: [{ child_recipe_id: brigadeiroRecipeId, quantity: 10, unit: 'un' }],
        },
      });

      expect(res.status).toBe(201);
      boloRecipeId = res.data.data.id;
      expect(res.data.data.cost_summary.ingredients_cost_cents).toBe(180);
      expect(res.data.data.cost_summary.sub_recipes_cost_cents).toBe(1900);
      expect(res.data.data.cost_summary.total_cost_cents).toBe(3580);
    });

    it('Deve impedir referência circular entre receitas', async () => {
      const res = await request(`/api/recipes/${brigadeiroRecipeId}`, {
        method: 'PUT',
        body: {
          components: [{ child_recipe_id: boloRecipeId, quantity: 1, unit: 'un' }],
        },
      });
      expect(res.status).toBe(400);
      expect(res.data.error).toContain('circular');
    });

    it('Deve rejeitar unidade incompatível em ingrediente da receita', async () => {
      const res = await request('/api/recipes', {
        method: 'POST',
        body: {
          name: 'Receita Inválida',
          yield_amount: 1,
          yield_unit: 'un',
          ingredients: [{ ingredient_id: farinhaId, quantity: 200, unit: 'ml' }],
        },
      });
      expect(res.status).toBe(400);
    });

    it('Deve excluir logicamente uma receita', async () => {
      const res = await request(`/api/recipes/${boloRecipeId}`, { method: 'DELETE' });
      expect(res.status).toBe(200);

      const getRes = await request(`/api/recipes/${boloRecipeId}`);
      expect(getRes.status).toBe(404);
    });
  });
});
