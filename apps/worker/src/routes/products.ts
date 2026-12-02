import { Hono } from 'hono';
import type { AppVariables, Env } from '../index.js';
import { ProductRepository, ProductValidationError } from '../repositories/product.repository.js';
import { createProductSchema, updateProductSchema } from '@doce-certo/contracts';

const products = new Hono<{ Bindings: Env; Variables: AppVariables }>();

products.get('/', async (c) => {
  const repo = new ProductRepository(c.env.DB);
  const data = await repo.list(c.get('userId'));
  return c.json({ data });
});

products.get('/:id', async (c) => {
  const repo = new ProductRepository(c.env.DB);
  const data = await repo.getById(c.req.param('id'), c.get('userId'));
  if (!data) {
    return c.json({ error: 'Produto não encontrado' }, 404);
  }
  return c.json({ data });
});

products.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = createProductSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  try {
    const repo = new ProductRepository(c.env.DB);
    const data = await repo.create(c.get('userId'), parsed.data);
    return c.json({ data }, 201);
  } catch (err) {
    if (err instanceof ProductValidationError) {
      return c.json({ error: err.message }, 400);
    }
    throw err;
  }
});

products.put('/:id', async (c) => {
  const body = await c.req.json();
  const parsed = updateProductSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  try {
    const repo = new ProductRepository(c.env.DB);
    const data = await repo.update(c.req.param('id'), c.get('userId'), parsed.data);
    if (!data) {
      return c.json({ error: 'Produto não encontrado' }, 404);
    }
    return c.json({ data });
  } catch (err) {
    if (err instanceof ProductValidationError) {
      return c.json({ error: err.message }, 400);
    }
    throw err;
  }
});

products.delete('/:id', async (c) => {
  const repo = new ProductRepository(c.env.DB);
  const deleted = await repo.softDelete(c.req.param('id'), c.get('userId'));
  if (!deleted) {
    return c.json({ error: 'Produto não encontrado' }, 404);
  }
  return c.json({ success: true });
});

products.get('/:id/history', async (c) => {
  const repo = new ProductRepository(c.env.DB);
  const history = await repo.getHistory(c.req.param('id'), c.get('userId'));
  if (!history) {
    return c.json({ error: 'Produto não encontrado' }, 404);
  }
  return c.json({ data: history });
});

products.post('/:id/snapshot', async (c) => {
  const repo = new ProductRepository(c.env.DB);
  const snapshot = await repo.createManualSnapshot(c.req.param('id'), c.get('userId'));
  if (!snapshot) {
    return c.json({ error: 'Produto não encontrado' }, 404);
  }
  return c.json({ data: snapshot }, 201);
});

export default products;
