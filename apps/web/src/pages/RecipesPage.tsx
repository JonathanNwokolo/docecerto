import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, X, BookOpen, Clock, Layers } from 'lucide-react';
import {
  areUnitsCompatible,
  calculateLaborCost,
  calculateMiscCost,
  calculateUnitCost,
  calculateUsageCost,
  convertUnit,
} from '@doce-certo/core';
import {
  api,
  type IngredientDTO,
  type PricingSettingsDTO,
  type RecipeDTO,
} from '../services/api';
import { ChipPicker, MISC_OPTIONS, TIME_OPTIONS } from '../components/ChipPicker';
import { formatCents, numberToInput, parseDecimalBR } from '../utils/format';

type Unit = 'kg' | 'g' | 'L' | 'ml' | 'un';

const COMPATIBLE_UNITS: Record<Unit, Unit[]> = {
  kg: ['g', 'kg'],
  g: ['g', 'kg'],
  L: ['ml', 'L'],
  ml: ['ml', 'L'],
  un: ['un'],
};

const RECIPE_CATEGORIES = ['Massa', 'Recheio', 'Cobertura', 'Doce', 'Bolo', 'Outro'];

interface IngredientLine {
  ingredient_id: string;
  quantity: string;
  unit: Unit;
}

interface SubRecipeLine {
  child_recipe_id: string;
  quantity: string;
  unit: string;
}

interface RecipeFormState {
  name: string;
  category: string;
  yieldAmount: string;
  yieldUnit: string;
  laborHours: number;
  miscPercent: number;
  notes: string;
  ingredients: IngredientLine[];
  components: SubRecipeLine[];
}

const INITIAL_FORM: RecipeFormState = {
  name: '',
  category: 'Recheio',
  yieldAmount: '1',
  yieldUnit: 'un',
  laborHours: 0,
  miscPercent: 0,
  notes: '',
  ingredients: [],
  components: [],
};

