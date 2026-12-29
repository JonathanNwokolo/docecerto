import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { api, type ProductDTO } from '../services/api';
import { formatCents } from '../utils/format';
import { friendlyPrice } from '../utils/quickCalc';
import { needsNewPrice } from '../utils/doces';

interface RepriceNoticeProps {
  products: ProductDTO[];
  /** Called after a price is changed or kept, to reload the products */
  onChanged: () => Promise<void> | void;
}

/** Lists sweets that became more expensive to make, each solved with one tap. */
export function RepriceNotice({ products, onChanged }: RepriceNoticeProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const affected = products.filter(needsNewPrice);
  if (affected.length === 0) return null;

  async function run(id: string, action: () => Promise<unknown>) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="editorial-card p-5 space-y-3 border-copper/50" aria-live="polite">
      <div className="flex items-start gap-2.5">
        <TrendingUp size={18} className="text-copper shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-semibold text-cocoa">
            {affected.length === 1
              ? '1 doce ficou mais caro de fazer'
              : `${affected.length} doces ficaram mais caros de fazer`}
          </h2>
          <p className="text-xs text-cocoa-secondary mt-0.5">
            Escolha se quer subir o preço ou manter como está.
          </p>
        </div>
      </div>
      <ul className="divide-y divide-linen-border">
        {affected.map((p) => {
          const current = p.pricing_summary.effective_sale_price_cents;
          const next = friendlyPrice(p.pricing_summary.suggested_price_cents);
          const busy = busyId === p.id;
          return (
            <li key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-cocoa">{p.name}</p>
                <p className="text-xs text-cocoa-secondary">
                  Custo foi de {formatCents(p.last_priced_cost_cents ?? 0)} para{' '}
                  {formatCents(p.cost_summary.total_cost_cents)}. Vendendo a {formatCents(current)},{' '}
                  {p.pricing_summary.estimated_profit_cents >= 0 ? 'você ganha ' : 'você perde '}
                  {formatCents(Math.abs(p.pricing_summary.estimated_profit_cents))}.
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={busyId !== null}
                  onClick={() => run(p.id, () => api.confirmProductPrice(p.id))}
                >
                  Manter {formatCents(current)}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busyId !== null}
                  onClick={() => run(p.id, () => api.updateProduct(p.id, { sale_price_cents: next }))}
                >
                  {busy ? 'Salvando...' : `Usar ${formatCents(next)}`}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {error && <p className="text-xs text-alert">{error}</p>}
    </section>
  );
}
