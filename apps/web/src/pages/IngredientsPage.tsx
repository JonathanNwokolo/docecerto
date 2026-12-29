import { useEffect, useMemo, useState } from 'react';
import { useConfirm } from '../components/ConfirmDialog';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, History, Pencil, Trash2, X } from 'lucide-react';
import { calculateUnitCost, convertUnit } from '@doce-certo/core';
import {
  api,
  type IngredientDTO,
  type IngredientPriceHistoryDTO,
  type ProductDTO,
} from '../services/api';
import { Drawer } from '../components/Drawer';
import { EmptyState } from '../components/EmptyState';
import { NameSuggest } from '../components/NameSuggest';
import { RepriceNotice } from '../components/RepriceNotice';
import { findInCatalog, type CatalogItem } from '../utils/catalog';
import { referenceUnitFor } from '../utils/quickCalc';
import {
  centsToInputValue,
  formatCents,
  formatDateBR,
  formatUnitCost,
  numberToInput,
  parseDecimalBR,
  parseReaisInput,
} from '../utils/format';

type Unit = 'kg' | 'g' | 'L' | 'ml' | 'un';

const COMPATIBLE_UNITS: Record<Unit, Unit[]> = {
  kg: ['g', 'kg'],
  g: ['g', 'kg'],
  L: ['ml', 'L'],
  ml: ['ml', 'L'],
  un: ['un'],
};

const SUGGESTED_CATEGORIES = [
  'Farinha',
  'Açúcar',
  'Chocolate',
  'Laticínio',
  'Ovos',
  'Frutas',
  'Embalagem',
  'Outros',
];

interface FormState {
  name: string;
  category: string;
  type: 'raw_material' | 'packaging';
  priceReais: string;
  purchaseQuantity: string;
  purchaseUnit: Unit;
  referenceUnit: Unit;
  lossPercent: string;
  notes: string;
}

const INITIAL_FORM: FormState = {
  name: '',
  category: 'Outros',
  type: 'raw_material',
  priceReais: '',
  purchaseQuantity: '1',
  purchaseUnit: 'kg',
  referenceUnit: 'g',
  lossPercent: '0',
  notes: '',
};

