import { describe, it, expect, beforeAll } from 'vitest';
import app, { type Env } from './index.js';
import { createMockD1 } from './test-setup.js';

describe('Módulo de Ingredientes - Integração', () => {
  let env: Env;
  let createdIngredientId: string;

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

  beforeAll(() => {
    env = {
      DB: createMockD1(),
      AUTH_SECRET: 'test-secret',
    };
  });

  describe('CRUD Completo', () => {
    it('Deve criar um ingrediente com cálculo de custo unitário', async () => {
      const res = await request('/api/ingredients', {
        method: 'POST',
        body: {
          name: 'Farinha de Trigo',
          category: 'farinha',
          type: 'raw_material',
          purchase_price_cents: 600,
          purchase_quantity: 1000,
          purchase_unit: 'g',
          reference_unit: 'g',
          loss_percentage: 0,
        },
      });

      expect(res.status).toBe(201);
      expect(res.data.data.name).toBe('Farinha de Trigo');
      expect(res.data.data.unit_cost_cents).toBe(1);
      expect(res.data.data.unit_cost_exact_cents).toBe(0.6);
      createdIngredientId = res.data.data.id;
    });

    it('Deve listar ingredientes cadastrados', async () => {
      const res = await request('/api/ingredients');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.data.data)).toBe(true);
      expect(res.data.data.length).toBeGreaterThan(0);
    });

    it('Deve consultar detalhes do ingrediente por ID', async () => {
      const res = await request(`/api/ingredients/${createdIngredientId}`);
      expect(res.status).toBe(200);
      expect(res.data.data.id).toBe(createdIngredientId);
      expect(res.data.data.purchase_price_cents).toBe(600);
    });

    it('Deve editar ingrediente e registrar histórico de preço', async () => {
      const res = await request(`/api/ingredients/${createdIngredientId}`, {
        method: 'PUT',
        body: { purchase_price_cents: 700 },
      });

      expect(res.status).toBe(200);
      expect(res.data.data.purchase_price_cents).toBe(700);

      const historyRes = await request(`/api/ingredients/${createdIngredientId}/history`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.data.data.length).toBe(2);
      expect(historyRes.data.data[0].price_cents).toBe(700);
      expect(historyRes.data.data[1].price_cents).toBe(600);
    });

    it('Deve excluir logicamente o ingrediente', async () => {
      const res = await request(`/api/ingredients/${createdIngredientId}`, { method: 'DELETE' });
      expect(res.status).toBe(200);

      const listRes = await request('/api/ingredients');
      const found = listRes.data.data.find((i: { id: string }) => i.id === createdIngredientId);
      expect(found).toBeUndefined();
    });
  });

  describe('Regras Financeiras', () => {
    it('Custo por grama com conversão de kg para g: 1kg por R$6,00 = 0,6 centavos/g', async () => {
      const res = await request('/api/ingredients', {
        method: 'POST',
        body: {
          name: 'Açúcar',
          category: 'açúcar',
          type: 'raw_material',
          purchase_price_cents: 600,
          purchase_quantity: 1,
          purchase_unit: 'kg',
          reference_unit: 'g',
        },
      });
      expect(res.status).toBe(201);
      expect(res.data.data.unit_cost_cents).toBe(1);
      expect(res.data.data.unit_cost_exact_cents).toBe(0.6);
    });

    it('Perda de 10%: custo efetivo aumenta', async () => {
      const res = await request('/api/ingredients', {
        method: 'POST',
        body: {
          name: 'Chocolate com Perda',
          category: 'chocolate',
          type: 'raw_material',
          purchase_price_cents: 600,
          purchase_quantity: 1000,
          purchase_unit: 'g',
          reference_unit: 'g',
          loss_percentage: 0.1,
        },
      });
      expect(res.status).toBe(201);
      expect(res.data.data.unit_cost_exact_cents).toBeCloseTo(0.6667, 4);
    });
  });

  describe('Validações', () => {
    it('Deve rejeitar dados inválidos na criação', async () => {
      const res = await request('/api/ingredients', {
        method: 'POST',
        body: {
          name: '',
          category: 'teste',
          type: 'raw_material',
          purchase_price_cents: -100,
          purchase_quantity: 0,
          purchase_unit: 'g',
          reference_unit: 'g',
        },
      });
      expect(res.status).toBe(400);
    });

    it('Deve rejeitar unidades incompatíveis (massa para volume)', async () => {
      const res = await request('/api/ingredients', {
        method: 'POST',
        body: {
          name: 'Leite',
          category: 'laticínio',
          type: 'raw_material',
          purchase_price_cents: 500,
          purchase_quantity: 1,
          purchase_unit: 'kg',
          reference_unit: 'ml',
        },
      });
      expect(res.status).toBe(400);
    });

    it('Deve retornar 404 para ingrediente inexistente', async () => {
      const res = await request('/api/ingredients/00000000-0000-0000-0000-999999999999');
      expect(res.status).toBe(404);
    });
  });
});
