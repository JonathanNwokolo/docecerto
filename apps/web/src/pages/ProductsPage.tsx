import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  History,
  Pencil,
  Trash2,
  X,
  AlertTriangle,
  Check,
  Tag,
} from 'lucide-react';
import {
  areUnitsCompatible,
  calculateBreakEvenPrice,
  calculateMarginPriceWithFee,
  calculateMarkupPriceWithFee,
  calculateProfitMetrics,
  calculateUnitCost,
  calculateUsageCost,
  convertUnit,
} from '@doce-certo/core';
import {
  api,
  type IngredientDTO,
  type PricingSettingsDTO,
  type ProductDTO,
  type ProductHistoryDTO,
  type RecipeDTO,
  type SalesFeeDTO,
} from '../services/api';
import { RepriceNotice } from '../components/RepriceNotice';
import { calculatorRecipe } from '../utils/doces';
import {
  centsToInputValue,
  formatCents,
  formatDateBR,
  numberToInput,
  parseDecimalBR,
  parseReaisInput,
} from '../utils/format';

const PRODUCT_CATEGORIES = ['Bolo', 'Brigadeiro', 'Brownie', 'Torta', 'Docinho', 'Kit', 'Outro'];
const QUICK_MARKUP_PRESETS = [50, 80, 100, 150];
const QUICK_MARGIN_PRESETS = [25, 35, 45, 55];

type Unit = 'kg' | 'g' | 'L' | 'ml' | 'un';

const COMPATIBLE_UNITS: Record<Unit, Unit[]> = {
  kg: ['g', 'kg'],
  g: ['g', 'kg'],
  L: ['ml', 'L'],
  ml: ['ml', 'L'],
  un: ['un'],
};

interface ComponentLine {
  component_type: 'recipe' | 'ingredient' | 'packaging';
  target_id: string;
  quantity: string;
  unit: string;
}

interface ProductFormState {
  name: string;
  category: string;
  pricingMethod: 'markup' | 'margin';
  markupPercent: string;
  marginPercent: string;
  customSalePriceReais: string;
  components: ComponentLine[];
}

const INITIAL_FORM: ProductFormState = {
  name: '',
  category: 'Brigadeiro',
  pricingMethod: 'markup',
  markupPercent: '80',
  marginPercent: '35',
  customSalePriceReais: '',
  components: [],
};

interface QuickIngredientState {
  name: string;
  type: 'raw_material' | 'packaging';
  priceReais: string;
  quantity: string;
  purchaseUnit: Unit;
  referenceUnit: Unit;
}