export function IngredientsPage() {
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<IngredientDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'raw_material' | 'packaging'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [historyItem, setHistoryItem] = useState<IngredientDTO | null>(null);
  const [historyRows, setHistoryRows] = useState<IngredientPriceHistoryDTO[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  async function loadProducts() {
    setProducts(await api.listProducts());
  }

  async function loadIngredients() {
    try {
      setLoading(true);
      setError(null);
      const data = await api.listIngredients();
      setItems(data);
      // Only feeds the price notice: the list works without it
      await loadProducts().catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar ingredientes');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadIngredients();
  }, []);

  useEffect(() => {
    if (searchParams.get('novo') === '1') {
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

  function openEditModal(item: IngredientDTO) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      type: item.type,
      priceReais: centsToInputValue(item.purchase_price_cents),
      purchaseQuantity: numberToInput(item.purchase_quantity),
      purchaseUnit: item.purchase_unit,
      referenceUnit: item.reference_unit,
      lossPercent: String(Math.round(item.loss_percentage * 100)),
      notes: item.notes ?? '',
    });
    setFormError(null);
    setShowForm(true);
  }

  function handlePurchaseUnitChange(nextUnit: Unit) {
    const allowed = COMPATIBLE_UNITS[nextUnit];
    setForm((prev) => ({
      ...prev,
      purchaseUnit: nextUnit,
      referenceUnit: allowed.includes(prev.referenceUnit) ? prev.referenceUnit : allowed[0],
    }));
  }

  /** Fills package, category and type for a known ingredient */
  function applyCatalog(item: CatalogItem, name = item.name) {
    setForm((prev) => ({
      ...prev,
      name,
      category: item.category,
      type: item.type ?? 'raw_material',
      purchaseQuantity: numberToInput(item.packageQty),
      purchaseUnit: item.packageUnit,
      referenceUnit: referenceUnitFor(item.packageUnit),
    }));
  }

  function fillFromName() {
    if (editingId || form.priceReais.trim()) return;
    const untouched =
      form.purchaseQuantity === INITIAL_FORM.purchaseQuantity &&
      form.purchaseUnit === INITIAL_FORM.purchaseUnit;
    const known = findInCatalog(form.name);
    if (known && untouched) applyCatalog(known, form.name);
  }

  const previewUnitCost = useMemo(() => {
    try {
      const priceCents = parseReaisInput(form.priceReais);
      const qty = parseDecimalBR(form.purchaseQuantity);
      const loss = (parseDecimalBR(form.lossPercent) || 0) / 100;
      if (qty <= 0 || Number.isNaN(qty) || loss < 0 || loss >= 1) return null;
      const converted = convertUnit(qty, form.purchaseUnit, form.referenceUnit);
      const cost = calculateUnitCost(priceCents, converted, loss);
      return cost.toDP(4).toNumber();
    } catch {
      return null;
    }
  }, [form.priceReais, form.purchaseQuantity, form.purchaseUnit, form.referenceUnit, form.lossPercent]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const priceCents = parseReaisInput(form.priceReais);
    const qty = parseDecimalBR(form.purchaseQuantity);
    const loss = (parseDecimalBR(form.lossPercent) || 0) / 100;

    if (!form.name.trim()) {
      setFormError('Informe o nome do ingrediente.');
      return;
    }
    if (!qty || qty <= 0) {
      setFormError('A quantidade comprada deve ser maior que zero.');
      return;
    }
    if (loss < 0 || loss >= 1) {
      setFormError('A perda deve ficar entre 0% e 99%.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category.trim() || 'Outros',
      type: form.type,
      purchase_price_cents: priceCents,
      purchase_quantity: qty,
      purchase_unit: form.purchaseUnit,
      reference_unit: form.referenceUnit,
      loss_percentage: loss,
      notes: form.notes.trim() || undefined,
    };

    try {
      setSaving(true);
      if (editingId) {
        await api.updateIngredient(editingId, payload);
      } else {
        await api.createIngredient(payload);
      }
      setShowForm(false);
      await loadIngredients();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar ingrediente');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: IngredientDTO) {
    const ok = await confirm({
      title: `Excluir ${item.name}?`,
      text: 'Não dá para desfazer.',
      action: 'Excluir ingrediente',
    });
    if (!ok) return;
    try {
      await api.deleteIngredient(item.id);
      await loadIngredients();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir ingrediente');
    }
  }

  async function openHistory(item: IngredientDTO) {
    setHistoryItem(item);
    setLoadingHistory(true);
    try {
      const data = await api.getIngredientHistory(item.id);
      setHistoryRows(data);
    } catch {
      setHistoryRows([]);
    } finally {
      setLoadingHistory(false);
    }
  }

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.category))).sort(),
    [items]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, query, typeFilter, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cocoa">Meus ingredientes</h1>
          <p className="text-sm text-cocoa-secondary mt-0.5">
            Mudou o preço no mercado? Atualize aqui e veja quais doces foram afetados.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary self-start sm:self-auto">
          <Plus size={15} />
          <span>Novo ingrediente</span>
        </button>
      </header>

      <RepriceNotice products={products} onChanged={loadProducts} />

      {/* Filter Bar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative w-full sm:max-w-[320px]">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cocoa-subtle"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ingrediente ou categoria..."
              className="input-editorial pl-9 h-10 text-xs"
            />
          </div>

          <div className="segmented-track self-start">
            {[
              { value: 'all', label: 'Todos' },
              { value: 'raw_material', label: 'Ingredientes' },
              { value: 'packaging', label: 'Embalagens' },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setTypeFilter(tab.value as typeof typeFilter)}
                className={`segmented-item ${
                  typeFilter === tab.value ? 'segmented-item-active' : ''
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {categories.length > 0 && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-editorial h-10 text-xs w-full md:w-[190px]"
          >
            <option value="all">Todas as categorias</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        )}
      </section>

      {error && (
        <div className="bg-alert-soft border border-alert-border text-alert rounded-xl p-3.5 text-xs">
          {error}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="editorial-card p-10 text-center text-cocoa-secondary text-sm">
          Carregando ingredientes...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          art="tigela"
          title={items.length === 0 ? 'Sua despensa está vazia' : 'Nenhum ingrediente encontrado'}
          text={
            items.length === 0
              ? 'Os ingredientes aparecem aqui sozinhos quando você salva um doce. Se preferir, cadastre um agora.'
              : 'Tente limpar a busca ou mudar os filtros selecionados.'
          }
        />
      ) : (
        <>
          {/* Desktop Editorial Table */}
          <div className="hidden md:block editorial-card px-5 pb-4 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-linen-border text-xs font-semibold text-cocoa-subtle">
                  <th className="py-3 pr-4 font-semibold">Ingrediente / Categoria</th>
                  <th className="py-3 px-4 font-semibold">Compra</th>
                  <th className="py-3 px-4 font-semibold">Perda</th>
                  <th className="py-3 px-4 font-semibold text-right">Custo de uso</th>
                  <th className="py-3 pl-4 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linen-border text-sm">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-linen-surface/80 transition-colors group"
                  >
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-cocoa">{item.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-cocoa-subtle">{item.category}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-linen-secondary text-cocoa-secondary">
                          {item.type === 'packaging' ? 'Embalagem' : 'Ingrediente'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-cocoa-secondary">
                      <strong className="text-cocoa font-medium">
                        {formatCents(item.purchase_price_cents)}
                      </strong>{' '}
                      por {item.purchase_quantity} {item.purchase_unit}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-cocoa-secondary">
                      {item.loss_percentage > 0
                        ? `${Math.round(item.loss_percentage * 100)}%`
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-copper text-xs sm:text-sm">
                      {formatUnitCost(item.unit_cost_exact_cents, item.reference_unit)}
                    </td>
                    <td className="py-3.5 pl-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openHistory(item)}
                          title="Histórico de preços"
                          className="p-2 rounded-full text-cocoa-secondary hover:bg-linen-secondary hover:text-cocoa transition-colors"
                        >
                          <History size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="Editar ingrediente"
                          className="p-2 rounded-full text-cocoa-secondary hover:bg-copper-soft hover:text-copper transition-colors"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Excluir ingrediente"
                          className="p-2 rounded-full text-cocoa-secondary hover:bg-alert-soft hover:text-alert transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-cocoa-subtle pt-3">
              {filtered.length}{' '}
              {filtered.length === 1 ? 'ingrediente' : 'ingredientes'}
            </p>
          </div>

          {/* Mobile Editorial Cards */}
          <div className="md:hidden space-y-2.5">
            {filtered.map((item) => (
              <article key={item.id} className="editorial-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-medium text-cocoa truncate">{item.name}</h3>
                    <p className="text-xs text-cocoa-subtle mt-0.5">
                      {item.category} · {item.purchase_quantity} {item.purchase_unit} por{' '}
                      <strong className="text-cocoa">
                        {formatCents(item.purchase_price_cents)}
                      </strong>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-copper">
                      {formatUnitCost(item.unit_cost_exact_cents, item.reference_unit)}
                    </p>
                    {item.loss_percentage > 0 && (
                      <p className="text-xs text-cocoa-subtle">
                        perda {Math.round(item.loss_percentage * 100)}%
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 pt-2 border-t border-linen-border">
                  <button
                    type="button"
                    onClick={() => openHistory(item)}
                    className="flex-1 py-2 text-xs text-cocoa-secondary flex items-center justify-center gap-1.5"
                  >
                    <History size={14} /> Histórico
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="flex-1 py-2 text-xs text-copper font-medium flex items-center justify-center gap-1.5"
                  >
                    <Pencil size={14} /> Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-2 text-alert"
                    aria-label={`Excluir ${item.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Right Slide-Over Drawer: Create / Edit */}
      <Drawer
        open={showForm}
        onClose={() => setShowForm(false)}
        label={editingId ? 'Editar ingrediente' : 'Novo ingrediente'}
        className="max-w-[520px] p-6 sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">{editingId ? 'Atualizar preço ou embalagem' : 'Novo cadastro'}</p>
            <h3 className="font-display font-semibold text-2xl text-cocoa mt-1">
              {editingId ? 'Editar ingrediente' : 'Novo ingrediente'}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => setShowForm(false)}
            className="p-2 rounded-full text-cocoa-secondary hover:bg-linen-secondary"
          >
            <X size={18} />
          </button>
        </div>

        {formError && (
          <div className="bg-alert-soft border border-alert-border text-alert rounded-xl p-3 text-xs">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ingredient-nome-do-ingrediente" className="field-label">
              Nome do ingrediente *
            </label>
            <NameSuggest id="ingredient-nome-do-ingrediente"
              label="Nome do ingrediente"
              placeholder="Ex.: leite condensado"
              required
              value={form.name}
              onChange={(name) => setForm((prev) => ({ ...prev, name }))}
              onPickCatalog={(item) => applyCatalog(item)}
              onCommit={fillFromName}
            />
          </div>

          <div className="grid grid-cols-[1fr_1fr_76px] gap-3 items-end">
            <div>
              <label htmlFor="ingredient-preco-pago" className="field-label">
                Preço pago (R$) *
              </label>
              <input id="ingredient-preco-pago"
                type="text"
                inputMode="decimal"
                required
                value={form.priceReais}
                onChange={(e) => setForm({ ...form, priceReais: e.target.value })}
                placeholder="6,00"
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="ingredient-vem-quanto" className="field-label">
                Vem quanto? *
              </label>
              <input id="ingredient-vem-quanto"
                type="text"
                inputMode="decimal"
                required
                value={form.purchaseQuantity}
                onChange={(e) => setForm({ ...form, purchaseQuantity: e.target.value })}
                placeholder="1"
                className="input-editorial"
              />
            </div>
            <div>
              <label htmlFor="ingredient-unidade" className="field-label">
                Unidade
              </label>
              <select id="ingredient-unidade"
                value={form.purchaseUnit}
                onChange={(e) => handlePurchaseUnitChange(e.target.value as Unit)}
                className="input-editorial"
              >
                <option value="kg">kg</option>
                <option value="g">g</option>
                <option value="L">L</option>
                <option value="ml">ml</option>
                <option value="un">un</option>
              </select>
            </div>
          </div>

          {previewUnitCost !== null && (
            <div className="bg-linen-secondary border border-linen-border rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="eyebrow">Quanto custa usar</p>
                <p className="text-xs text-cocoa-secondary mt-0.5">
                  Conta feita com o que você pagou
                </p>
              </div>
              <strong className="font-display text-xl text-copper font-semibold">
                {formatUnitCost(previewUnitCost, form.referenceUnit)}
              </strong>
            </div>
          )}

          <details className="rounded-xl border border-linen-border bg-white">
            <summary className="px-4 py-3 text-xs font-medium text-cocoa cursor-pointer">
              Mais detalhes (opcional)
            </summary>
            <div className="px-4 pb-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ingredient-tipo" className="field-label">
                    Tipo
                  </label>
                  <select id="ingredient-tipo"
                    value={form.type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        type: e.target.value as 'raw_material' | 'packaging',
                        category:
                          e.target.value === 'packaging' ? 'Embalagem' : form.category,
                      })
                    }
                    className="input-editorial"
                  >
                    <option value="raw_material">Ingrediente</option>
                    <option value="packaging">Embalagem</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ingredient-categoria" className="field-label">
                    Categoria
                  </label>
                  <input id="ingredient-categoria"
                    type="text"
                    list="ingredient-categories"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-editorial"
                  />
                  <datalist id="ingredient-categories">
                    {SUGGESTED_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ingredient-mostrar-custo-por" className="field-label">
                    Mostrar custo por
                  </label>
                  <select id="ingredient-mostrar-custo-por"
                    value={form.referenceUnit}
                    onChange={(e) => setForm({ ...form, referenceUnit: e.target.value as Unit })}
                    className="input-editorial"
                  >
                    {COMPATIBLE_UNITS[form.purchaseUnit].map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ingredient-quanto-se-perde" className="field-label">
                    Quanto se perde (%)
                  </label>
                  <input id="ingredient-quanto-se-perde"
                    type="number"
                    min="0"
                    max="99"
                    value={form.lossPercent}
                    onChange={(e) => setForm({ ...form, lossPercent: e.target.value })}
                    className="input-editorial"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ingredient-observacoes" className="field-label">
                  Observações (opcional)
                </label>
                <textarea id="ingredient-observacoes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Marca, fornecedor..."
                  className="w-full bg-linen-surface border border-linen-border rounded-xl p-3 text-sm focus:outline-none focus:border-copper"
                />
              </div>
            </div>
          </details>

          <div className="flex gap-3 pt-4 border-t border-linen-border">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-secondary flex-1"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Salvar ingrediente'}
            </button>
          </div>
        </form>
      </Drawer>

      {/* Right Slide-Over Drawer: Price History */}
      <Drawer
        open={historyItem !== null}
        onClose={() => setHistoryItem(null)}
        label="Histórico de preços"
        className="max-w-[440px] p-6 sm:p-8"
        dismissible
      >
        {historyItem && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Histórico de preços</p>
                <h3 className="font-display font-semibold text-2xl text-cocoa mt-1">{historyItem.name}</h3>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setHistoryItem(null)}
                className="p-2 rounded-full text-cocoa-secondary hover:bg-linen-secondary"
              >
                <X size={18} />
              </button>
            </div>

            {loadingHistory ? (
              <p className="text-xs text-cocoa-secondary py-6">Carregando histórico...</p>
            ) : historyRows.length === 0 ? (
              <p className="text-xs text-cocoa-secondary py-6">Nenhum registro encontrado.</p>
            ) : (
              <ol className="relative border-l border-linen-border ml-2 space-y-5 pl-5">
                {historyRows.map((row) => (
                  <li key={row.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 w-[9px] h-[9px] rounded-full bg-copper" />
                    <div className="flex items-baseline justify-between gap-2">
                      <strong className="font-display text-lg font-semibold text-cocoa">
                        {formatCents(row.price_cents)}
                      </strong>
                      <span className="text-xs text-cocoa-subtle">
                        {formatDateBR(row.recorded_at)}
                      </span>
                    </div>
                    <p className="text-xs text-cocoa-secondary">
                      Compra de {row.quantity} {row.unit}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </Drawer>
    </div>
  );
}
