import type {
  CreateIngredient,
  UpdateIngredient,
  UpdatePricingSettings,
  CreateSalesFee,
  UpdateSalesFee,
} from '@doce-certo/contracts';

export interface IngredientDTO {
  id: string;
  user_id: string;
  name: string;
  category: string;
  type: 'raw_material' | 'packaging';
  purchase_price_cents: number;
  purchase_quantity: number;
  purchase_unit: 'kg' | 'g' | 'L' | 'ml' | 'un';
  reference_unit: 'kg' | 'g' | 'L' | 'ml' | 'un';
  loss_percentage: number;
  last_purchase_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  unit_cost_cents: number;
  unit_cost_exact_cents: number;
}

export interface IngredientPriceHistoryDTO {
  id: string;
  ingredient_id: string;
  price_cents: number;
  quantity: number;
  unit: string;
  recorded_at: string;
  source: string;
}

export interface RecipeIngredientItemDTO {
  id?: string;
  ingredient_id: string;
  ingredient_name?: string;
  quantity: number;
  unit: string;
  notes?: string | null;
  cost_cents?: number;
}

export interface RecipeComponentItemDTO {
  id?: string;
  child_recipe_id: string;
  child_recipe_name?: string;
  quantity: number;
  unit: string;
  sort_order?: number;
  cost_cents?: number;
}

export interface RecipeDTO {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  description: string | null;
  yield_amount: number;
  yield_unit: string;
  prep_time_minutes: number | null;
  labor_hours: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  ingredients: RecipeIngredientItemDTO[];
  components: RecipeComponentItemDTO[];
  cost_summary: {
    ingredients_cost_cents: number;
    sub_recipes_cost_cents: number;
    labor_cost_cents: number;
    fixed_cost_cents: number;
    total_cost_cents: number;
    unit_cost_cents: number;
  };
}

export interface CreateRecipePayload {
  name: string;
  category?: string;
  description?: string;
  yield_amount: number;
  yield_unit: string;
  prep_time_minutes?: number;
  labor_hours?: number;
  notes?: string;
  ingredients?: Array<{
    ingredient_id: string;
    quantity: number;
    unit: string;
    notes?: string;
  }>;
  components?: Array<{
    child_recipe_id: string;
    quantity: number;
    unit: string;
    sort_order?: number;
  }>;
}

export interface PricingSettingsDTO {
  id: string;
  user_id: string;
  hourly_rate_cents: number;
  monthly_fixed_costs_cents: number;
  productive_hours_monthly: number;
  default_markup: number;
  default_margin: number;
  updated_at: string;
  fixed_cost_per_hour_cents: number;
}

