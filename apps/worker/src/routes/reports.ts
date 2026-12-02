import { Hono } from 'hono';
import type { AppVariables, Env } from '../index.js';
import { IngredientRepository } from '../repositories/ingredient.repository.js';
import { RecipeRepository } from '../repositories/recipe.repository.js';
import { ProductRepository } from '../repositories/product.repository.js';
import { SettingsRepository } from '../repositories/settings.repository.js';

const reports = new Hono<{ Bindings: Env; Variables: AppVariables }>();

reports.get('/summary', async (c) => {
  const userId = c.get('userId');
  const ingRepo = new IngredientRepository(c.env.DB);
  const recRepo = new RecipeRepository(c.env.DB);
  const prodRepo = new ProductRepository(c.env.DB);
  const setRepo = new SettingsRepository(c.env.DB);

  const [ingredients, recipes, products, fees, recentHistory] = await Promise.all([
    ingRepo.list(userId),
    recRepo.list(userId),
    prodRepo.list(userId),
    setRepo.listSalesFees(userId),
    c.env.DB.prepare(
      `SELECT h.id, h.ingredient_id, i.name AS ingredient_name,
              h.price_cents, h.quantity, h.unit, h.recorded_at
       FROM ingredient_price_history h
       INNER JOIN ingredients i ON i.id = h.ingredient_id
       WHERE i.user_id = ? AND i.deleted_at IS NULL
       ORDER BY h.recorded_at DESC, h.rowid DESC
       LIMIT 10`
    )
      .bind(userId)
      .all(),
  ]);

  const ranking = products
    .map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      total_cost_cents: p.cost_summary.total_cost_cents,
      effective_sale_price_cents: p.pricing_summary.effective_sale_price_cents,
      estimated_profit_cents: p.pricing_summary.estimated_profit_cents,
      profit_margin_percent: p.pricing_summary.profit_margin_percent,
      is_below_break_even: p.pricing_summary.is_below_break_even,
    }))
    .sort((a, b) => b.estimated_profit_cents - a.estimated_profit_cents);

  const avgMargin =
    ranking.length > 0
      ? Number(
          (
            ranking.reduce((acc, item) => acc + item.profit_margin_percent, 0) / ranking.length
          ).toFixed(2)
        )
      : 0;

  const avgProfit =
    ranking.length > 0
      ? Math.round(
          ranking.reduce((acc, item) => acc + item.estimated_profit_cents, 0) / ranking.length
        )
      : 0;

  const belowBreakEvenCount = ranking.filter((item) => item.is_below_break_even).length;
  const mostProfitable = ranking[0] ?? null;
  const lowestMargin =
    ranking.length > 0
      ? [...ranking].sort((a, b) => a.profit_margin_percent - b.profit_margin_percent)[0]
      : null;

  return c.json({
    data: {
      counts: {
        ingredients: ingredients.length,
        recipes: recipes.length,
        products: products.length,
        active_fees: fees.filter((f) => f.active).length,
      },
      pricing_overview: {
        average_margin_percent: avgMargin,
        average_profit_cents: avgProfit,
        products_below_break_even: belowBreakEvenCount,
        most_profitable_product: mostProfitable
          ? {
              id: mostProfitable.id,
              name: mostProfitable.name,
              estimated_profit_cents: mostProfitable.estimated_profit_cents,
              profit_margin_percent: mostProfitable.profit_margin_percent,
            }
          : null,
        lowest_margin_product: lowestMargin
          ? {
              id: lowestMargin.id,
              name: lowestMargin.name,
              estimated_profit_cents: lowestMargin.estimated_profit_cents,
              profit_margin_percent: lowestMargin.profit_margin_percent,
            }
          : null,
      },
      products_ranking: ranking,
      recent_price_changes: recentHistory.results ?? [],
    },
  });
});

export default reports;
