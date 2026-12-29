import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfirm } from '../components/ConfirmDialog';
import { Plus, RotateCcw, Save } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { calculateLaborCost } from '@doce-certo/core';
import {
  api,
  type IngredientDTO,
  type PricingSettingsDTO,
  type ProductDTO,
  type SalesFeeDTO,
} from '../services/api';
import { ChipPicker, MISC_OPTIONS, TIME_OPTIONS } from '../components/ChipPicker';
import { CollapsibleRow } from '../components/CollapsibleRow';
import { IngredientRow } from '../components/IngredientRow';
import { LivePrice } from '../components/LivePrice';
import { PriceSplitBar } from '../components/PriceSplitBar';
import { RepriceNotice } from '../components/RepriceNotice';
import { SavedNotice } from '../components/SavedNotice';
import { SweetArt } from '../components/SweetArt';
import { TEMPLATES, findInCatalog, normalizeName } from '../utils/catalog';
import {
  emptyForm,
  formFromProduct,
  formFromTemplate,
  incompleteRows,
  loadForm,
  matchSaved,
  newRow,
  patchRow,
  positive,
  rowIsBlank,
  rowToItem,
  storeForm,
  type CalcForm,
  type RowState,
} from '../utils/calcForm';
import { calculatorRecipe } from '../utils/doces';
import { centsToInputValue, formatCents, numberToInput, parseReaisInput } from '../utils/format';
import { computeQuick, friendlyPrice, priceForUnit, referenceUnitFor } from '../utils/quickCalc';

const PERCENT_OPTIONS = [50, 80, 100, 150, 200];
const FEE_NAME = 'Maquininha/app';