export interface SalesFeeDTO {
  id: string;
  user_id: string;
  name: string;
  percentage: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductComponentItemDTO {
  id: string;
  component_type: 'recipe' | 'ingredient' | 'packaging';
  recipe_id: string | null;
  ingredient_id: string | null;
  name: string;
  quantity: number;
  unit: string;
  cost_cents: number;
}

export interface ProductDTO {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  description: string | null;
  pricing_method: 'markup' | 'margin';
  markup_percentage: number | null;
  margin_percentage: number | null;
  sale_price_cents: number | null;
  created_at: string;
  updated_at: string;
  components: ProductComponentItemDTO[];
  cost_summary: {
    recipes_cost_cents: number;
    ingredients_cost_cents: number;
    packaging_cost_cents: number;
    total_cost_cents: number;
  };
  pricing_summary: {
    active_fees_percentage: number;
    suggested_price_cents: number;
    break_even_price_cents: number;
    effective_sale_price_cents: number;
    fee_amount_cents: number;
    net_revenue_cents: number;
    estimated_profit_cents: number;
    profit_margin_percent: number;
    return_on_cost_percent: number;
    is_below_break_even: boolean;
    pricing_error: string | null;
  };
}

export interface CreateProductPayload {
  name: string;
  category?: string;
  description?: string;
  pricing_method: 'markup' | 'margin';
  markup_percentage?: number;
  margin_percentage?: number;
  sale_price_cents?: number;
  components?: Array<{
    component_type: 'recipe' | 'ingredient' | 'packaging';
    recipe_id?: string;
    ingredient_id?: string;
    quantity: number;
    unit: string;
  }>;
}

export interface ProductHistoryDTO {
  price_history: Array<{
    id: string;
    sale_price_cents: number;
    cost_cents: number;
    markup_percentage: number | null;
    margin_percentage: number | null;
    fees_applied: string | null;
    recorded_at: string;
  }>;
  cost_snapshots: Array<{
    id: string;
    total_cost_cents: number;
    breakdown_json: string;
    snapshot_at: string;
  }>;
}

export interface ReportsSummaryDTO {
  counts: {
    ingredients: number;
    recipes: number;
    products: number;
    active_fees: number;
  };
  pricing_overview: {
    average_margin_percent: number;
    average_profit_cents: number;
    products_below_break_even: number;
    most_profitable_product: { id: string; name: string; estimated_profit_cents: number; profit_margin_percent: number } | null;
    lowest_margin_product: { id: string; name: string; estimated_profit_cents: number; profit_margin_percent: number } | null;
  };
  products_ranking: Array<{
    id: string;
    name: string;
    category: string | null;
    total_cost_cents: number;
    effective_sale_price_cents: number;
    estimated_profit_cents: number;
    profit_margin_percent: number;
    is_below_break_even: boolean;
  }>;
  recent_price_changes: Array<{
    id: string;
    ingredient_id: string;
    ingredient_name: string;
    price_cents: number;
    quantity: number;
    unit: string;
    recorded_at: string;
  }>;
}

export interface BackupPayloadDTO {
  version: string;
  exported_at: string;
  data: Record<string, unknown[]>;
}

export interface AuthStatusDTO {
  configured: boolean;
  authenticated: boolean;
  user: {
    id: string;
    email: string;
    name: string | null;
  } | null;
}

export interface SaleDTO {
  id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price_cents: number;
  unit_cost_cents: number;
  sold_at: string;
  notes: string | null;
  created_at: string;
  total_cents: number;
  total_cost_cents: number;
  profit_cents: number;
}

export interface SalesSummaryDTO {
  month: string;
  sales_count: number;
  items_sold: number;
  revenue_cents: number;
  cost_cents: number;
  profit_cents: number;
  margin_percent: number;
  top_products: { name: string; quantity: number; revenue_cents: number; profit_cents: number }[];
}

export interface CreateSalePayload {
  product_id: string;
  quantity: number;
  unit_price_cents?: number;
  sold_at: string;
  notes?: string | null;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Default: same-origin `/api` (Vercel rewrite in prod, Vite proxy in dev) so the
// session cookie is first-party and works on Safari/iPhone. Set VITE_API_BASE_URL
// only to call a cross-origin API directly.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(payload.error || 'Erro ao comunicar com o servidor', res.status);
  }
  return payload as T;
}

