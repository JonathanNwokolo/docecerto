import { z } from 'zod';

// Unit enums
export const purchaseUnitSchema = z.enum(['kg', 'g', 'L', 'ml', 'un']);
export const referenceUnitSchema = z.enum(['kg', 'g', 'L', 'ml', 'un']);
export const ingredientTypeSchema = z.enum(['raw_material', 'packaging']);
export const pricingMethodSchema = z.enum(['markup', 'margin']);
export const componentTypeSchema = z.enum(['recipe', 'ingredient', 'packaging']);

// Ingredient schema
export const ingredientSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(100),
  type: ingredientTypeSchema,
  purchase_price_cents: z.number().int().min(0),
  purchase_quantity: z.number().positive(),
  purchase_unit: purchaseUnitSchema,
  reference_unit: referenceUnitSchema,
  loss_percentage: z.number().min(0).lt(1).default(0),
  last_purchase_date: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  deleted_at: z.string().datetime().nullable().optional(),
});

export const createIngredientSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(100),
  type: ingredientTypeSchema,
  purchase_price_cents: z.number().int().min(0),
  purchase_quantity: z.number().positive(),
  purchase_unit: purchaseUnitSchema,
  reference_unit: referenceUnitSchema,
  loss_percentage: z.number().min(0).lt(1).default(0),
  last_purchase_date: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
});

export const updateIngredientSchema = createIngredientSchema.partial();

// Recipe schema
export const recipeSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1).max(200),
  category: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  yield_amount: z.number().positive(),
  yield_unit: z.string().min(1).max(50),
  prep_time_minutes: z.number().int().min(0).optional(),
  labor_hours: z.number().min(0).optional(),
  notes: z.string().max(2000).optional(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  deleted_at: z.string().datetime().nullable().optional(),
});

// Recipe item inputs
export const recipeIngredientInputSchema = z.object({
  ingredient_id: z.string().uuid(),
  quantity: z.number().positive(),
  unit: purchaseUnitSchema,
  notes: z.string().max(500).optional(),
});

export const recipeComponentInputSchema = z.object({
  child_recipe_id: z.string().uuid(),
  quantity: z.number().positive(),
  unit: z.string().min(1).max(50),
  sort_order: z.number().int().min(0).default(0),
});

export const createRecipeSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  yield_amount: z.number().positive(),
  yield_unit: z.string().min(1).max(50),
  prep_time_minutes: z.number().int().min(0).optional(),
  labor_hours: z.number().min(0).optional(),
  notes: z.string().max(2000).optional(),
  ingredients: z.array(recipeIngredientInputSchema).optional(),
  components: z.array(recipeComponentInputSchema).optional(),
});

export const updateRecipeSchema = createRecipeSchema.partial();

// Product schema
export const productSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1).max(200),
  category: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  image_url: z.string().url().optional(),
  pricing_method: pricingMethodSchema.default('markup'),
  markup_percentage: z.number().min(0).optional(),
  margin_percentage: z.number().min(0).lt(1).optional(),
  sale_price_cents: z.number().int().min(0).optional(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  deleted_at: z.string().datetime().nullable().optional(),
});

export const productComponentInputSchema = z
  .object({
    component_type: componentTypeSchema,
    recipe_id: z.string().uuid().optional(),
    ingredient_id: z.string().uuid().optional(),
    quantity: z.number().positive(),
    unit: z.string().min(1).max(50),
  })
  .refine(
    (data) =>
      (data.component_type === 'recipe' && Boolean(data.recipe_id)) ||
      ((data.component_type === 'ingredient' || data.component_type === 'packaging') &&
        Boolean(data.ingredient_id)),
    {
      message: 'Componente deve referenciar uma receita ou um ingrediente conforme o tipo',
    }
  );

export const createProductSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  image_url: z.string().url().optional(),
  pricing_method: pricingMethodSchema.default('markup'),
  markup_percentage: z.number().min(0).optional(),
  margin_percentage: z.number().min(0).lt(1).optional(),
  sale_price_cents: z.number().int().min(0).optional(),
  components: z.array(productComponentInputSchema).optional(),
});

export const updateProductSchema = createProductSchema.partial();

export const pricingCalculateSchema = z.object({
  cost_cents: z.number().int().min(0),
  pricing_method: pricingMethodSchema,
  markup_percentage: z.number().min(0).optional(),
  margin_percentage: z.number().min(0).lt(1).optional(),
  fee_percentage: z.number().min(0).lt(1).default(0),
  custom_sale_price_cents: z.number().int().min(0).optional(),
});

// Pricing settings schema
export const pricingSettingsSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  hourly_rate_cents: z.number().int().min(0).default(0),
  monthly_fixed_costs_cents: z.number().int().min(0).default(0),
  productive_hours_monthly: z.number().positive().default(160),
  default_markup: z.number().min(0).default(0.5),
  default_margin: z.number().min(0).lt(1).default(0.3),
  updated_at: z.string().datetime(),
});

export const updatePricingSettingsSchema = z.object({
  hourly_rate_cents: z.number().int().min(0).optional(),
  monthly_fixed_costs_cents: z.number().int().min(0).optional(),
  productive_hours_monthly: z.number().positive().optional(),
  default_markup: z.number().min(0).optional(),
  default_margin: z.number().min(0).lt(1).optional(),
});

// Sales fee schema
export const salesFeeSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1).max(100),
  percentage: z.number().min(0).lt(1),
  active: z.boolean().default(true),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const createSalesFeeSchema = z.object({
  name: z.string().min(1).max(100),
  percentage: z.number().min(0).lt(1),
  active: z.boolean().default(true),
});

export const updateSalesFeeSchema = createSalesFeeSchema.partial();

// Sales
export const createSaleSchema = z.object({
  product_id: z.string().min(1),
  quantity: z.number().int().min(1).max(100000),
  unit_price_cents: z.number().int().min(0).optional(),
  sold_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (AAAA-MM-DD)'),
  notes: z.string().max(500).optional().nullable(),
});

// Type exports
export type Ingredient = z.infer<typeof ingredientSchema>;
export type CreateIngredient = z.infer<typeof createIngredientSchema>;
export type UpdateIngredient = z.infer<typeof updateIngredientSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
export type CreateRecipe = z.infer<typeof createRecipeSchema>;
export type UpdateRecipe = z.infer<typeof updateRecipeSchema>;
export type Product = z.infer<typeof productSchema>;
export type CreateProduct = z.infer<typeof createProductSchema>;
export type UpdateProduct = z.infer<typeof updateProductSchema>;
export type PricingSettings = z.infer<typeof pricingSettingsSchema>;
export type UpdatePricingSettings = z.infer<typeof updatePricingSettingsSchema>;
export type SalesFee = z.infer<typeof salesFeeSchema>;
export type CreateSalesFee = z.infer<typeof createSalesFeeSchema>;
export type UpdateSalesFee = z.infer<typeof updateSalesFeeSchema>;
export type CreateSale = z.infer<typeof createSaleSchema>;
