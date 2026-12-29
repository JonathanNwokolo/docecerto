import type { ProductDTO, RecipeDTO } from '../services/api';

/**
 * True when ingredients got more expensive since the price was last set, and the current
 * price no longer reaches the profit the user chose. Ignores changes under 1%.
 */
export function needsNewPrice(p: ProductDTO): boolean {
  if (p.sale_price_cents === null || p.last_priced_cost_cents === null) return false;
  const increase = p.cost_summary.total_cost_cents - p.last_priced_cost_cents;
  return (
    increase > 0 &&
    increase >= p.last_priced_cost_cents * 0.01 &&
    p.pricing_summary.suggested_price_cents > p.sale_price_cents
  );
}

/**
 * Recipe behind a product when the whole product fits the calculator: one unit of a single
 * recipe, with no sub-recipes and not shared with other products. Otherwise null.
 */
export function calculatorRecipe(
  product: ProductDTO,
  products: ProductDTO[],
  recipes: RecipeDTO[]
): RecipeDTO | null {
  if (product.pricing_method !== 'markup' || product.components.length !== 1) return null;
  const [comp] = product.components;
  if (comp.component_type !== 'recipe' || comp.quantity !== 1) return null;
  const recipe = recipes.find((r) => r.id === comp.recipe_id);
  if (!recipe || recipe.components.length > 0 || recipe.ingredients.length === 0) return null;
  if (recipe.yield_unit !== 'un' || !Number.isInteger(recipe.yield_amount)) return null;
  const sharedWithProduct = products.some(
    (p) => p.id !== product.id && p.components.some((c) => c.recipe_id === recipe.id)
  );
  const sharedWithRecipe = recipes.some((r) =>
    r.components.some((c) => c.child_recipe_id === recipe.id)
  );
  return sharedWithProduct || sharedWithRecipe ? null : recipe;
}
