import { Hono } from 'hono';
import { createSaleSchema } from '@doce-certo/contracts';
import type { AppVariables, Env } from '../index.js';
import { SaleRepository, SaleValidationError } from '../repositories/sale.repository.js';

const sales = new Hono<{ Bindings: Env; Variables: AppVariables }>();

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

// GET /api/sales?month=YYYY-MM -> sales of the month + summary
sales.get('/', async (c) => {
  const month = c.req.query('month') ?? currentMonth();
  if (!MONTH_RE.test(month)) {
    return c.json({ error: 'Mês inválido (use AAAA-MM)' }, 400);
  }
  const repo = new SaleRepository(c.env.DB);
  const list = await repo.listByMonth(c.get('userId'), month);
  return c.json({ data: { sales: list, summary: repo.summarize(month, list) } });
});

sales.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createSaleSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }
  try {
    const data = await new SaleRepository(c.env.DB).create(c.get('userId'), parsed.data);
    return c.json({ data }, 201);
  } catch (err) {
    if (err instanceof SaleValidationError) {
      return c.json({ error: err.message }, 400);
    }
    throw err;
  }
});

sales.delete('/:id', async (c) => {
  const deleted = await new SaleRepository(c.env.DB).delete(c.req.param('id'), c.get('userId'));
  if (!deleted) {
    return c.json({ error: 'Venda não encontrada' }, 404);
  }
  return c.json({ success: true });
});

export default sales;