const INITIAL_QUICK_ING: QuickIngredientState = {
  name: '',
  type: 'raw_material',
  priceReais: '',
  quantity: '1',
  purchaseUnit: 'kg',
  referenceUnit: 'g',
};

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [recipes, setRecipes] = useState<RecipeDTO[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDTO[]>([]);
  const [settings, setSettings] = useState<PricingSettingsDTO | null>(null);
  const [fees, setFees] = useState<SalesFeeDTO[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  // Selected product for sticky right-hand Simulator
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [simCostReais, setSimCostReais] = useState('20,00');
  const [simMethod, setSimMethod] = useState<'markup' | 'margin'>('markup');
  const [simPercent, setSimPercent] = useState('80');
  const [simFeePercent, setSimFeePercent] = useState('0');
  const [simCustomPriceReais, setSimCustomPriceReais] = useState('');
  const [applyingSim, setApplyingSim] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState(false);

  // Create / Edit drawer
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Quick inline ingredient creation inside Product drawer
  const [showQuickIng, setShowQuickIng] = useState(false);
  const [quickIng, setQuickIng] = useState<QuickIngredientState>(INITIAL_QUICK_ING);
  const [savingQuickIng, setSavingQuickIng] = useState(false);

  // History drawer
  const [historyProduct, setHistoryProduct] = useState<ProductDTO | null>(null);
  const [historyData, setHistoryData] = useState<ProductHistoryDTO | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const activeFeesPct = useMemo(
    () => fees.filter((f) => f.active).reduce((acc, f) => acc + f.percentage, 0),
    [fees]
  );

  function syncSimulatorWithProduct(product: ProductDTO) {
    setSelectedId(product.id);
    setSimCostReais(centsToInputValue(product.cost_summary.total_cost_cents));
    setSimMethod(product.pricing_method);
    const pct =
      product.pricing_method === 'margin'
        ? (product.margin_percentage ?? 0.35) * 100
        : (product.markup_percentage ?? 0.5) * 100;
    setSimPercent(String(Math.round(pct)));
    setSimFeePercent(
      String(Number((product.pricing_summary.active_fees_percentage * 100).toFixed(2)))
    );
    setSimCustomPriceReais(
      product.sale_price_cents !== null ? centsToInputValue(product.sale_price_cents) : ''
    );
    setAppliedNotice(false);
  }

  async function loadAll(preserveSelection = true) {
    try {
      setLoading(true);
      setError(null);
      const [prodData, recData, ingData, setData, feeData] = await Promise.all([
        api.listProducts(),
        api.listRecipes(),
        api.listIngredients(),
        api.getPricingSettings(),
        api.listSalesFees(),
      ]);
      setProducts(prodData);
      setRecipes(recData);
      setIngredients(ingData);
      setSettings(setData);
      setFees(feeData);

      const feeSum = feeData.filter((f) => f.active).reduce((acc, f) => acc + f.percentage, 0);

      if (prodData.length > 0) {
        const current = preserveSelection
          ? prodData.find((p) => p.id === selectedId) ?? prodData[0]
          : prodData[0];
        syncSimulatorWithProduct(current);
      } else {
        setSelectedId(null);
        setSimFeePercent(String(Number((feeSum * 100).toFixed(2))));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar produtos');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (searchParams.get('novo') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId]
  );

  function openCreateModal() {
    setEditingId(null);
    setForm({
      ...INITIAL_FORM,
      markupPercent: settings ? String(Math.round(settings.default_markup * 100)) : '80',
      marginPercent: settings ? String(Math.round(settings.default_margin * 100)) : '35',
    });
    setShowQuickIng(false);
    setFormError(null);
    setShowForm(true);
  }

  function openEditModal(product: ProductDTO) {
    // Most sweets fit the calculator, which also edits ingredients and quantities
    if (calculatorRecipe(product, products, recipes)) {
      navigate(`/?doce=${product.id}`);
      return;
    }
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category ?? 'Outro',
      pricingMethod: product.pricing_method,
      markupPercent: String(Math.round((product.markup_percentage ?? 0.5) * 100)),
      marginPercent: String(Math.round((product.margin_percentage ?? 0.3) * 100)),
      customSalePriceReais:
        product.sale_price_cents !== null ? centsToInputValue(product.sale_price_cents) : '',
      components: product.components.map((c) => ({
        component_type: c.component_type,
        target_id: c.component_type === 'recipe' ? (c.recipe_id ?? '') : (c.ingredient_id ?? ''),
        quantity: numberToInput(c.quantity),
        unit: c.unit,
      })),
    });
    setShowQuickIng(false);
    setFormError(null);
    setShowForm(true);
  }

  function addComponentLine(type: 'recipe' | 'packaging' | 'ingredient') {
    if (type === 'recipe') {
      if (recipes.length === 0) return;
      const first = recipes[0];
      setForm((prev) => ({
        ...prev,
        components: [
          ...prev.components,
          { component_type: 'recipe', target_id: first.id, quantity: '1', unit: first.yield_unit },
        ],
      }));
    } else {
      const pool =
        type === 'packaging'
          ? ingredients.filter((i) => i.type === 'packaging')
          : ingredients.filter((i) => i.type === 'raw_material');
      const source = pool.length > 0 ? pool : ingredients;
      if (source.length === 0) {
        setQuickIng({
          ...INITIAL_QUICK_ING,
          type: type === 'packaging' ? 'packaging' : 'raw_material',
          purchaseUnit: type === 'packaging' ? 'un' : 'kg',
          referenceUnit: type === 'packaging' ? 'un' : 'g',
        });
        setShowQuickIng(true);
        return;
      }
      const first = source[0];
      setForm((prev) => ({
        ...prev,
        components: [
          ...prev.components,
          {
            component_type: type,
            target_id: first.id,
            quantity: first.reference_unit === 'un' ? '1' : '100',
            unit: first.reference_unit,
          },
        ],
      }));
    }
  }

  async function handleCreateQuickIngredient() {
    setFormError(null);
    const qty = parseDecimalBR(quickIng.quantity);
    if (!quickIng.name.trim() || !qty || qty <= 0) {
      setFormError('Informe o nome, preço e quantidade do ingrediente rápido.');
      return;
    }

    try {
      setSavingQuickIng(true);
      const created = await api.createIngredient({
        name: quickIng.name.trim(),
        category: quickIng.type === 'packaging' ? 'Embalagem' : 'Outros',
        type: quickIng.type,
        purchase_price_cents: parseReaisInput(quickIng.priceReais),
        purchase_quantity: qty,
        purchase_unit: quickIng.purchaseUnit,
        reference_unit: quickIng.referenceUnit,
        loss_percentage: 0,
      });

      setIngredients((prev) => [created, ...prev]);
      setForm((prev) => ({
        ...prev,
        components: [
          ...prev.components,
          {
            component_type: created.type === 'packaging' ? 'packaging' : 'ingredient',
            target_id: created.id,
            quantity: created.reference_unit === 'un' ? '1' : '100',
            unit: created.reference_unit,
          },
        ],
      }));
      setQuickIng(INITIAL_QUICK_ING);
      setShowQuickIng(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente');
    } finally {
      setSavingQuickIng(false);
    }
  }

  function updateComponentLine(index: number, patch: Partial<ComponentLine>) {
    setForm((prev) => {
      const next = [...prev.components];
      const updated = { ...next[index], ...patch };
      if (patch.target_id) {
        if (updated.component_type === 'recipe') {
          const rec = recipes.find((r) => r.id === patch.target_id);
          if (rec) updated.unit = rec.yield_unit;
        } else {
          const ing = ingredients.find((i) => i.id === patch.target_id);
          if (ing) updated.unit = ing.reference_unit;
        }
      }
      next[index] = updated;
      return { ...prev, components: next };
    });
  }

  function removeComponentLine(index: number) {
    setForm((prev) => ({
      ...prev,
      components: prev.components.filter((_, i) => i !== index),
    }));
  }

  function computeComponentCost(comp: ComponentLine): number {
    const qty = parseDecimalBR(comp.quantity);
    if (!qty || qty <= 0) return 0;

    if (comp.component_type === 'recipe') {
      const rec = recipes.find((r) => r.id === comp.target_id);
      if (!rec) return 0;
      let effectiveQty = qty;
      if (areUnitsCompatible(comp.unit, rec.yield_unit)) {
        effectiveQty = convertUnit(qty, comp.unit, rec.yield_unit);
      }
      return Math.round(rec.cost_summary.total_cost_cents * (effectiveQty / rec.yield_amount));
    }

    const ing = ingredients.find((i) => i.id === comp.target_id);
    if (!ing) return 0;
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
      const usageInRef = convertUnit(qty, comp.unit, ing.reference_unit);
      return calculateUsageCost(unitCost, usageInRef);
    } catch {
      return 0;
    }
  }

  const formLivePreview = useMemo(() => {
    const totalCostCents = form.components.reduce(
      (sum, comp) => sum + computeComponentCost(comp),
      0
    );

    try {
      const breakEven = calculateBreakEvenPrice(totalCostCents, activeFeesPct);
      const suggested =
        form.pricingMethod === 'margin'
          ? calculateMarginPriceWithFee(
              totalCostCents,
              (parseDecimalBR(form.marginPercent) || 0) / 100,
              activeFeesPct
            )
          : calculateMarkupPriceWithFee(
              totalCostCents,
              (parseDecimalBR(form.markupPercent) || 0) / 100,
              activeFeesPct
            );

      const salePrice = form.customSalePriceReais.trim()
        ? parseReaisInput(form.customSalePriceReais)
        : suggested;
      const feeAmount = Math.round(salePrice * activeFeesPct);
      const net = Math.max(0, salePrice - feeAmount);
      const metrics = calculateProfitMetrics(net, totalCostCents);

      return {
        totalCostCents,
        suggested,
        breakEven,
        salePrice,
        feeAmount,
        profitCents: metrics.profitCents,
        profitMargin:
          salePrice > 0 ? Number(((metrics.profitCents / salePrice) * 100).toFixed(1)) : 0,
        isBelowBreakEven: breakEven > 0 && salePrice < breakEven,
        error: null as string | null,
      };
    } catch (err) {
      return {
        totalCostCents,
        suggested: 0,
        breakEven: 0,
        salePrice: 0,
        feeAmount: 0,
        profitCents: 0,
        profitMargin: 0,
        isBelowBreakEven: false,
        error: err instanceof Error ? err.message : 'Combinação inválida de taxa e margem',
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, recipes, ingredients, activeFeesPct]);

  const simResult = useMemo(() => {
    const costCents = parseReaisInput(simCostReais);
    const pct = (parseDecimalBR(simPercent) || 0) / 100;
    const feePct = (parseDecimalBR(simFeePercent) || 0) / 100;

    try {
      const breakEven = calculateBreakEvenPrice(costCents, feePct);
      const suggested =
        simMethod === 'margin'
          ? calculateMarginPriceWithFee(costCents, pct, feePct)
          : calculateMarkupPriceWithFee(costCents, pct, feePct);

      const effectivePrice = simCustomPriceReais.trim()
        ? parseReaisInput(simCustomPriceReais)
        : suggested;
      const feeAmount = Math.round(effectivePrice * feePct);
      const net = Math.max(0, effectivePrice - feeAmount);
      const metrics = calculateProfitMetrics(net, costCents);

      const totalDenom = Math.max(1, effectivePrice);
      const costBar = Math.min(100, (costCents / totalDenom) * 100);
      const feeBar = Math.min(100 - costBar, (feeAmount / totalDenom) * 100);
      const profitBar = Math.max(0, 100 - costBar - feeBar);

      return {
        costCents,
        suggested,
        breakEven,
        effectivePrice,
        feeAmount,
        profitCents: metrics.profitCents,
        profitMargin:
          effectivePrice > 0 ? Number(((metrics.profitCents / effectivePrice) * 100).toFixed(1)) : 0,
        returnOnCost: metrics.returnOnCost,
        isBelowBreakEven: breakEven > 0 && effectivePrice < breakEven,
        costBar,
        feeBar,
        profitBar,
        error: null as string | null,
      };
    } catch (err) {
      return {
        costCents,
        suggested: 0,
        breakEven: 0,
        effectivePrice: 0,
        feeAmount: 0,
        profitCents: 0,
        profitMargin: 0,
        returnOnCost: 0,
        isBelowBreakEven: false,
        costBar: 0,
        feeBar: 0,
        profitBar: 0,
        error: err instanceof Error ? err.message : 'Combinação inválida de taxa e margem',
      };
    }
  }, [simCostReais, simMethod, simPercent, simFeePercent, simCustomPriceReais]);

  // Quick comparison table: price and profit for common percentages
  const priceTable = useMemo(() => {
    const costCents = parseReaisInput(simCostReais);
    const feePct = (parseDecimalBR(simFeePercent) || 0) / 100;
    const options = simMethod === 'margin' ? [20, 30, 40, 50, 60] : [30, 50, 80, 100, 150, 200];
    return options.flatMap((pct) => {
      try {
        const price =
          simMethod === 'margin'
            ? calculateMarginPriceWithFee(costCents, pct / 100, feePct)
            : calculateMarkupPriceWithFee(costCents, pct / 100, feePct);
        const profit = price - Math.round(price * feePct) - costCents;
        return [{ pct, price, profit }];
      } catch {
        return [];
      }
    });
  }, [simCostReais, simMethod, simFeePercent]);

  // When the user types a price, show which percentage it actually represents
  const customPricePercent = useMemo(() => {
    if (!simCustomPriceReais.trim() || simResult.error) return null;
    const cost = simResult.costCents;
    if (simMethod === 'margin') return simResult.profitMargin;
    return cost > 0 ? Number(((simResult.profitCents / cost) * 100).toFixed(1)) : null;
  }, [simCustomPriceReais, simResult, simMethod]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError('Dê um nome.');
      return;
    }
    if (formLivePreview.error) {
      setFormError(formLivePreview.error);
      return;
    }

    const components = form.components
      .map((c) => ({
        component_type: c.component_type,
        recipe_id: c.component_type === 'recipe' ? c.target_id : undefined,
        ingredient_id: c.component_type !== 'recipe' ? c.target_id : undefined,
        quantity: parseDecimalBR(c.quantity),
        unit: c.unit,
      }))
      .filter((c) => c.quantity > 0 && (c.recipe_id || c.ingredient_id));

    const payload = {
      name: form.name.trim(),
      category: form.category.trim() || undefined,
      pricing_method: form.pricingMethod,
      markup_percentage: (parseDecimalBR(form.markupPercent) || 0) / 100,
      margin_percentage: (parseDecimalBR(form.marginPercent) || 0) / 100,
      sale_price_cents: form.customSalePriceReais.trim()
        ? parseReaisInput(form.customSalePriceReais)
        : undefined,
      components,
    };

    try {
      setSaving(true);
      if (editingId) {
        await api.updateProduct(editingId, payload);
      } else {
        await api.createProduct(payload);
      }
      setShowForm(false);
      await loadAll(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar produto');
    } finally {
      setSaving(false);
    }
  }

  async function handleApplySimulation() {
    if (!selectedProduct || simResult.error) return;
    try {
      setApplyingSim(true);
      const pct = (parseDecimalBR(simPercent) || 0) / 100;
      await api.updateProduct(selectedProduct.id, {
        pricing_method: simMethod,
        markup_percentage: simMethod === 'markup' ? pct : undefined,
        margin_percentage: simMethod === 'margin' ? pct : undefined,
        sale_price_cents: simResult.effectivePrice,
      });
      await loadAll(true);
      setAppliedNotice(true);
      setTimeout(() => setAppliedNotice(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao aplicar precificação');
    } finally {
      setApplyingSim(false);
    }
  }

  async function handleDelete(product: ProductDTO) {
    if (!window.confirm(`Deseja excluir o doce "${product.name}"?`)) return;
    try {
      await api.deleteProduct(product.id);
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir produto');
    }
  }

  async function openHistory(product: ProductDTO) {
    setHistoryProduct(product);
    setLoadingHistory(true);
    try {
      const data = await api.getProductHistory(product.id);
      setHistoryData(data);
    } catch {
      setHistoryData(null);
    } finally {
      setLoadingHistory(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q)
    );
  }, [products, query]);

  const sliderMax = simMethod === 'margin' ? 85 : 250;
  const sliderNumeric = Math.min(
    sliderMax,
    Math.max(0, parseDecimalBR(simPercent) || 0)
  );

  const formPercentValue =
    form.pricingMethod === 'margin' ? form.marginPercent : form.markupPercent;
  const formSliderMax = form.pricingMethod === 'margin' ? 85 : 250;
  const formSliderNum = Math.min(
    formSliderMax,
    Math.max(0, parseDecimalBR(formPercentValue) || 0)
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cocoa">Meus doces</h1>
          <p className="text-sm text-cocoa-secondary mt-0.5">
            Quanto custa, por quanto vender e quanto você ganha.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openCreateModal} className="btn-secondary">
            Montar kit ou caixa
          </button>
          <Link to="/?novo=1" className="btn-primary">
            <Plus size={15} />
            <span>Calcular novo doce</span>
          </Link>
        </div>
      </header>

      {error && (
        <div className="bg-alert-soft border border-alert-border text-alert rounded-md p-3.5 text-xs">
          {error}
        </div>
      )}

      <RepriceNotice products={products} onChanged={() => loadAll(true)} />

      {/* 2-Column Layout: Catalog Left + Sticky Simulator Right */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_minmax(340px,1fr)] gap-7 items-start">
        {/* Left: Product List */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-[300px]">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cocoa-subtle"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar doce..."
                className="input-editorial pl-9 text-sm"
              />
            </div>
            <span className="text-xs text-cocoa-subtle">
              {products.length} {products.length === 1 ? 'doce' : 'doces'}
            </span>
          </div>

          {loading ? (
            <div className="editorial-card p-10 text-center text-cocoa-secondary text-sm">
              Carregando seus doces...
            </div>
          ) : filtered.length === 0 ? (
            <div className="editorial-card py-12 px-6 text-center space-y-3">
              <Tag size={26} className="mx-auto text-copper/80" strokeWidth={1.6} />
              <h3 className="text-base font-semibold text-cocoa">{products.length === 0 ? 'Nenhum doce salvo ainda' : 'Nenhum doce com esse nome'}</h3>
              {products.length === 0 && (
                <>
                  <p className="text-xs text-cocoa-secondary max-w-sm mx-auto">
                    Calcule um preço e toque em salvar. O doce aparece aqui.
                  </p>
                  <Link to="/" className="btn-primary mt-1">
                    Calcular meu primeiro doce
                  </Link>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((product) => {
                const p = product.pricing_summary;
                const isSelected = product.id === selectedId;
                const barPct = Math.max(0, Math.min(100, p.profit_margin_percent));

                return (
                  <article
                    key={product.id}
                    onClick={() => syncSimulatorWithProduct(product)}
                    className={`cursor-pointer rounded-lg p-5 border transition-all space-y-4 ${
                      isSelected
                        ? 'bg-white border-copper shadow-editorial'
                        : 'bg-white border-linen-border hover:border-cocoa-subtle/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-semibold text-cocoa">{product.name}</h3>
                          {product.category && (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-linen-secondary text-cocoa-secondary">
                              {product.category}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5">
                          {p.is_below_break_even ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-alert-soft text-alert border border-alert-border">
                              <AlertTriangle size={11} /> Dá prejuízo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-sage-soft text-sage">
                              <Check size={11} /> Dá lucro
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openHistory(product)}
                          title="Histórico de preços"
                          className="p-2 rounded-md text-cocoa-secondary hover:bg-linen-secondary hover:text-cocoa"
                        >
                          <History size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          title="Editar doce"
                          className="p-2 rounded-md text-cocoa-secondary hover:bg-copper-soft hover:text-copper"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          title="Excluir doce"
                          className="p-2 rounded-md text-cocoa-secondary hover:bg-alert-soft hover:text-alert"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-linen-border">
                      <div>
                        <p className="text-[11px] text-cocoa-subtle">Custo</p>
                        <p className="text-sm font-medium text-cocoa mt-0.5">
                          {formatCents(product.cost_summary.total_cost_cents)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-cocoa-subtle">Você vende por</p>
                        <p className="text-sm font-semibold text-copper mt-0.5">
                          {formatCents(p.effective_sale_price_cents)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-cocoa-subtle">Você ganha</p>
                        <p
                          className={`text-sm font-semibold mt-0.5 ${
                            p.is_below_break_even ? 'text-alert' : 'text-sage'
                          }`}
                        >
                          {formatCents(p.estimated_profit_cents)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-linen-secondary overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            p.is_below_break_even ? 'bg-alert' : 'bg-sage'
                          }`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-cocoa-secondary w-20 text-right">
                        sobra {p.profit_margin_percent.toFixed(1).replace('.', ',')}%
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Sticky Quick Pricing Simulator */}
        <aside className="editorial-card p-5 space-y-5 lg:sticky lg:top-20">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold text-cocoa">Testar outro preço</h2>
            <p className="text-xs text-cocoa-secondary">
              {selectedProduct
                ? selectedProduct.name
                : 'Veja o lucro com qualquer custo e preço.'}
            </p>
          </div>

          {selectedProduct && selectedProduct.components.length > 0 && (
            <details className="rounded-md border border-linen-border bg-white" open>
              <summary className="px-3 py-2 text-xs font-medium text-cocoa cursor-pointer flex justify-between">
                <span>O que vai neste doce</span>
                <span>{formatCents(selectedProduct.cost_summary.total_cost_cents)}</span>
              </summary>
              <ul className="px-3 pb-2 space-y-1">
                {selectedProduct.components.map((comp) => (
                  <li key={comp.id} className="flex justify-between gap-2 text-[11px] text-cocoa-secondary">
                    <span className="truncate">
                      {comp.name}{' '}
                      <span className="text-cocoa-subtle">
                        · {numberToInput(comp.quantity)} {comp.unit}
                      </span>
                    </span>
                    <span className="tabular-nums shrink-0">{formatCents(comp.cost_cents)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <details className="text-xs text-cocoa-secondary">
            <summary className="cursor-pointer py-1">Mudar o jeito de calcular o lucro</summary>
            <div className="segmented-track w-full mt-2 grid grid-cols-2">
              <button
                type="button"
                onClick={() => setSimMethod('markup')}
                className={`segmented-item text-center ${
                  simMethod === 'markup' ? 'segmented-item-active' : ''
                }`}
              >
                Em cima do custo
              </button>
              <button
                type="button"
                onClick={() => setSimMethod('margin')}
                className={`segmented-item text-center ${
                  simMethod === 'margin' ? 'segmented-item-active' : ''
                }`}
              >
                Dentro do preço
              </button>
            </div>
          </details>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-cocoa-secondary">
                {simMethod === 'margin' ? 'Margem desejada' : 'Porcentagem de lucro'}
              </span>
              <strong className="text-copper font-semibold">
                {customPricePercent !== null
                  ? `${String(customPricePercent).replace('.', ',')}% (preço digitado)`
                  : `${simPercent || 0}%`}
              </strong>
            </div>
            <input
              type="range"
              min="0"
              max={sliderMax}
              step="1"
              value={sliderNumeric}
              onChange={(e) => {
                setSimPercent(e.target.value);
                setSimCustomPriceReais('');
              }}
              className="copper-slider w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {!selectedProduct && (
              <div className="col-span-2">
                <label className="block text-xs font-medium text-cocoa-secondary mb-1">
                  Custo total (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={simCostReais}
                  onChange={(e) => setSimCostReais(e.target.value)}
                  className="input-editorial"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-cocoa-secondary mb-1">
                Taxa de venda (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={simFeePercent}
                onChange={(e) => setSimFeePercent(e.target.value)}
                className="input-editorial"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-cocoa-secondary mb-1">
                Testar preço (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={simCustomPriceReais}
                onChange={(e) => setSimCustomPriceReais(e.target.value)}
                placeholder={centsToInputValue(simResult.suggested)}
                className="input-editorial"
              />
            </div>
          </div>

          {simResult.error ? (
            <div className="bg-alert-soft border border-alert-border text-alert rounded-md p-3 text-xs">
              {simResult.error}
            </div>
          ) : (
            <div className="bg-linen border border-linen-border rounded-lg p-4 space-y-4">
              {simResult.isBelowBreakEven && (
                <div className="bg-alert-soft border border-alert-border text-alert rounded-md p-2.5 text-xs flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>Este preço não cobre os custos.</span>
                </div>
              )}

              <div className="price-hero text-center space-y-1.5 -mx-1">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#F2C8A8]">
                  {simCustomPriceReais.trim() ? 'Preço em teste' : 'Preço sugerido'}
                </p>
                <p className={`price-hero-value ${simResult.isBelowBreakEven ? '!text-[#FF9DB4]' : ''}`}>
                  {formatCents(simResult.effectivePrice)}
                </p>
                <p className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-white/90">
                  você ganha {formatCents(simResult.profitCents)}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-linen-border overflow-hidden flex">
                  <div style={{ width: `${simResult.costBar}%` }} className="bg-copper h-full" />
                  <div style={{ width: `${simResult.feeBar}%` }} className="bg-cocoa-subtle h-full" />
                  <div style={{ width: `${simResult.profitBar}%` }} className="bg-sage h-full" />
                </div>
                <div className="flex items-center justify-between text-[11px] text-cocoa-secondary">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-copper" />
                    Custo
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-cocoa-subtle" />
                    Taxas ({formatCents(simResult.feeAmount)})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-sage" />
                    Lucro
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-linen-border text-xs">
                <div className="flex justify-between">
                  <span className="text-cocoa-secondary">Preço mínimo, sem lucro</span>
                  <strong className="text-cocoa font-medium">
                    {formatCents(simResult.breakEven)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-cocoa-secondary">Você ganha</span>
                  <strong
                    className={
                      simResult.profitCents > 0
                        ? 'text-sage font-semibold'
                        : 'text-alert font-semibold'
                    }
                  >
                    {formatCents(simResult.profitCents)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-cocoa-secondary">Sobra do preço</span>
                  <strong className="text-cocoa font-medium">
                    {String(simResult.profitMargin).replace('.', ',')}%
                  </strong>
                </div>
              </div>
            </div>
          )}

          {priceTable.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-cocoa">
                {simMethod === 'margin' ? 'Compare margens' : 'Compare porcentagens de lucro'}
              </p>
              <div className="rounded-md border border-linen-border overflow-hidden">
                <div className="grid grid-cols-3 px-3 py-1.5 bg-linen-secondary text-[11px] text-cocoa-subtle">
                  <span>{simMethod === 'margin' ? 'Margem' : 'Lucro'}</span>
                  <span className="text-right">Preço</span>
                  <span className="text-right">Você ganha</span>
                </div>
                {priceTable.map((row) => {
                  const active = !simCustomPriceReais.trim() && Number(simPercent) === row.pct;
                  return (
                    <button
                      key={row.pct}
                      type="button"
                      onClick={() => {
                        setSimPercent(String(row.pct));
                        setSimCustomPriceReais('');
                      }}
                      className={`grid grid-cols-3 w-full px-3 py-1.5 text-xs border-t border-linen-border text-left transition-colors ${
                        active ? 'bg-copper/10 text-copper font-semibold' : 'bg-white text-cocoa hover:bg-linen'
                      }`}
                    >
                      <span>{row.pct}%</span>
                      <span className="text-right tabular-nums">{formatCents(row.price)}</span>
                      <span className="text-right tabular-nums">{formatCents(row.profit)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedProduct && !simResult.error && (
            <button
              type="button"
              onClick={handleApplySimulation}
              disabled={applyingSim}
              className="btn-primary w-full h-10"
            >
              {appliedNotice ? (
                <>
                  <Check size={15} />
                  <span>Preço salvo!</span>
                </>
              ) : applyingSim ? (
                <span>Salvando...</span>
              ) : (
                <span>Usar este preço</span>
              )}
            </button>
          )}
        </aside>
      </div>

      {/* Guided 3-Step Product Creation & Pricing Drawer */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-cocoa/35 backdrop-blur-[2px] flex justify-end">
          <div className="bg-linen w-full max-w-[580px] h-full overflow-y-auto border-l border-linen-border p-6 sm:p-7 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-cocoa">
                  {editingId ? 'Editar doce' : 'Montar kit ou caixa'}
                </h3>
                <p className="text-xs text-cocoa-secondary mt-0.5">
                  Junte receitas, ingredientes e embalagens que você já salvou.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-2 rounded-md text-cocoa-secondary hover:bg-linen-hover"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="bg-alert-soft border border-alert-border text-alert rounded-md p-3 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* PASSO 1 */}
              <section className="bg-white border border-linen-border rounded-lg p-4 space-y-3">
                <p className="text-xs font-semibold text-cocoa">1. O que é</p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-cocoa-secondary mb-1">
                      Nome *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Ex.: caixa com 6 brigadeiros"
                      className="input-editorial"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-cocoa-secondary mb-1">
                      Categoria
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="input-editorial"
                    >
                      {PRODUCT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              {/* PASSO 2 */}
              <section className="bg-white border border-linen-border rounded-lg p-4 space-y-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-xs font-semibold text-cocoa">
                      2. O que vai dentro
                    </p>
                    <p className="text-[11px] text-cocoa-subtle">
                      Adicione ingredientes, embalagens ou receitas prontas.
                    </p>
                  </div>
                  <strong className="text-sm font-semibold text-cocoa">
                    Custo: {formatCents(formLivePreview.totalCostCents)}
                  </strong>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addComponentLine('ingredient')}
                    className="btn-secondary h-8 px-2.5 text-xs"
                  >
                    <Plus size={13} /> Ingrediente
                  </button>
                  <button
                    type="button"
                    onClick={() => addComponentLine('packaging')}
                    className="btn-secondary h-8 px-2.5 text-xs"
                  >
                    <Plus size={13} /> Embalagem
                  </button>
                  {recipes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => addComponentLine('recipe')}
                      className="btn-secondary h-8 px-2.5 text-xs"
                    >
                      <Plus size={13} /> Receita pronta
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowQuickIng((v) => !v)}
                    className="text-xs font-medium text-copper hover:underline px-2 py-1"
                  >
                    {showQuickIng ? 'Fechar cadastro rápido' : '+ Ingrediente que ainda não salvei'}
                  </button>
                </div>

                {/* Inline Quick Ingredient Form */}
                {showQuickIng && (
                  <div className="bg-linen border border-copper/40 rounded-md p-3.5 space-y-3">
                    <p className="text-xs font-medium text-cocoa">
                      Novo ingrediente ou embalagem
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={quickIng.name}
                        onChange={(e) => setQuickIng({ ...quickIng, name: e.target.value })}
                        placeholder="Ex: Leite condensado"
                        className="input-editorial h-9 text-xs col-span-2"
                      />
                      <select
                        value={quickIng.type}
                        onChange={(e) => {
                          const t = e.target.value as 'raw_material' | 'packaging';
                          setQuickIng({
                            ...quickIng,
                            type: t,
                            purchaseUnit: t === 'packaging' ? 'un' : 'kg',
                            referenceUnit: t === 'packaging' ? 'un' : 'g',
                          });
                        }}
                        className="input-editorial h-9 text-xs"
                      >
                        <option value="raw_material">Ingrediente</option>
                        <option value="packaging">Embalagem</option>
                      </select>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={quickIng.priceReais}
                        onChange={(e) => setQuickIng({ ...quickIng, priceReais: e.target.value })}
                        placeholder="Preço pago (R$ ex: 7,50)"
                        className="input-editorial h-9 text-xs"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={quickIng.quantity}
                        onChange={(e) => setQuickIng({ ...quickIng, quantity: e.target.value })}
                        placeholder="Qtd (ex: 395)"
                        className="input-editorial h-9 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={quickIng.purchaseUnit}
                          onChange={(e) => {
                            const u = e.target.value as Unit;
                            setQuickIng({
                              ...quickIng,
                              purchaseUnit: u,
                              referenceUnit: COMPATIBLE_UNITS[u][0],
                            });
                          }}
                          className="input-editorial h-9 text-xs px-2"
                        >
                          <option value="kg">kg</option>
                          <option value="g">g</option>
                          <option value="L">L</option>
                          <option value="ml">ml</option>
                          <option value="un">un</option>
                        </select>
                        <select
                          value={quickIng.referenceUnit}
                          onChange={(e) =>
                            setQuickIng({ ...quickIng, referenceUnit: e.target.value as Unit })
                          }
                          className="input-editorial h-9 text-xs px-2"
                        >
                          {COMPATIBLE_UNITS[quickIng.purchaseUnit].map((u) => (
                            <option key={u} value={u}>
                              uso: {u}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowQuickIng(false)}
                        className="btn-secondary h-8 text-xs"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={savingQuickIng}
                        onClick={handleCreateQuickIngredient}
                        className="btn-primary h-8 text-xs"
                      >
                        {savingQuickIng ? 'Salvando...' : 'Salvar e adicionar'}
                      </button>
                    </div>
                  </div>
                )}

                {form.components.length === 0 ? (
                  <p className="text-xs text-cocoa-subtle py-2">
                    Nenhum item adicionado ainda. Use os botões acima para compor o custo.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {form.components.map((comp, idx) => {
                      const lineCost = computeComponentCost(comp);
                      return (
                        <div
                          key={idx}
                          className="grid grid-cols-12 gap-2 items-center bg-linen border border-linen-border p-2 rounded-md"
                        >
                          <select
                            value={comp.target_id}
                            onChange={(e) =>
                              updateComponentLine(idx, { target_id: e.target.value })
                            }
                            className="col-span-5 bg-white border border-linen-border rounded px-2 py-1.5 text-xs"
                          >
                            {comp.component_type === 'recipe'
                              ? recipes.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    [Receita] {r.name}
                                  </option>
                                ))
                              : ingredients.map((i) => (
                                  <option key={i.id} value={i.id}>
                                    {i.name}
                                  </option>
                                ))}
                          </select>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={comp.quantity}
                            onChange={(e) =>
                              updateComponentLine(idx, { quantity: e.target.value })
                            }
                            className="col-span-2 bg-white border border-linen-border rounded px-2 py-1.5 text-xs"
                          />
                          <span className="col-span-1 text-[11px] text-cocoa-secondary text-center">
                            {comp.unit}
                          </span>
                          <span className="col-span-3 text-xs font-medium text-cocoa text-right">
                            {formatCents(lineCost)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeComponentLine(idx)}
                            className="col-span-1 text-alert flex justify-center"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* PASSO 3 */}
              <section className="bg-white border border-linen-border rounded-lg p-4 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-cocoa">
                    3. Seu lucro e preço
                  </p>
                  <p className="text-[11px] text-cocoa-subtle">
                    {activeFeesPct > 0
                      ? `Taxas ativas de ${(activeFeesPct * 100).toFixed(2).replace('.', ',')}% já incluídas no cálculo.`
                      : 'Sem taxas de venda ativas (configure em Custos e taxas se usar maquininha/iFood).'}
                  </p>
                </div>

                <details className="text-xs text-cocoa-secondary">
                  <summary className="cursor-pointer py-1">Mudar o jeito de calcular o lucro</summary>
                  <div className="segmented-track w-full mt-2 grid grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, pricingMethod: 'markup' })}
                      className={`segmented-item text-center ${
                        form.pricingMethod === 'markup' ? 'segmented-item-active' : ''
                      }`}
                    >
                      Em cima do custo
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, pricingMethod: 'margin' })}
                      className={`segmented-item text-center ${
                        form.pricingMethod === 'margin' ? 'segmented-item-active' : ''
                      }`}
                    >
                      Dentro do preço
                    </button>
                  </div>
                </details>

                {/* Slider + Presets */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-medium text-cocoa-secondary">
                      {form.pricingMethod === 'markup'
                        ? 'Porcentagem de lucro sobre o custo'
                        : 'Margem desejada no preço de venda'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={formPercentValue}
                        onChange={(e) =>
                          setForm(
                            form.pricingMethod === 'markup'
                              ? { ...form, markupPercent: e.target.value, customSalePriceReais: '' }
                              : { ...form, marginPercent: e.target.value, customSalePriceReais: '' }
                          )
                        }
                        className="w-16 h-8 bg-linen border border-linen-border rounded px-2 text-right text-sm font-semibold text-copper"
                      />
                      <span className="text-xs text-cocoa-secondary">%</span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min="0"
                    max={formSliderMax}
                    step="1"
                    value={formSliderNum}
                    onChange={(e) =>
                      setForm(
                        form.pricingMethod === 'markup'
                          ? { ...form, markupPercent: e.target.value, customSalePriceReais: '' }
                          : { ...form, marginPercent: e.target.value, customSalePriceReais: '' }
                      )
                    }
                    className="copper-slider w-full"
                  />

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-cocoa-subtle mr-1">Sugestões:</span>
                    {(form.pricingMethod === 'markup'
                      ? QUICK_MARKUP_PRESETS
                      : QUICK_MARGIN_PRESETS
                    ).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setForm(
                            form.pricingMethod === 'markup'
                              ? { ...form, markupPercent: String(preset), customSalePriceReais: '' }
                              : { ...form, marginPercent: String(preset), customSalePriceReais: '' }
                          )
                        }
                        className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                          Number(formPercentValue) === preset
                            ? 'bg-copper-soft border-copper text-copper'
                            : 'bg-linen border-linen-border text-cocoa-secondary hover:text-cocoa'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Result Box */}
                <div className="bg-linen border border-linen-border rounded-lg p-4 space-y-2.5">
                  {formLivePreview.error ? (
                    <p className="text-xs text-alert">{formLivePreview.error}</p>
                  ) : (
                    <>
                      {formLivePreview.isBelowBreakEven && (
                        <div className="bg-alert-soft border border-alert-border text-alert rounded p-2 text-xs flex items-center gap-2">
                          <AlertTriangle size={14} className="shrink-0" />
                          <span>
                            Atenção: este preço está abaixo do mínimo (
                            {formatCents(formLivePreview.breakEven)}) e dá prejuízo.
                          </span>
                        </div>
                      )}
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div>
                          <p className="text-[11px] text-cocoa-subtle">Preço sugerido</p>
                          <p className="text-lg font-semibold text-copper mt-0.5">
                            {formatCents(formLivePreview.suggested)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-cocoa-subtle">Você ganha</p>
                          <p
                            className={`text-lg font-semibold mt-0.5 ${
                              formLivePreview.profitCents > 0 ? 'text-sage' : 'text-alert'
                            }`}
                          >
                            {formatCents(formLivePreview.profitCents)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-cocoa-subtle">Preço mínimo</p>
                          <p className="text-lg font-semibold text-cocoa mt-0.5">
                            {formatCents(formLivePreview.breakEven)}
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-cocoa-secondary mb-1">
                    Quer arredondar ou definir outro preço final? (opcional, R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.customSalePriceReais}
                    onChange={(e) => setForm({ ...form, customSalePriceReais: e.target.value })}
                    placeholder={`Deixe vazio para usar ${formatCents(formLivePreview.suggested)}`}
                    className="input-editorial"
                  />
                </div>
              </section>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn-secondary flex-1 h-10"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="btn-primary flex-1 h-10">
                  {saving ? 'Salvando...' : editingId ? 'Salvar mudanças' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Drawer */}
      {historyProduct && (
        <div className="fixed inset-0 z-50 bg-cocoa/35 backdrop-blur-[2px] flex justify-end">
          <div className="bg-linen w-full max-w-[440px] h-full overflow-y-auto border-l border-linen-border p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-cocoa">Histórico de preços</h3>
                <p className="text-xs text-cocoa-secondary mt-0.5">{historyProduct.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryProduct(null)}
                className="p-2 rounded-md text-cocoa-secondary hover:bg-linen-hover"
              >
                <X size={18} />
              </button>
            </div>

            {loadingHistory ? (
              <p className="text-xs text-cocoa-secondary py-6">Carregando...</p>
            ) : !historyData || historyData.price_history.length === 0 ? (
              <p className="text-xs text-cocoa-secondary py-6">Nenhum registro encontrado.</p>
            ) : (
              <ol className="relative border-l border-linen-border ml-2 space-y-5 pl-5">
                {historyData.price_history.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-copper" />
                    <div className="flex items-baseline justify-between gap-2">
                      <strong className="text-sm font-semibold text-cocoa">
                        Venda {formatCents(entry.sale_price_cents)}
                      </strong>
                      <span className="text-[11px] text-cocoa-subtle">
                        {formatDateBR(entry.recorded_at)}
                      </span>
                    </div>
                    <p className="text-xs text-cocoa-secondary">
                      Custo no momento: {formatCents(entry.cost_cents)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
