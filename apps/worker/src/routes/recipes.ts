import { Hono } from 'hono';
import type { AppVariables, Env } from '../index.js';
import { RecipeRepository, RecipeValidationError } from '../repositories/recipe.repository.js';
import { createRecipeSchema, updateRecipeSchema } from '@doce-certo/contracts';

const recipes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

recipes.get('/', async (c) => {
  const repo = new RecipeRepository(c.env.DB);
  const data = await repo.list(c.get('userId'));
  return c.json({ data });
});

recipes.get('/:id', async (c) => {
  const repo = new RecipeRepository(c.env.DB);
  const data = await repo.getById(c.req.param('id'), c.get('userId'));
  if (!data) {
    return c.json({ error: 'Receita não encontrada' }, 404);
  }
  return c.json({ data });
});

recipes.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = createRecipeSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  try {
    const repo = new RecipeRepository(c.env.DB);
    const data = await repo.create(c.get('userId'), parsed.data);
    return c.json({ data }, 201);
  } catch (err) {
    if (err instanceof RecipeValidationError) {
      return c.json({ error: err.message }, 400);
    }
    throw err;
  }
});

recipes.put('/:id', async (c) => {
  const body = await c.req.json();
  const parsed = updateRecipeSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  try {
    const repo = new RecipeRepository(c.env.DB);
    const data = await repo.update(c.req.param('id'), c.get('userId'), parsed.data);
    if (!data) {
      return c.json({ error: 'Receita não encontrada' }, 404);
    }
    return c.json({ data });
  } catch (err) {
    if (err instanceof RecipeValidationError) {
      return c.json({ error: err.message }, 400);
    }
    throw err;
  }
});

recipes.delete('/:id', async (c) => {
  const repo = new RecipeRepository(c.env.DB);
  const deleted = await repo.softDelete(c.req.param('id'), c.get('userId'));
  if (!deleted) {
    return c.json({ error: 'Receita não encontrada' }, 404);
  }
  return c.json({ success: true });
});

export default recipes;