export const api = {
  // Auth
  getAuthStatus: async (): Promise<AuthStatusDTO> => {
    const res = await request<{ data: AuthStatusDTO }>('/api/auth/status');
    return res.data;
  },
  register: async (data: { name: string; email: string; password: string }) => {
    const res = await request<{ data: { user: NonNullable<AuthStatusDTO['user']> } }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
    return res.data;
  },
  login: async (data: { email: string; password: string }) => {
    const res = await request<{ data: { user: NonNullable<AuthStatusDTO['user']> } }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
    return res.data;
  },
  logout: async (): Promise<void> => {
    await request('/api/auth/logout', { method: 'POST' });
  },

  // Ingredients
  listIngredients: async (): Promise<IngredientDTO[]> => {
    const res = await request<{ data: IngredientDTO[] }>('/api/ingredients');
    return res.data;
  },
  createIngredient: async (data: CreateIngredient): Promise<IngredientDTO> => {
    const res = await request<{ data: IngredientDTO }>('/api/ingredients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  updateIngredient: async (id: string, data: UpdateIngredient): Promise<IngredientDTO> => {
    const res = await request<{ data: IngredientDTO }>(`/api/ingredients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  deleteIngredient: async (id: string): Promise<void> => {
    await request(`/api/ingredients/${id}`, { method: 'DELETE' });
  },
  getIngredientHistory: async (id: string): Promise<IngredientPriceHistoryDTO[]> => {
    const res = await request<{ data: IngredientPriceHistoryDTO[] }>(
      `/api/ingredients/${id}/history`
    );
    return res.data;
  },

  // Recipes
  listRecipes: async (): Promise<RecipeDTO[]> => {
    const res = await request<{ data: RecipeDTO[] }>('/api/recipes');
    return res.data;
  },
  getRecipe: async (id: string): Promise<RecipeDTO> => {
    const res = await request<{ data: RecipeDTO }>(`/api/recipes/${id}`);
    return res.data;
  },
  createRecipe: async (data: CreateRecipePayload): Promise<RecipeDTO> => {
    const res = await request<{ data: RecipeDTO }>('/api/recipes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  updateRecipe: async (id: string, data: Partial<CreateRecipePayload>): Promise<RecipeDTO> => {
    const res = await request<{ data: RecipeDTO }>(`/api/recipes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  deleteRecipe: async (id: string): Promise<void> => {
    await request(`/api/recipes/${id}`, { method: 'DELETE' });
  },

  // Pricing Settings & Sales Fees
  getPricingSettings: async (): Promise<PricingSettingsDTO> => {
    const res = await request<{ data: PricingSettingsDTO }>('/api/settings/pricing');
    return res.data;
  },
  updatePricingSettings: async (data: UpdatePricingSettings): Promise<PricingSettingsDTO> => {
    const res = await request<{ data: PricingSettingsDTO }>('/api/settings/pricing', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  listSalesFees: async (): Promise<SalesFeeDTO[]> => {
    const res = await request<{ data: SalesFeeDTO[] }>('/api/settings/fees');
    return res.data;
  },
  createSalesFee: async (data: CreateSalesFee): Promise<SalesFeeDTO> => {
    const res = await request<{ data: SalesFeeDTO }>('/api/settings/fees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  updateSalesFee: async (id: string, data: UpdateSalesFee): Promise<SalesFeeDTO> => {
    const res = await request<{ data: SalesFeeDTO }>(`/api/settings/fees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  deleteSalesFee: async (id: string): Promise<void> => {
    await request(`/api/settings/fees/${id}`, { method: 'DELETE' });
  },

  // Products
  listProducts: async (): Promise<ProductDTO[]> => {
    const res = await request<{ data: ProductDTO[] }>('/api/products');
    return res.data;
  },
  createProduct: async (data: CreateProductPayload): Promise<ProductDTO> => {
    const res = await request<{ data: ProductDTO }>('/api/products', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  updateProduct: async (id: string, data: Partial<CreateProductPayload>): Promise<ProductDTO> => {
    const res = await request<{ data: ProductDTO }>(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  deleteProduct: async (id: string): Promise<void> => {
    await request(`/api/products/${id}`, { method: 'DELETE' });
  },
  getProductHistory: async (id: string): Promise<ProductHistoryDTO> => {
    const res = await request<{ data: ProductHistoryDTO }>(`/api/products/${id}/history`);
    return res.data;
  },

  // Sales
  listSales: async (month: string): Promise<{ sales: SaleDTO[]; summary: SalesSummaryDTO }> => {
    const res = await request<{ data: { sales: SaleDTO[]; summary: SalesSummaryDTO } }>(
      `/api/sales?month=${encodeURIComponent(month)}`
    );
    return res.data;
  },
  createSale: async (data: CreateSalePayload): Promise<SaleDTO> => {
    const res = await request<{ data: SaleDTO }>('/api/sales', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.data;
  },
  deleteSale: async (id: string): Promise<void> => {
    await request(`/api/sales/${id}`, { method: 'DELETE' });
  },

  // Reports & Backup
  getReportsSummary: async (): Promise<ReportsSummaryDTO> => {
    const res = await request<{ data: ReportsSummaryDTO }>('/api/reports/summary');
    return res.data;
  },
  exportBackup: async (): Promise<BackupPayloadDTO> => {
    return request<BackupPayloadDTO>('/api/backup/export');
  },
  restoreBackup: async (backup: BackupPayloadDTO): Promise<{ restored: boolean; counts: Record<string, number> }> => {
    const res = await request<{ data: { restored: boolean; counts: Record<string, number> } }>(
      '/api/backup/restore',
      {
        method: 'POST',
        body: JSON.stringify(backup),
      }
    );
    return res.data;
  },
};
