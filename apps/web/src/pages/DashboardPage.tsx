import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  ArrowRight,
  AlertTriangle,
  Calculator,
} from 'lucide-react';
import { api, type ReportsSummaryDTO } from '../services/api';
import { formatCents, formatDateBR } from '../utils/format';

interface DashboardPageProps {
  userName?: string | null;
}

export function DashboardPage({ userName }: DashboardPageProps) {
  const [summary, setSummary] = useState<ReportsSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getReportsSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const firstName = userName?.trim().split(' ')[0];
  const counts = summary?.counts ?? {
    ingredients: 0,
    recipes: 0,
    products: 0,
    active_fees: 0,
  };
  const overview = summary?.pricing_overview ?? {
    average_margin_percent: 0,
    average_profit_cents: 0,
    products_below_break_even: 0,
    most_profitable_product: null,
    lowest_margin_product: null,
  };
  const ranking = summary?.products_ranking ?? [];
  const recentPrices = summary?.recent_price_changes ?? [];
  const isCatalogEmpty = !loading && counts.products === 0;

  return (
    <div className="space-y-6">
      {/* Header + Direct Actions */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cocoa">
            {firstName ? `Olá, ${firstName}` : 'Resumo'}
          </h1>
          <p className="text-sm text-cocoa-secondary mt-0.5">
            Quanto você ganha com cada doce.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/?novo=1" className="btn-primary">
            <Plus size={14} />
            <span>Calcular novo doce</span>
          </Link>
        </div>
      </header>

      {/* Alert Banner when any product is below break-even */}
      {overview.products_below_break_even > 0 && (
        <div className="bg-alert-soft border border-alert-border rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-sm text-cocoa">
            <AlertTriangle size={16} className="text-alert shrink-0" />
            <span>
              <strong className="text-alert font-semibold">
                {overview.products_below_break_even}{' '}
                {overview.products_below_break_even === 1 ? 'doce está' : 'doces estão'}
              </strong>{' '}
              dando prejuízo no preço atual.
            </span>
          </div>
          <Link
            to="/produtos"
            className="text-xs font-medium text-alert hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Revisar preços</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      )}

      {/* Summary line: only what changes decisions (margin and profit) */}
      {!isCatalogEmpty && (
        <p className="text-sm text-cocoa-secondary">
          De cada venda, sobra em média{' '}
          <strong className="text-cocoa font-semibold">
            {loading ? '—' : `${overview.average_margin_percent.toFixed(1).replace('.', ',')}%`}
          </strong>{' '}
          do preço, ou{' '}
          <strong className="text-cocoa font-semibold">
            {loading ? '—' : formatCents(overview.average_profit_cents)}
          </strong>{' '}
          de lucro por doce vendido.
        </p>
      )}

      {/* Nothing saved yet: a single way forward */}
      {isCatalogEmpty ? (
        <section className="editorial-card p-8 text-center space-y-3">
          <Calculator size={28} className="mx-auto text-copper" strokeWidth={1.6} />
          <h2 className="text-base font-semibold text-cocoa">Você ainda não salvou nenhum doce</h2>
          <p className="text-sm text-cocoa-secondary max-w-sm mx-auto">
            Calcule o primeiro preço. Ingredientes e receita são guardados junto.
          </p>
          <Link to="/" className="btn-primary">
            Calcular meu primeiro preço
          </Link>
        </section>
      ) : (
        /* Working 2-column view when products exist */
        <section className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
          {/* Products Table */}
          <div className="editorial-card overflow-hidden">
            <div className="px-5 py-4 border-b border-linen-border flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-cocoa">Meus doces</h2>
              <Link
                to="/produtos"
                className="text-xs font-medium text-copper hover:underline whitespace-nowrap shrink-0"
              >
                Ver todos
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-linen-border text-[11px] font-medium text-cocoa-subtle bg-linen/60">
                    <th className="py-2.5 px-5 font-medium">Doce</th>
                    <th className="py-2.5 px-3 font-medium text-right">Venda</th>
                    <th className="py-2.5 px-3 font-medium text-right">Lucro</th>
                    <th className="py-2.5 px-5 font-medium text-right">Sobra do preço</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linen-border text-sm">
                  {ranking.slice(0, 5).map((item) => {
                    const barPct = Math.max(0, Math.min(100, item.profit_margin_percent));
                    return (
                      <tr key={item.id} className="hover:bg-linen/50 transition-colors">
                        <td className="py-3 px-5">
                          <Link to="/produtos" className="font-medium text-cocoa hover:text-copper">
                            {item.name}
                          </Link>
                        </td>
                        <td className="py-3 px-3 text-right text-cocoa-secondary">
                          {formatCents(item.effective_sale_price_cents)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-medium ${
                            item.is_below_break_even ? 'text-alert' : 'text-cocoa'
                          }`}
                        >
                          {formatCents(item.estimated_profit_cents)}
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex items-center justify-end gap-2">
                            <div className="hidden sm:block w-14 h-1.5 rounded-full bg-linen-secondary overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  item.is_below_break_even ? 'bg-alert' : 'bg-sage'
                                }`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            <span className="text-xs text-cocoa-secondary w-11 text-right">
                              {item.profit_margin_percent.toFixed(1).replace('.', ',')}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Ingredient Price Updates */}
          <div className="editorial-card overflow-hidden">
            <div className="px-5 py-4 border-b border-linen-border flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-cocoa">Últimos preços de ingredientes</h2>
              <Link
                to="/ingredientes"
                className="text-xs font-medium text-copper hover:underline whitespace-nowrap shrink-0"
              >
                Abrir
              </Link>
            </div>
            {recentPrices.length === 0 ? (
              <p className="p-5 text-xs text-cocoa-subtle">Nenhum registro recente.</p>
            ) : (
              <ul className="divide-y divide-linen-border">
                {recentPrices.slice(0, 5).map((entry) => (
                  <li key={entry.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-cocoa truncate">
                        {entry.ingredient_name}
                      </p>
                      <p className="text-xs text-cocoa-subtle">
                        {entry.quantity} {entry.unit} · {formatDateBR(entry.recorded_at)}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-cocoa shrink-0">
                      {formatCents(entry.price_cents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
