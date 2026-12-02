import { Hono } from 'hono';
import type { AppVariables, Env } from '../index.js';
import { SettingsRepository } from '../repositories/settings.repository.js';
import {
  updatePricingSettingsSchema,
  createSalesFeeSchema,
  updateSalesFeeSchema,
} from '@doce-certo/contracts';

const settings = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// Pricing settings
settings.get('/pricing', async (c) => {
  const repo = new SettingsRepository(c.env.DB);
  const data = await repo.getPricingSettings(c.get('userId'));
  return c.json({ data });
});

settings.put('/pricing', async (c) => {
  const body = await c.req.json();
  const parsed = updatePricingSettingsSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  const repo = new SettingsRepository(c.env.DB);
  const data = await repo.updatePricingSettings(c.get('userId'), parsed.data);
  return c.json({ data });
});

// Sales fees
settings.get('/fees', async (c) => {
  const repo = new SettingsRepository(c.env.DB);
  const data = await repo.listSalesFees(c.get('userId'));
  return c.json({ data });
});

settings.post('/fees', async (c) => {
  const body = await c.req.json();
  const parsed = createSalesFeeSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  const repo = new SettingsRepository(c.env.DB);
  const data = await repo.createSalesFee(c.get('userId'), parsed.data);
  return c.json({ data }, 201);
});

settings.put('/fees/:id', async (c) => {
  const body = await c.req.json();
  const parsed = updateSalesFeeSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  const repo = new SettingsRepository(c.env.DB);
  const data = await repo.updateSalesFee(c.req.param('id'), c.get('userId'), parsed.data);
  if (!data) {
    return c.json({ error: 'Taxa não encontrada' }, 404);
  }
  return c.json({ data });
});

settings.delete('/fees/:id', async (c) => {
  const repo = new SettingsRepository(c.env.DB);
  const deleted = await repo.deleteSalesFee(c.req.param('id'), c.get('userId'));
  if (!deleted) {
    return c.json({ error: 'Taxa não encontrada' }, 404);
  }
  return c.json({ success: true });
});

export default settings;