export function RecipesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [recipes, setRecipes] = useState<RecipeDTO[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDTO[]>([]);
  const [settings, setSettings] = useState<PricingSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RecipeFormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadAll() {
    try {
      setLoading(true);
      setError(null);
      const [recData, ingData, setData] = await Promise.all([
        api.listRecipes(),
        api.listIngredients(),
        api.getPricingSettings(),
      ]);
      setRecipes(recData);
      setIngredients(ingData);
      setSettings(setData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar receitas');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (searchParams.get('nova') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  function openCreateModal() {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setShowForm(true);
  }

  function openEditModal(recipe: RecipeDTO) {
    setEditingId(recipe.id);
    setForm({
      name: recipe.name,
      category: recipe.category ?? 'Outro',
      yieldAmount: numberToInput(recipe.yield_amount),
      yieldUnit: recipe.yield_unit,
      laborHours: recipe.labor_hours ?? 0,
      miscPercent: Number((recipe.misc_percentage * 100).toFixed(2)),
      notes: recipe.notes ?? '',
      ingredients: recipe.ingredients.map((item) => ({
        ingredient_id: item.ingredient_id,
        quantity: numberToInput(item.quantity),
        unit: item.unit as Unit,
      })),
      components: recipe.components.map((comp) => ({
        child_recipe_id: comp.child_recipe_id,
        quantity: numberToInput(comp.quantity),
        unit: comp.unit,
      })),
    });
    setFormError(null);
    setShowForm(true);
  }

  function addIngredientLine() {
    if (ingredients.length === 0) return;
    const first = ingredients[0];
    setForm((prev) => ({
      ...prev,
      ingredients: [
        ...prev.ingredients,
        { ingredient_id: first.id, quantity: '100', unit: first.reference_unit },
      ],
    }));
  }

  function updateIngredientLine(index: number, patch: Partial<IngredientLine>) {
    setForm((prev) => {
      const next = [...prev.ingredients];
      const updated = { ...next[index], ...patch };
      if (patch.ingredient_id) {
        const ing = ingredients.find((i) => i.id === patch.ingredient_id);
        if (ing) updated.unit = ing.reference_unit;
      }
      next[index] = updated;
      return { ...prev, ingredients: next };
    });
  }

  function removeIngredientLine(index: number) {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== index),
    }));
  }

  const availableSubRecipes = useMemo(
    () => recipes.filter((r) => r.id !== editingId),
    [recipes, editingId]
  );

  function addSubRecipeLine() {
    if (availableSubRecipes.length === 0) return;
    const first = availableSubRecipes[0];
    setForm((prev) => ({
      ...prev,
      components: [
        ...prev.components,
        {
          child_recipe_id: first.id,
          quantity: numberToInput(first.yield_amount),
          unit: first.yield_unit,
        },
      ],
    }));
  }

  function updateSubRecipeLine(index: number, patch: Partial<SubRecipeLine>) {
    setForm((prev) => {
      const next = [...prev.components];
      const updated = { ...next[index], ...patch };
      if (patch.child_recipe_id) {
        const sub = availableSubRecipes.find((r) => r.id === patch.child_recipe_id);
        if (sub) updated.unit = sub.yield_unit;
      }
      next[index] = updated;
      return { ...prev, components: next };
    });
  }

  function removeSubRecipeLine(index: number) {
    setForm((prev) => ({
      ...prev,
      components: prev.components.filter((_, i) => i !== index),
    }));
  }

  const liveCostPreview = useMemo(() => {
    let ingredientsCents = 0;
    for (const line of form.ingredients) {
      const ing = ingredients.find((i) => i.id === line.ingredient_id);
      const qty = parseDecimalBR(line.quantity);
      if (!ing || !qty || qty <= 0) continue;
      try {
        const purchaseInRef = convertUnit(
          ing.purchase_quantity,
          ing.purchase_unit,
          ing.reference_unit
        );
        const unitCost = calculateUnitCost(
          ing.purchase_price_cents,
          purchaseInRef,
          ing.loss_percentage
        );
        const usageInRef = convertUnit(qty, line.unit, ing.reference_unit);
        ingredientsCents += calculateUsageCost(unitCost, usageInRef);
      } catch {
        // ignore intermediate invalid input
      }
    }

    let subRecipesCents = 0;
    for (const comp of form.components) {
      const child = recipes.find((r) => r.id === comp.child_recipe_id);
      const qty = parseDecimalBR(comp.quantity);
      if (!child || !qty || qty <= 0) continue;
      let effectiveQty = qty;
      if (areUnitsCompatible(comp.unit, child.yield_unit)) {
        effectiveQty = convertUnit(qty, comp.unit, child.yield_unit);
      }
      subRecipesCents += Math.round(
        child.cost_summary.total_cost_cents * (effectiveQty / child.yield_amount)
      );
    }

    const hours = form.laborHours;
    const laborCents = settings
      ? calculateLaborCost(settings.hourly_rate_cents, Math.max(0, hours))
      : 0;
    const fixedCents = settings
      ? Math.round(settings.fixed_cost_per_hour_cents * Math.max(0, hours))
      : 0;

    const miscCents = calculateMiscCost(ingredientsCents, form.miscPercent / 100);
    const totalCents = ingredientsCents + subRecipesCents + laborCents + fixedCents + miscCents;
    const yieldNum = parseDecimalBR(form.yieldAmount) || 1;
    const unitCents = yieldNum > 0 ? Math.round(totalCents / yieldNum) : totalCents;

    return {
      ingredientsCents,
      subRecipesCents,
      laborCents,
      fixedCents,
      miscCents,
      totalCents,
      unitCents,
    };
  }, [form, ingredients, recipes, settings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const yieldAmount = parseDecimalBR(form.yieldAmount);

    if (!form.name.trim()) {
      setFormError('Informe o nome da receita.');
      return;
    }
    if (!yieldAmount || yieldAmount <= 0) {
      setFormError('O rendimento deve ser maior que zero.');
      return;
    }

    const parsedIngredients = form.ingredients
      .map((line) => ({
        ingredient_id: line.ingredient_id,
        quantity: parseDecimalBR(line.quantity),
        unit: line.unit,
      }))
      .filter((line) => line.ingredient_id && line.quantity > 0);

    const parsedComponents = form.components
      .map((comp, idx) => ({
        child_recipe_id: comp.child_recipe_id,
        quantity: parseDecimalBR(comp.quantity),
        unit: comp.unit,
        sort_order: idx,
      }))
      .filter((comp) => comp.child_recipe_id && comp.quantity > 0);

    const payload = {
      name: form.name.trim(),
      category: form.category.trim() || undefined,
      yield_amount: yieldAmount,
      yield_unit: form.yieldUnit.trim() || 'un',
      labor_hours: form.laborHours,
      misc_percentage: form.miscPercent / 100,
      notes: form.notes.trim() || undefined,
      ingredients: parsedIngredients,
      components: parsedComponents,
    };

    try {
      setSaving(true);
      if (editingId) {
        await api.updateRecipe(editingId, payload);
      } else {
        await api.createRecipe(payload);
      }
      setShowForm(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar receita');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(recipe: RecipeDTO) {
    if (!window.confirm(`Deseja excluir a receita "${recipe.name}"?`)) return;
    try {
      await api.deleteRecipe(recipe.id);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir receita');
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (categoryFilter !== 'all' && (r.category ?? 'Outro') !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [recipes, query, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cocoa">Receitas</h1>
          <p className="text-sm text-cocoa-secondary mt-0.5">
            Para quem reaproveita massas e recheios em vários doces.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary self-start sm:self-auto">
          <Plus size={15} />
          <span>Nova receita</span>
        </button>
      </header>

      {/* Filter Bar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-[360px]">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cocoa-subtle"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar receita..."
            className="input-editorial pl-9 text-sm"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-editorial text-sm w-full sm:w-[200px] py-0"
        >
          <option value="all">Todas as categorias</option>
          {RECIPE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </section>

      {error && (
        <div className="bg-alert-soft border border-alert-border text-alert rounded-[5px] p-3.5 text-xs">
          {error}
        </div>
      )}

      {/* Recipe 2-column Grid */}
      {loading ? (
        <div className="editorial-card p-10 text-center text-cocoa-secondary text-sm">
          Carregando receitas...
        </div>
      ) : filtered.length === 0 ? (
        <div className="editorial-card py-14 px-6 text-center space-y-2.5">
          <BookOpen size={28} className="mx-auto text-sage/80" strokeWidth={1.6} />
          <h3 className="font-editorial text-xl text-cocoa">Nenhuma receita encontrada</h3>
          <p className="text-xs text-cocoa-secondary max-w-sm mx-auto">
            Monte suas receitas combinando ingredientes e sub-receitas para descobrir o custo exato
            de cada preparo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((recipe) => {
            const insumosCents =
              recipe.cost_summary.ingredients_cost_cents +
              recipe.cost_summary.sub_recipes_cost_cents;
            const laborCents = recipe.cost_summary.labor_cost_cents;
            const fixedCents =
              recipe.cost_summary.fixed_cost_cents + recipe.cost_summary.misc_cost_cents;
            const total = Math.max(1, recipe.cost_summary.total_cost_cents);

            const insumosPct = (insumosCents / total) * 100;
            const laborPct = (laborCents / total) * 100;
            const fixedPct = (fixedCents / total) * 100;

            return (
              <article
                key={recipe.id}
                className="editorial-card p-6 hover:border-copper transition-colors flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full bg-linen-secondary text-cocoa-secondary">
                      {recipe.category || 'Receita'}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(recipe)}
                        title="Editar receita"
                        className="p-2 rounded-[5px] text-cocoa-secondary hover:bg-copper-soft hover:text-copper transition-colors"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(recipe)}
                        title="Excluir receita"
                        className="p-2 rounded-[5px] text-cocoa-secondary hover:bg-alert-soft hover:text-alert transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-editorial text-[23px] leading-snug text-cocoa">
                    {recipe.name}
                  </h3>
                  <p className="text-xs text-cocoa-subtle">
                    Rende{' '}
                    <strong className="text-cocoa font-medium">
                      {recipe.yield_amount} {recipe.yield_unit}
                    </strong>
                    {recipe.labor_hours ? ` · ${recipe.labor_hours}h de preparo` : ''} ·{' '}
                    {recipe.ingredients.length} {recipe.ingredients.length === 1 ? 'ingrediente' : 'ingredientes'}
                    {recipe.components.length > 0
                      ? ` · ${recipe.components.length} sub-receita(s)`
                      : ''}
                  </p>
                </div>

                <div className="space-y-4 pt-4 border-t border-linen-border">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="eyebrow">Custo da receita</p>
                      <p className="font-editorial text-[22px] text-cocoa mt-0.5">
                        {formatCents(recipe.cost_summary.total_cost_cents)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="eyebrow">Por {recipe.yield_unit}</p>
                      <p className="font-editorial text-[22px] text-copper mt-0.5">
                        {formatCents(recipe.cost_summary.unit_cost_cents)}
                      </p>
                    </div>
                  </div>

                  {/* 3-segment proportional cost bar */}
                  <div className="space-y-2">
                    <div className="h-[4px] w-full rounded-full bg-linen-secondary overflow-hidden flex">
                      <div style={{ width: `${insumosPct}%` }} className="bg-copper h-full" />
                      <div style={{ width: `${laborPct}%` }} className="bg-cocoa-subtle h-full" />
                      <div style={{ width: `${fixedPct}%` }} className="bg-sage h-full" />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-cocoa-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-copper" />
                        Ingredientes {formatCents(insumosCents)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cocoa-subtle" />
                        Seu trabalho {formatCents(laborCents)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-sage" />
                        Outros gastos {formatCents(fixedCents)}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Right Slide-Over Drawer: Create / Edit Recipe */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-cocoa/35 backdrop-blur-[2px] flex justify-end">
          <div className="bg-linen w-full max-w-[540px] h-full overflow-y-auto border-l border-linen-border p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">{editingId ? 'Atualizar receita' : 'Nova criação'}</p>
                <h3 className="font-editorial text-2xl text-cocoa mt-1">
                  {editingId ? 'Editar receita' : 'Nova receita'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-2 rounded-[5px] text-cocoa-secondary hover:bg-linen-secondary"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="bg-alert-soft border border-alert-border text-alert rounded-[5px] p-3 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                  Nome da receita *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex: Massa de Chocolate 50%"
                  className="input-editorial"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                    Categoria
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-editorial"
                  >
                    {RECIPE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                    Rendimento *
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={form.yieldAmount}
                    onChange={(e) => setForm({ ...form, yieldAmount: e.target.value })}
                    className="input-editorial"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                    Unidade
                  </label>
                  <select
                    value={form.yieldUnit}
                    onChange={(e) => setForm({ ...form, yieldUnit: e.target.value })}
                    className="input-editorial"
                  >
                    <option value="un">un</option>
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                    <option value="porções">porções</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-medium text-cocoa-secondary">
                  <Clock size={13} className="text-copper" />
                  Quanto tempo leva?
                </p>
                <ChipPicker
                  label="Tempo de trabalho"
                  options={TIME_OPTIONS}
                  value={form.laborHours}
                  onChange={(laborHours) => setForm((prev) => ({ ...prev, laborHours }))}
                  suffix="horas"
                  max={200}
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-cocoa-secondary">
                  Gás, luz, plástico e etiqueta
                </p>
                <ChipPicker
                  label="Gastos miúdos"
                  options={MISC_OPTIONS}
                  value={form.miscPercent}
                  onChange={(miscPercent) => setForm((prev) => ({ ...prev, miscPercent }))}
                  suffix="%"
                  max={100}
                />
              </div>

              {/* Ingredients list */}
              <div className="space-y-2.5 pt-3 border-t border-linen-border">
                <div className="flex items-center justify-between">
                  <h4 className="eyebrow text-cocoa">Ingredientes da receita</h4>
                  <button
                    type="button"
                    onClick={addIngredientLine}
                    disabled={ingredients.length === 0}
                    className="text-xs font-semibold text-copper hover:text-copper-dark disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <Plus size={14} /> Adicionar
                  </button>
                </div>

                {ingredients.length === 0 ? (
                  <p className="text-xs text-cocoa-secondary bg-linen-secondary p-3 rounded-[5px]">
                    Cadastre ingredientes primeiro para vinculá-los à receita.
                  </p>
                ) : form.ingredients.length === 0 ? (
                  <p className="text-xs text-cocoa-subtle">Nenhum ingrediente adicionado.</p>
                ) : (
                  <div className="space-y-2">
                    {form.ingredients.map((line, index) => {
                      const selectedIng = ingredients.find((i) => i.id === line.ingredient_id);
                      const allowedUnits = selectedIng
                        ? COMPATIBLE_UNITS[selectedIng.reference_unit]
                        : (['g', 'kg', 'ml', 'L', 'un'] as Unit[]);

                      return (
                        <div
                          key={index}
                          className="grid grid-cols-12 gap-2 items-center bg-linen-surface border border-linen-border p-2 rounded-[5px]"
                        >
                          <select
                            value={line.ingredient_id}
                            onChange={(e) =>
                              updateIngredientLine(index, { ingredient_id: e.target.value })
                            }
                            className="col-span-6 bg-linen border border-linen-border rounded-[4px] px-2 py-2 text-xs"
                          >
                            {ingredients.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={line.quantity}
                            onChange={(e) =>
                              updateIngredientLine(index, { quantity: e.target.value })
                            }
                            className="col-span-3 bg-linen border border-linen-border rounded-[4px] px-2 py-2 text-xs"
                            placeholder="Qtd"
                          />
                          <select
                            value={line.unit}
                            onChange={(e) =>
                              updateIngredientLine(index, { unit: e.target.value as Unit })
                            }
                            className="col-span-2 bg-linen border border-linen-border rounded-[4px] px-1.5 py-2 text-xs"
                          >
                            {allowedUnits.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => removeIngredientLine(index)}
                            className="col-span-1 text-alert flex justify-center"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Sub-recipes */}
              {availableSubRecipes.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-linen-border">
                  <div className="flex items-center justify-between">
                    <h4 className="eyebrow text-cocoa inline-flex items-center gap-1.5">
                      <Layers size={13} className="text-sage" />
                      Usar outra receita dentro desta (opcional)
                    </h4>
                    <button
                      type="button"
                      onClick={addSubRecipeLine}
                      className="text-xs font-semibold text-sage hover:text-sage-dark inline-flex items-center gap-1"
                    >
                      <Plus size={14} /> Adicionar
                    </button>
                  </div>

                  {form.components.map((comp, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-12 gap-2 items-center bg-linen-surface border border-linen-border p-2 rounded-[5px]"
                    >
                      <select
                        value={comp.child_recipe_id}
                        onChange={(e) =>
                          updateSubRecipeLine(index, { child_recipe_id: e.target.value })
                        }
                        className="col-span-6 bg-linen border border-linen-border rounded-[4px] px-2 py-2 text-xs"
                      >
                        {availableSubRecipes.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.name} ({sub.yield_amount} {sub.yield_unit})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={comp.quantity}
                        onChange={(e) =>
                          updateSubRecipeLine(index, { quantity: e.target.value })
                        }
                        className="col-span-3 bg-linen border border-linen-border rounded-[4px] px-2 py-2 text-xs"
                      />
                      <span className="col-span-2 text-xs text-cocoa-secondary text-center truncate">
                        {comp.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSubRecipeLine(index)}
                        className="col-span-1 text-alert flex justify-center"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Live Cost Summary */}
              <div className="bg-linen-secondary border border-linen-border rounded-[5px] p-4 space-y-2">
                <div className="flex justify-between text-xs text-cocoa-secondary">
                  <span>Ingredientes e outras receitas</span>
                  <span>
                    {formatCents(
                      liveCostPreview.ingredientsCents + liveCostPreview.subRecipesCents
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-cocoa-secondary">
                  <span>Seu trabalho e outros gastos</span>
                  <span>
                    {formatCents(
                      liveCostPreview.laborCents +
                        liveCostPreview.fixedCents +
                        liveCostPreview.miscCents
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-2.5 border-t border-linen-border">
                  <span className="eyebrow text-cocoa">Custo total estimado</span>
                  <div className="text-right">
                    <strong className="font-editorial text-2xl font-normal text-copper block">
                      {formatCents(liveCostPreview.totalCents)}
                    </strong>
                    <span className="text-[11px] text-cocoa-secondary">
                      {formatCents(liveCostPreview.unitCents)} / {form.yieldUnit}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-linen-border">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn-secondary flex-1"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? 'Salvando...' : editingId ? 'Salvar receita' : 'Criar receita'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
