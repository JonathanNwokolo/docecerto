import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import {
  api,
  type ProductDTO,
  type SaleDTO,
  type SalesSummaryDTO,
} from '../services/api';
import {
  centsToInputValue,
  formatCents,
  formatDayMonth,
  formatMonthLabel,
  parseReaisInput,
  shiftMonth,
  todayISODate,
} from '../utils/format';

export function SalesPage() {
  const [month, setMonth] = useState(() => todayISODate().slice(0, 7));
  const [sales, setSales] = useState<SaleDTO[]>([]);
  const [summary, setSummary] = useState<SalesSummaryDTO | null>(null);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [soldAt, setSoldAt] = useState(todayISODate());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (m: string) => {
    setLoading(true);
    try {
      const data = await api.listSales(m);
      setSales(data.sales);
      setSummary(data.summary);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar vendas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(month);
  }, [month, load]);

  useEffect(() => {
    api.listProducts().then(setProducts).catch(() => {});
  }, []);

  const selected = useMemo(() => products.find((p) => p.id === productId), [products, productId]);
  const defaultPrice = selected?.pricing_summary.effective_sale_price_cents ?? 0;
  const qty = Math.max(0, Number.parseInt(quantity, 10) || 0);
  const unitPrice = price.trim() ? parseReaisInput(price) : defaultPrice;
  const previewTotal = unitPrice * qty;
  const previewProfit = previewTotal - Math.round(selected?.cost_summary.total_cost_cents ?? 0) * qty;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!productId || qty < 1) return;
    setSaving(true);
    setError(null);
    try {
      await api.createSale({
        product_id: productId,
        quantity: qty,
        unit_price_cents: price.trim() ? parseReaisInput(price) : undefined,
        sold_at: soldAt,
      });
      setQuantity('1');
      setPrice('');
      const saleMonth = soldAt.slice(0, 7);
      if (saleMonth === month) await load(month);
      else setMonth(saleMonth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar venda');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(sale: SaleDTO) {
    if (!window.confirm(`Excluir a venda de ${sale.quantity}× ${sale.product_name}?`)) return;
    try {
      await api.deleteSale(sale.id);
      await load(month);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir venda');
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-cocoa">Vendas</h1>
        <p className="text-sm text-cocoa-secondary mt-0.5">
          Registre o que vendeu e veja quanto realmente lucrou no mês.
        </p>
      </header>

      {/* Quick sale form */}
      <section className="editorial-card p-5">
        <h2 className="text-sm font-semibold text-cocoa mb-3">Registrar venda</h2>
        {products.length === 0 ? (
          <p className="text-sm text-cocoa-secondary">
            Cadastre um produto primeiro para registrar vendas.{' '}
            <Link to="/produtos?novo=1" className="text-copper font-medium hover:underline">
              Criar produto
            </Link>
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-3 items-end">
            <label className="col-span-2 sm:col-span-1 space-y-1">
              <span className="eyebrow">Produto</span>
              <select
                className="input-editorial"
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  setPrice('');
                }}
                required
              >
                <option value="">Selecione...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="eyebrow">Quantidade</span>
              <input
                className="input-editorial"
                type="number"
                inputMode="numeric"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </label>
            <label className="space-y-1">
              <span className="eyebrow">Preço unit. (R$)</span>
              <input
                className="input-editorial"
                inputMode="decimal"
                value={price}
                placeholder={selected ? centsToInputValue(defaultPrice) : '0,00'}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <label className="space-y-1">
              <span className="eyebrow">Data</span>
              <input
                className="input-editorial"
                type="date"
                value={soldAt}
                onChange={(e) => setSoldAt(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn-primary h-10 col-span-2 sm:col-span-1" disabled={saving || !productId}>
              <Plus size={14} />
              <span>{saving ? 'Salvando...' : 'Registrar'}</span>
            </button>
          </form>
        )}
        {selected && qty > 0 && (
          <p className="text-xs text-cocoa-secondary mt-3">
            Total {formatCents(previewTotal)} · lucro estimado{' '}
            <strong className={previewProfit < 0 ? 'text-alert' : 'text-cocoa'}>{formatCents(previewProfit)}</strong>
          </p>
        )}
        {error && <p className="text-xs text-alert mt-3">{error}</p>}
      </section>

      {/* Month navigator + summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <button type="button" className="btn-secondary" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
            <ChevronLeft size={14} />
          </button>
          <h2 className="text-sm font-semibold text-cocoa">{formatMonthLabel(month)}</h2>
          <button type="button" className="btn-secondary" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Próximo mês">
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Stat label="Faturamento" value={summary ? formatCents(summary.revenue_cents) : '—'} />
          <Stat label="Custo" value={summary ? formatCents(summary.cost_cents) : '—'} />
          <Stat
            label="Lucro"
            value={summary ? formatCents(summary.profit_cents) : '—'}
            hint={summary && summary.revenue_cents > 0 ? `${summary.margin_percent.toFixed(1).replace('.', ',')}% de margem` : undefined}
            negative={(summary?.profit_cents ?? 0) < 0}
          />
        </div>
      </section>

      {/* Sales list */}
      <section className="editorial-card divide-y divide-linen-border">
        {loading ? (
          <p className="px-5 py-6 text-sm text-cocoa-secondary">Carregando...</p>
        ) : sales.length === 0 ? (
          <p className="px-5 py-6 text-sm text-cocoa-secondary">Nenhuma venda registrada neste mês.</p>
        ) : (
          sales.map((s) => (
            <div key={s.id} className="px-5 py-3 flex items-center gap-3">
              <span className="text-xs text-cocoa-subtle w-11 shrink-0 tabular-nums">{formatDayMonth(s.sold_at)}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-cocoa truncate">
                  {s.quantity}× {s.product_name}
                </p>
                <p className="text-xs text-cocoa-secondary">
                  {formatCents(s.unit_price_cents)} cada · lucro{' '}
                  <span className={s.profit_cents < 0 ? 'text-alert' : ''}>{formatCents(s.profit_cents)}</span>
                </p>
              </div>
              <span className="text-sm font-medium text-cocoa tabular-nums">{formatCents(s.total_cents)}</span>
              <button
                type="button"
                onClick={() => handleDelete(s)}
                className="p-2 text-cocoa-subtle hover:text-alert"
                aria-label={`Excluir venda de ${s.product_name}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, hint, negative }: { label: string; value: string; hint?: string; negative?: boolean }) {
  return (
    <div className="editorial-card px-4 py-3">
      <p className="eyebrow">{label}</p>
      <p className={`text-base sm:text-lg font-semibold tabular-nums mt-0.5 ${negative ? 'text-alert' : 'text-cocoa'}`}>{value}</p>
      {hint && <p className="text-[11px] text-cocoa-secondary mt-0.5">{hint}</p>}
    </div>
  );
}