export function QuickCalcPage() {
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [form, setForm] = useState<CalcForm>(loadForm);
  const [saved, setSaved] = useState<IngredientDTO[]>([]);
  const [settings, setSettings] = useState<PricingSettingsDTO | null>(null);
  const [fees, setFees] = useState<SalesFeeDTO[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [hourlyDraft, setHourlyDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const handledParams = useRef<string | null>(null);
  const priceRef = useRef<HTMLElement>(null);
  const [addedRowId, setAddedRowId] = useState<string | null>(null);
  const [priceVisible, setPriceVisible] = useState(false);

  useEffect(() => storeForm(form), [form]);

  useEffect(() => {
    Promise.all([api.listIngredients(), api.getPricingSettings(), api.listSalesFees()])
      .then(([ingredients, pricing, salesFees]) => {
        setSaved(ingredients);
        setSettings(pricing);
        setFees(salesFees);
        // A draft may point to ingredients that no longer exist
        setForm((f) => ({
          ...f,
          rows: f.rows.map((r) =>
            r.ingredientId && !ingredients.some((i) => i.id === r.ingredientId)
              ? { ...r, ingredientId: null }
              : r
          ),
        }));
        setReady(true);
      })
      .catch((err) =>
        setLoadError(err instanceof Error ? err.message : 'Não foi possível carregar seus ingredientes.')
      );
  }, []);

  // The floating price is only useful while the real one is off screen
  useEffect(() => {
    if (!priceRef.current) return;
    const observer = new IntersectionObserver(([e]) => setPriceVisible(e.isIntersecting), {
      rootMargin: '0px 0px -40% 0px',
    });
    observer.observe(priceRef.current);
    return () => observer.disconnect();
  }, [form.started]);

  /** Asks before replacing a calculation that was not saved */
  const canDiscard = async () =>
    !form.dirty ||
    confirm({
      title: 'Descartar este cálculo?',
      text: 'Você ainda não salvou o que mudou aqui.',
      action: 'Descartar',
      cancel: 'Continuar editando',
    });

  async function openRequested(id: string | null) {
    if (!(await canDiscard())) return;
    setSavedName(null);
    setSaveError(null);
    if (!id) return setForm(emptyForm());
    try {
      const [allProducts, recipes] = await Promise.all([api.listProducts(), api.listRecipes()]);
      const product = allProducts.find((p) => p.id === id);
      const recipe = product && calculatorRecipe(product, allProducts, recipes);
      if (!product || !recipe) throw new Error('Este doce não pode ser aberto na calculadora.');
      setForm(formFromProduct(product, recipe, saved));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Não foi possível abrir o doce.');
    }
  }

  // Opens a saved sweet (?doce=id) or a clean calculation (?novo=1)
  const doceId = searchParams.get('doce');
  const wantsNew = searchParams.get('novo') === '1';
  useEffect(() => {
    if (!ready || (!doceId && !wantsNew)) {
      if (!doceId && !wantsNew) handledParams.current = null;
      return;
    }
    const key = doceId ?? 'novo';
    if (handledParams.current === key) return;
    handledParams.current = key;
    setSearchParams({}, { replace: true });
    if (doceId && form.productId === doceId && form.dirty) return; // keeps unsaved edits of this sweet
    openRequested(doceId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, doceId, wantsNew]);

  function change(patch: Partial<CalcForm>) {
    setSavedName(null);
    setForm((f) => ({ ...f, ...patch, dirty: true }));
  }

  function updateRow(id: string, patch: Partial<RowState>) {
    setSavedName(null);
    setForm((f) => ({
      ...f,
      dirty: true,
      rows: f.rows.map((r) => (r.id === id ? patchRow(r, patch) : r)),
    }));
  }

  const hourlyCents =
    hourlyDraft !== null ? parseReaisInput(hourlyDraft) : (settings?.hourly_rate_cents ?? 0);
  const fixedPerHour = settings?.fixed_cost_per_hour_cents ?? 0;
  const hours = form.hours ?? 0;
  const laborCents = calculateLaborCost(hourlyCents, hours);
  const fixedCents = Math.round(fixedPerHour * hours);
  // Whoever already tracks monthly expenses would count gas and power twice
  const miscPercent = form.misc ?? (fixedPerHour > 0 ? 0 : 10);

  const activeFee = fees.filter((f) => f.active).reduce((a, f) => a + f.percentage, 0);
  const feePct = activeFee > 0 ? activeFee : Math.min(0.9, positive(form.fee) / 100);
  const profitPct = positive(form.percent) / 100;

  const items = useMemo(() => form.rows.map((r) => rowToItem(r, saved)), [form.rows, saved]);
  const result = computeQuick({
    items,
    miscPct: miscPercent / 100,
    timeCents: laborCents + fixedCents,
    yieldUnits: positive(form.yieldUnits) || 1,
    profitPct,
    feePct,
    customPriceCents: parseReaisInput(form.customPrice),
  });
  const missing = incompleteRows(form.rows, saved);
  const hasCost = result.unitCostCents > 0;
  const rounded = friendlyPrice(result.suggestedCents);
  const each = result.units > 1;

  async function saveHourlyRate() {
    if (hourlyDraft === null || !settings) return;
    if (hourlyCents !== settings.hourly_rate_cents) {
      setSettings(await api.updatePricingSettings({ hourly_rate_cents: hourlyCents }));
    }
    setHourlyDraft(null);
  }

  /** Reuses, updates or creates the ingredient of each row; returns the recipe lines. */
  async function saveIngredients(rows: RowState[]) {
    let known = saved;
    const lines: { ingredient_id: string; quantity: number; unit: string }[] = [];
    try {
      for (const row of rows) {
        const it = rowToItem(row, known);
        const purchase = {
          purchase_price_cents: it.paidCents,
          purchase_quantity: it.packageQty,
          purchase_unit: it.packageUnit,
        };
        let own = matchSaved(row, known);
        if (!own) {
          const c = findInCatalog(row.name);
          own = await api.createIngredient({
            name: row.name.trim(),
            category: c?.category ?? 'Outros',
            type: c?.type ?? 'raw_material',
            ...purchase,
            reference_unit: referenceUnitFor(it.packageUnit),
            loss_percentage: 0,
          });
          known = [own, ...known];
        } else if (
          own.purchase_price_cents !== it.paidCents ||
          own.purchase_quantity !== it.packageQty ||
          own.purchase_unit !== it.packageUnit
        ) {
          const updated = await api.updateIngredient(own.id, purchase);
          own = updated;
          known = known.map((i) => (i.id === updated.id ? updated : i));
        }
        lines.push({ ingredient_id: own.id, quantity: it.usedQty, unit: it.usedUnit });
      }
    } finally {
      // Even if a later request fails, a retry must see what was already saved
      setSaved(known);
    }
    return lines;
  }

  async function saveProduct() {
    const name = form.name.trim();
    const rows = form.rows.filter((r) => !rowIsBlank(r));
    if (!name) return setSaveError('Dê um nome ao doce, lá no começo da página.');
    if (missing.length > 0) {
      return setSaveError(
        `Complete ou remova: ${missing.map((r) => r.name.trim() || 'ingrediente sem nome').join(', ')}.`
      );
    }
    if (rows.length === 0) return setSaveError('Coloque pelo menos um ingrediente.');
    if (rows.some((r) => !r.name.trim())) return setSaveError('Há um ingrediente sem nome.');
    // The same ingredient has one price, so two different ones would silently overwrite each other
    const priceByIngredient = new Map<string, string>();
    for (const r of rows) {
      const key = matchSaved(r, saved)?.id ?? normalizeName(r.name);
      const price = `${parseReaisInput(r.paid)}/${positive(r.packageQty)}${r.packageUnit}`;
      if ((priceByIngredient.get(key) ?? price) !== price) {
        return setSaveError(`"${r.name.trim()}" aparece duas vezes com preços diferentes.`);
      }
      priceByIngredient.set(key, price);
    }

    setSaving(true);
    setSaveError(null);
    try {
      await saveHourlyRate();
      if (activeFee === 0 && feePct > 0) {
        const old = fees.find((f) => f.name === FEE_NAME);
        const fee = old
          ? await api.updateSalesFee(old.id, { percentage: feePct, active: true })
          : await api.createSalesFee({ name: FEE_NAME, percentage: feePct, active: true });
        setFees((all) => [...all.filter((f) => f.id !== fee.id), fee]);
      }

      const recipeData = {
        name,
        yield_amount: result.units,
        yield_unit: 'un',
        labor_hours: hours,
        misc_percentage: miscPercent / 100,
        ingredients: await saveIngredients(rows),
      };
      let recipeId = form.recipeId;
      if (recipeId) {
        await api.updateRecipe(recipeId, recipeData);
      } else {
        recipeId = (await api.createRecipe({ ...recipeData, category: 'Doce' })).id;
        const id = recipeId;
        setForm((f) => ({ ...f, recipeId: id }));
      }

      const productData = {
        name,
        pricing_method: 'markup' as const,
        markup_percentage: profitPct,
        sale_price_cents: result.priceCents,
        components: [
          { component_type: 'recipe' as const, recipe_id: recipeId, quantity: 1, unit: 'un' },
        ],
      };
      const product = form.productId
        ? await api.updateProduct(form.productId, productData)
        : await api.createProduct(productData);

      setForm((f) => ({
        ...f,
        recipeId,
        productId: product.id,
        dirty: false,
        rows: f.rows.map((r) => ({ ...r, editingPrice: false })),
      }));
      setSavedName(name);
      // Shows other sweets affected by a new ingredient price; the save itself already worked
      await api.listProducts().then(setProducts).catch(() => {});
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  }

  async function startOver() {
    if (!(await canDiscard())) return;
    setSavedName(null);
    setSaveError(null);
    setForm(emptyForm());
  }

  const errorBanner = loadError && (
    <div role="alert" className="bg-alert-soft border border-alert-border text-alert rounded-xl p-3.5 text-xs">
      {loadError}
    </div>
  );

  if (!form.started) {
    return (
      <div key="inicio" className="space-y-6 max-w-[760px] mx-auto">
        <header>
          <h1 className="start-title text-cocoa">O que você vai precificar?</h1>
          <p className="text-sm text-cocoa-secondary mt-1.5">
            Comece por um modelo e ajuste para a sua receita. Você só coloca os preços.
          </p>
        </header>
        {errorBanner}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={!ready && !loadError}
              onClick={() => setForm(formFromTemplate(t, saved))}
              className={`sweet-card sweet-card-${t.art} group text-left disabled:opacity-60`}
            >
              <SweetArt name={t.art} className="sweet-card-art" />
              <span className="font-display mt-3 block text-lg font-semibold leading-tight text-cocoa sm:text-[22px]">
                {t.name}
              </span>
              <span className="mt-1 block text-xs text-cocoa-secondary">
                {t.items.length} itens já listados
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setForm({ ...emptyForm(), started: true })}
          className="btn-secondary w-full !h-12 !text-sm"
        >
          <Plus size={16} />
          <span>É outro doce</span>
        </button>
      </div>
    );
  }

  return (
    <div key="calculo" className="space-y-6 pb-16 lg:pb-0">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cocoa">Calcular preço</h1>
          <p className="text-sm text-cocoa-secondary mt-1.5">
            Diga o que usou e quanto pagou. O preço aparece na hora.
          </p>
        </div>
        <button type="button" onClick={startOver} className="btn-secondary shrink-0">
          <RotateCcw size={14} />
          <span>Outro doce</span>
        </button>
      </header>
      {errorBanner}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6">
          <section className="editorial-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-cocoa">1. O doce</h2>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-3">
              <label className="space-y-1">
                <span className="eyebrow">Nome</span>
                <input
                  className="input-editorial"
                  placeholder="Ex.: brigadeiro tradicional"
                  value={form.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <label className="space-y-1">
                <span className="eyebrow">Rende quantas unidades?</span>
                <input
                  className="input-editorial"
                  inputMode="numeric"
                  placeholder="1"
                  value={form.yieldUnits}
                  onChange={(e) => change({ yieldUnits: e.target.value })}
                />
              </label>
            </div>
          </section>

          <section className="editorial-card p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-cocoa">2. O que você usou</h2>
              <p className="text-xs text-cocoa-secondary mt-0.5">
                Ingredientes, forminhas e caixas. O app guarda os preços para a próxima vez.
              </p>
            </div>
            <div>
              {form.rows.map((row) => (
                <CollapsibleRow
                  key={row.id}
                  animateIn={row.id === addedRowId}
                  onRemove={() => {
                    setSavedName(null);
                    setForm((f) => ({ ...f, dirty: true, rows: f.rows.filter((r) => r.id !== row.id) }));
                  }}
                >
                  {(remove) => (
                    <IngredientRow
                      row={row}
                      saved={saved}
                      onChange={(patch) => updateRow(row.id, patch)}
                      onRemove={remove}
                    />
                  )}
                </CollapsibleRow>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const row = newRow();
                setAddedRowId(row.id);
                change({ rows: [...form.rows, row] });
              }}
              className="btn-secondary w-full !h-11 !mt-1"
            >
              <Plus size={14} />
              <span>Adicionar ingrediente</span>
            </button>
          </section>

          <section className="editorial-card p-5 space-y-5">
            <h2 className="text-sm font-semibold text-cocoa">3. Seu trabalho e gastos miúdos</h2>
            <div className="space-y-2">
              <p className="text-xs font-medium text-cocoa">Quanto tempo você leva para fazer tudo?</p>
              <ChipPicker
                key={`time-${form.productId ?? 'novo'}`}
                label="Tempo de trabalho"
                options={TIME_OPTIONS}
                value={form.hours}
                onChange={(h) => change({ hours: h })}
                suffix="horas"
                max={200}
              />
              {hours > 0 && settings && (
                <div className="bg-linen rounded-xl px-3.5 py-3 text-xs text-cocoa-secondary space-y-1">
                  {hourlyDraft !== null || settings.hourly_rate_cents === 0 ? (
                    <label className="flex flex-wrap items-center gap-2">
                      <span className="text-cocoa font-medium">Quanto quer ganhar por hora? R$</span>
                      <input
                        className="input-editorial !w-24 !h-10"
                        inputMode="decimal"
                        placeholder="Ex.: 20"
                        value={hourlyDraft ?? ''}
                        onChange={(e) => {
                          setSavedName(null);
                          setHourlyDraft(e.target.value);
                        }}
                        onBlur={() => {
                          if (hourlyCents > 0) {
                            saveHourlyRate().catch(() =>
                              setSaveError('Não foi possível guardar o valor da sua hora.')
                            );
                          }
                        }}
                      />
                      <span className="basis-full text-xs">
                        Você responde uma vez só. O valor vale para todos os doces.
                      </span>
                    </label>
                  ) : (
                    <p>
                      Sua hora vale{' '}
                      <strong className="text-cocoa">{formatCents(settings.hourly_rate_cents)}</strong>.{' '}
                      <button
                        type="button"
                        className="text-copper font-medium hover:underline"
                        onClick={() => setHourlyDraft(centsToInputValue(settings.hourly_rate_cents))}
                      >
                        Mudar
                      </button>
                    </p>
                  )}
                  {fixedPerHour > 0 && (
                    <p>
                      Despesas do mês: mais {formatCents(fixedPerHour)} por hora.{' '}
                      <Link to="/custos" className="text-copper font-medium hover:underline">
                        Ver
                      </Link>
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-xs font-medium text-cocoa">Gás, luz, plástico e etiqueta</p>
                <p className="text-xs text-cocoa-secondary mt-0.5">
                  Não precisa anotar tudo: é uma estimativa sobre o custo dos ingredientes.
                </p>
              </div>
              <ChipPicker
                key={`misc-${form.productId ?? 'novo'}`}
                label="Gastos miúdos"
                options={MISC_OPTIONS}
                value={miscPercent}
                onChange={(m) => change({ misc: m })}
                suffix="%"
                max={100}
              />
            </div>
          </section>
        </div>

        <aside ref={priceRef} className="editorial-card p-5 space-y-5 lg:sticky lg:top-20 scroll-mt-20">
          <h2 className="text-sm font-semibold text-cocoa">4. Seu preço</h2>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-cocoa-secondary">Lucro em cima do custo</span>
              <strong className="text-copper font-semibold">{form.percent || 0}%</strong>
            </div>
            <input
              type="range"
              min="0"
              max="300"
              step="5"
              value={positive(form.percent)}
              onChange={(e) => change({ percent: e.target.value, customPrice: '' })}
              className="copper-slider w-full"
              aria-label="Porcentagem de lucro"
            />
            <div className="flex flex-wrap gap-1.5">
              {PERCENT_OPTIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => change({ percent: String(p), customPrice: '' })}
                  className={`min-h-[36px] px-3 rounded-full text-xs border transition-colors ${
                    positive(form.percent) === p
                      ? 'bg-copper text-white border-copper'
                      : 'bg-white text-cocoa-secondary border-linen-border hover:border-cocoa-subtle'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>

          {!hasCost ? (
            <p className="text-sm text-cocoa-secondary bg-linen border border-linen-border rounded-xl p-4">
              Coloque o preço de um ingrediente para começar a ver o resultado.
            </p>
          ) : (
            <>
              <div className="price-hero space-y-4">
                <div className="text-center space-y-1.5">
                  <p className="text-xs text-[#F2C8A8]">
                    {missing.length > 0
                      ? 'Preço até agora'
                      : each
                        ? 'Venda cada unidade por'
                        : 'Venda por'}
                  </p>
                  <p className="price-hero-value">
                    <LivePrice cents={result.priceCents} />
                  </p>
                  <p className="inline-flex items-center whitespace-pre rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/90">
                    {result.profitPerUnitCents >= 0 ? 'lucro de ' : 'prejuízo de '}
                    <LivePrice cents={Math.abs(result.profitPerUnitCents)} />
                    {each ? ' em cada' : ''}
                  </p>
                </div>
                <PriceSplitBar
                  costCents={result.unitCostCents}
                  feeCents={result.feeCents}
                  profitCents={result.profitPerUnitCents}
                />
                <div className="space-y-1.5 pt-3 border-t border-white/15 text-xs">
                  <Line label="Ingredientes e embalagens" value={formatCents(result.ingredientsCents)} />
                  {result.miscCents > 0 && (
                    <Line label={`Gastos miúdos (${numberToInput(miscPercent)}%)`} value={formatCents(result.miscCents)} />
                  )}
                  {laborCents > 0 && <Line label="Seu trabalho" value={formatCents(laborCents)} />}
                  {fixedCents > 0 && <Line label="Despesas do mês" value={formatCents(fixedCents)} />}
                  <Line
                    label={each ? `Custo de ${result.units} unidades` : 'Custo total'}
                    value={formatCents(result.batchCents)}
                  />
                  {each && <Line label="Custo de cada" value={formatCents(result.unitCostCents)} />}
                  {result.feeCents > 0 && (
                    <Line label={each ? 'Taxa em cada' : 'Taxa'} value={formatCents(result.feeCents)} />
                  )}
                  {each && (
                    <Line label="Lucro vendendo tudo" value={formatCents(result.profitBatchCents)} strong />
                  )}
                </div>
              </div>

              {missing.length > 0 && (
                <p className="text-xs text-cocoa bg-copper-soft rounded-xl px-3.5 py-3">
                  Ainda falta completar: {missing.map((r) => r.name.trim() || 'ingrediente sem nome').join(', ')}.
                </p>
              )}
              {(form.hours === null || (hours > 0 && hourlyCents === 0)) && (
                <p className="text-xs text-cocoa bg-copper-soft rounded-xl px-3.5 py-3">
                  Seu trabalho ainda não está no preço.{' '}
                  {form.hours === null ? 'Escolha o tempo no passo 3.' : 'Diga quanto quer ganhar por hora no passo 3.'}
                </p>
              )}

              {!form.customPrice && rounded !== result.suggestedCents && (
                <button
                  type="button"
                  className="btn-secondary w-full !h-11"
                  onClick={() => change({ customPrice: centsToInputValue(rounded) })}
                >
                  Arredondar para {formatCents(rounded)}
                </button>
              )}
              {form.customPrice && (
                <p className="text-xs text-cocoa-secondary flex justify-between gap-2">
                  <span>O preço sugerido era {formatCents(result.suggestedCents)}.</span>
                  <button
                    type="button"
                    className="text-copper font-medium hover:underline shrink-0"
                    onClick={() => change({ customPrice: '' })}
                  >
                    Voltar a ele
                  </button>
                </p>
              )}

              <details className="rounded-xl border border-linen-border bg-white">
                <summary className="px-3.5 py-3 text-xs font-medium text-cocoa cursor-pointer">
                  Mais opções: taxa, outro preço, comparar
                </summary>
                <div className="px-3.5 pb-3.5 space-y-4">
                  {activeFee > 0 ? (
                    <p className="text-xs text-cocoa-secondary">
                      Taxa de venda de {numberToInput(Number((activeFee * 100).toFixed(2)))}% já incluída.{' '}
                      <Link to="/custos" className="text-copper font-medium hover:underline">
                        Mudar
                      </Link>
                    </p>
                  ) : (
                    <label className="block space-y-1">
                      <span className="eyebrow">Taxa da maquininha ou app (%)</span>
                      <input
                        className="input-editorial"
                        inputMode="decimal"
                        placeholder="0"
                        value={form.fee}
                        onChange={(e) => change({ fee: e.target.value })}
                      />
                      <span className="block text-xs text-cocoa-secondary">
                        Ao salvar, vale para todos os seus doces.
                      </span>
                    </label>
                  )}
                  <label className="block space-y-1">
                    <span className="eyebrow">Quero cobrar (R$)</span>
                    <input
                      className="input-editorial"
                      inputMode="decimal"
                      placeholder={centsToInputValue(result.suggestedCents)}
                      value={form.customPrice}
                      onChange={(e) => change({ customPrice: e.target.value })}
                    />
                  </label>
                  <div className="rounded-xl border border-linen-border overflow-hidden">
                    <div className="grid grid-cols-3 px-3 py-1.5 bg-linen-secondary text-xs text-cocoa-secondary">
                      <span>Lucro</span>
                      <span className="text-right">Preço</span>
                      <span className="text-right">Você ganha</span>
                    </div>
                    {PERCENT_OPTIONS.map((p) => {
                      const price = priceForUnit(result.unitCostCents, p / 100, feePct);
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => change({ percent: String(p), customPrice: '' })}
                          className="grid grid-cols-3 w-full px-3 py-2 text-xs border-t border-linen-border text-left text-cocoa hover:bg-linen"
                        >
                          <span>{p}%</span>
                          <span className="text-right">{formatCents(price)}</span>
                          <span className="text-right">
                            {formatCents(price - Math.round(price * feePct) - result.unitCostCents)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </details>

              <div className="space-y-2" aria-live="polite">
                {savedName ? (
                  <SavedNotice name={savedName} onStartOver={startOver} />
                ) : (
                  <button
                    type="button"
                    onClick={saveProduct}
                    disabled={saving || !ready}
                    className="btn-primary w-full !h-12 !text-sm"
                  >
                    <Save size={16} />
                    <span>{saving ? 'Salvando...' : form.productId ? 'Salvar mudanças' : 'Salvar doce'}</span>
                  </button>
                )}
                {saveError && (
                  <p role="alert" className="text-xs text-alert">
                    {saveError}
                  </p>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      {savedName && (
        <RepriceNotice products={products} onChanged={async () => setProducts(await api.listProducts())} />
      )}

      {hasCost && !priceVisible && (
        <button
          type="button"
          onClick={() => priceRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="lg:hidden fixed left-3 right-3 bottom-[calc(66px+env(safe-area-inset-bottom,0px))] z-20 rounded-2xl bg-choco text-white shadow-lift px-4 py-3 flex items-center justify-between text-xs"
        >
          <span className="text-white/75">
            {missing.length > 0 ? `Faltam ${missing.length} ${missing.length === 1 ? 'item' : 'itens'}` : each ? 'Preço de cada' : 'Preço'}
          </span>
          <strong className="text-lg font-semibold">
            <LivePrice cents={result.priceCents} />
          </strong>
        </button>
      )}
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-white/70">{label}</span>
      <span className={strong ? 'text-[#9BE0B8] font-semibold' : 'text-white font-medium'}>{value}</span>
    </div>
  );
}
