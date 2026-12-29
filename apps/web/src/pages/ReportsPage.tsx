import { useEffect, useRef, useState } from 'react';
import { useConfirm } from '../components/ConfirmDialog';
import {
  Download,
  Upload,
  Check,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { api, type BackupPayloadDTO, type ReportsSummaryDTO } from '../services/api';
import { formatCents, formatDateBR } from '../utils/format';

export function ReportsPage() {
  const confirm = useConfirm();
  const [summary, setSummary] = useState<ReportsSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function loadSummary() {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getReportsSummary();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar relatórios');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSummary();
  }, []);

  async function handleExportBackup() {
    try {
      setExporting(true);
      setError(null);
      setBackupNotice(null);
      const payload = await api.exportBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `doce-certo-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setBackupNotice('Cópia de segurança baixada.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao exportar backup');
    } finally {
      setExporting(false);
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ok = await confirm({
      title: 'Trocar seus dados pelos desta cópia?',
      text: 'Tudo o que está no app agora será substituído. Não dá para desfazer.',
      action: 'Restaurar cópia',
    });
    if (!ok) return;

    try {
      setRestoring(true);
      setError(null);
      setBackupNotice(null);
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayloadDTO;
      const result = await api.restoreBackup(parsed);
      setBackupNotice(
        `Backup restaurado: ${result.counts.ingredients} ingredientes, ${result.counts.recipes} receitas e ${result.counts.products} produtos.`
      );
      await loadSummary();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível restaurar o arquivo selecionado.'
      );
    } finally {
      setRestoring(false);
    }
  }

  const pad2 = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cocoa">Relatórios e backup</h1>
          <p className="text-sm text-cocoa-secondary mt-0.5">
            Quanto cada doce rende, preços dos ingredientes e cópia de segurança.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportBackup}
          disabled={exporting}
          className="btn-secondary self-start sm:self-auto"
        >
          <Download size={14} />
          <span>{exporting ? 'Exportando...' : 'Baixar cópia'}</span>
        </button>
      </header>

      {error && (
        <div className="bg-alert-soft border border-alert-border text-alert rounded-xl p-3.5 text-xs">
          {error}
        </div>
      )}

      {backupNotice && (
        <div className="bg-sage-soft border border-sage/25 text-sage rounded-xl p-3.5 text-xs flex items-center gap-2">
          <Check size={15} className="shrink-0" />
          <span>{backupNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="editorial-card p-10 text-center text-cocoa-secondary text-sm">
          Carregando relatórios...
        </div>
      ) : (
        summary && (
          <>
            {/* 3-Column Metrics Band */}
            <section className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-linen-border border-y border-linen-border py-2">
              <div className="py-4 sm:py-5 sm:pr-6 space-y-2">
                <p className="text-xs text-cocoa-secondary">Quanto sobra de cada venda, em média</p>
                <strong className="font-display text-[34px] font-semibold leading-none text-sage block">
                  {summary.pricing_overview.average_margin_percent.toFixed(1).replace('.', ',')}%
                </strong>
                <p className="text-xs text-cocoa-subtle">
                  Baseado em {summary.counts.products} {summary.counts.products === 1 ? 'doce' : 'doces'}
                </p>
              </div>

              <div className="py-4 sm:py-5 sm:px-6 space-y-2">
                <p className="text-xs text-cocoa-secondary">Lucro médio estimado</p>
                <strong className="font-display text-[34px] font-semibold leading-none text-sage block">
                  {formatCents(summary.pricing_overview.average_profit_cents)}
                </strong>
                <p className="text-xs text-cocoa-subtle">Por item vendido</p>
              </div>

              <div className="py-4 sm:py-5 sm:pl-6 space-y-2">
                <p className="text-xs text-cocoa-secondary">Doces dando prejuízo</p>
                <strong
                  className={`font-display text-[34px] font-semibold leading-none block ${
                    summary.pricing_overview.products_below_break_even > 0
                      ? 'text-alert'
                      : 'text-cocoa'
                  }`}
                >
                  {summary.pricing_overview.products_below_break_even}
                </strong>
                <p className="text-xs text-cocoa-subtle flex items-center gap-1">
                  {summary.pricing_overview.products_below_break_even > 0 ? (
                    <>
                      <AlertTriangle size={12} className="text-alert" /> O preço não cobre o
                      custo
                    </>
                  ) : (
                    <>
                      <Check size={12} className="text-sage" /> Todos os preços cobrem o custo
                    </>
                  )}
                </p>
              </div>
            </section>

            {/* Ranked Profitability Table */}
            <section className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-cocoa">Doces que mais dão lucro</h2>
                <p className="text-xs text-cocoa-subtle mt-0.5">
                  Do maior para o menor lucro por venda.
                </p>
              </div>

              {summary.products_ranking.length === 0 ? (
                <EmptyState art="bolo" title="Ainda não há doces para comparar" text="Salve um doce para ver quanto ele rende." />
              ) : (
                <div className="editorial-card px-5 overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[560px]">
                    <thead>
                      <tr className="border-b border-linen-border text-xs font-semibold text-cocoa-subtle">
                        <th className="py-3 pr-3 font-semibold w-10">#</th>
                        <th className="py-3 px-3 font-semibold">Produto</th>
                        <th className="py-3 px-3 font-semibold text-right">Custo</th>
                        <th className="py-3 px-3 font-semibold text-right">Venda</th>
                        <th className="py-3 px-3 font-semibold text-right">Lucro</th>
                        <th className="py-3 pl-3 font-semibold text-right">Sobra do preço</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-linen-border text-sm">
                      {summary.products_ranking.map((item, idx) => {
                        const barPct = Math.max(0, Math.min(100, item.profit_margin_percent));
                        return (
                          <tr key={item.id} className="hover:bg-linen-surface/70 transition-colors">
                            <td className="py-3.5 pr-3 font-display font-semibold text-sm text-cocoa-subtle">
                              {pad2(idx + 1)}
                            </td>
                            <td className="py-3.5 px-3">
                              <p className="font-medium text-cocoa">{item.name}</p>
                              <p className="text-xs text-cocoa-subtle">
                                {item.category || 'Produto'}
                              </p>
                            </td>
                            <td className="py-3.5 px-3 text-right text-cocoa-secondary">
                              {formatCents(item.total_cost_cents)}
                            </td>
                            <td className="py-3.5 px-3 text-right text-cocoa">
                              {formatCents(item.effective_sale_price_cents)}
                            </td>
                            <td
                              className={`py-3.5 px-3 text-right font-semibold ${
                                item.is_below_break_even ? 'text-alert' : 'text-sage'
                              }`}
                            >
                              {formatCents(item.estimated_profit_cents)}
                            </td>
                            <td className="py-3.5 pl-3">
                              <div className="flex items-center justify-end gap-2.5">
                                <div className="w-20 h-[5px] rounded-full bg-linen-secondary overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      item.is_below_break_even ? 'bg-alert' : 'bg-sage'
                                    }`}
                                    style={{ width: `${barPct}%` }}
                                  />
                                </div>
                                <span className="text-xs text-cocoa-secondary w-12 text-right">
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
              )}
            </section>

            {/* Lower 2-Column Section: Timeline + Backup */}
            <section className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-8 items-start pt-2">
              {/* Vertical Cost Timeline */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-cocoa">
                    Últimos preços dos ingredientes
                  </h2>
                  <p className="text-xs text-cocoa-subtle mt-0.5">
                    Últimos preços registrados nos seus ingredientes.
                  </p>
                </div>

                {summary.recent_price_changes.length === 0 ? (
                  <div className="editorial-card p-6 text-xs text-cocoa-secondary">
                    Nenhuma movimentação de preço registrada ainda.
                  </div>
                ) : (
                  <ol className="relative border-l border-linen-border ml-2 space-y-5 pl-6 pt-1">
                    {summary.recent_price_changes.map((entry) => (
                      <li key={entry.id} className="relative">
                        <span className="absolute -left-[29px] top-1.5 w-[9px] h-[9px] rounded-full bg-copper" />
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="text-sm font-medium text-cocoa">{entry.ingredient_name}</p>
                          <span className="text-xs text-cocoa-subtle shrink-0">
                            {formatDateBR(entry.recorded_at)}
                          </span>
                        </div>
                        <p className="text-xs text-cocoa-secondary mt-0.5">
                          <strong className="text-copper font-semibold">
                            {formatCents(entry.price_cents)}
                          </strong>{' '}
                          · {entry.quantity} {entry.unit}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Backup Section */}
              <div className="editorial-card p-6 space-y-4">
                <div className="flex items-center gap-2 text-cocoa">
                  <ShieldCheck size={17} className="text-sage" />
                  <h2 className="text-base font-semibold text-cocoa">Cópia de segurança</h2>
                </div>
                <p className="text-xs text-cocoa-secondary leading-relaxed">
                  Exporte uma cópia completa dos seus ingredientes, receitas, produtos, taxas e
                  históricos ou restaure a partir de um arquivo salvo.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    disabled={exporting}
                    className="btn-primary"
                  >
                    <Download size={14} />
                    <span>{exporting ? 'Exportando...' : 'Baixar cópia'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={restoring}
                    className="btn-secondary"
                  >
                    <Upload size={14} />
                    <span>{restoring ? 'Restaurando...' : 'Restaurar cópia'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileSelected}
                    className="hidden"
                  />
                </div>
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
