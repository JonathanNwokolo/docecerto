import { Hono } from 'hono';
import type { AppVariables, Env } from '../index.js';
import { IngredientRepository } from '../repositories/ingredient.repository.js';
import { createIngredientSchema, updateIngredientSchema } from '@doce-certo/contracts';
import { areUnitsCompatible } from '@doce-certo/core';

const ingredients = new Hono<{ Bindings: Env; Variables: AppVariables }>();

export const DEV_USER_ID = '00000000-0000-0000-0000-000000000001';

// List all ingredients
ingredients.get('/', async (c) => {
  const repo = new IngredientRepository(c.env.DB);
  const items = await repo.list(c.get('userId'));
  return c.json({ data: items });
});

// Get ingredient by ID
ingredients.get('/:id', async (c) => {
  const repo = new IngredientRepository(c.env.DB);
  const item = await repo.getById(c.req.param('id'));
  if (!item) {
    return c.json({ error: 'Ingrediente não encontrado' }, 404);
  }
  return c.json({ data: item });
});

// Create ingredient
ingredients.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = createIngredientSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  if (!areUnitsCompatible(parsed.data.purchase_unit, parsed.data.reference_unit)) {
    return c.json(
      {
        error: `Unidade de compra (${parsed.data.purchase_unit}) incompatível com unidade de uso (${parsed.data.reference_unit})`,
      },
      400
    );
  }

  const repo = new IngredientRepository(c.env.DB);
  const item = await repo.create(c.get('userId'), parsed.data);
  return c.json({ data: item }, 201);
});

// Update ingredient
ingredients.put('/:id', async (c) => {
  const body = await c.req.json();
  const parsed = updateIngredientSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  const repo = new IngredientRepository(c.env.DB);
  const existing = await repo.getById(c.req.param('id'));
  if (!existing) {
    return c.json({ error: 'Ingrediente não encontrado' }, 404);
  }

  const nextPurchaseUnit = parsed.data.purchase_unit ?? existing.purchase_unit;
  const nextReferenceUnit = parsed.data.reference_unit ?? existing.reference_unit;

  if (!areUnitsCompatible(nextPurchaseUnit, nextReferenceUnit)) {
    return c.json(
      {
        error: `Unidade de compra (${nextPurchaseUnit}) incompatível com unidade de uso (${nextReferenceUnit})`,
      },
      400
    );
  }

  const item = await repo.update(c.req.param('id'), parsed.data);
  return c.json({ data: item });
});

// Soft delete ingredient
ingredients.delete('/:id', async (c) => {
  const repo = new IngredientRepository(c.env.DB);
  const deleted = await repo.softDelete(c.req.param('id'));

  if (!deleted) {
    return c.json({ error: 'Ingrediente não encontrado' }, 404);
  }

  return c.json({ success: true });
});

// Get price history
ingredients.get('/:id/history', async (c) => {
  const repo = new IngredientRepository(c.env.DB);
  const item = await repo.getById(c.req.param('id'));

  if (!item) {
    return c.json({ error: 'Ingrediente não encontrado' }, 404);
  }

  const history = await repo.getPriceHistory(c.req.param('id'));
  return c.json({ data: history });
});

export default ingredients;
