import { useEffect, useMemo, useState } from 'react';
import { useConfirm } from '../components/ConfirmDialog';
import { Plus, Trash2, Check } from 'lucide-react';
import { calculateFixedCostPerHour } from '@doce-certo/core';
import { api, type SalesFeeDTO } from '../services/api';
import { centsToInputValue, formatCents, numberToInput, parseDecimalBR, parseReaisInput } from '../utils/format';

export function SettingsPage() {
  const confirm = useConfirm();
  const [hourlyRateReais, setHourlyRateReais] = useState('0,00');
  const [monthlyFixedReais, setMonthlyFixedReais] = useState('0,00');
  const [productiveHours, setProductiveHours] = useState('160');
  const [defaultMarkup, setDefaultMarkup] = useState('50');
  const [defaultMargin, setDefaultMargin] = useState('30');

  const [fees, setFees] = useState<SalesFeeDTO[]>([]);
  const [newFeeName, setNewFeeName] = useState('');
  const [newFeePercent, setNewFeePercent] = useState('');

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      setLoading(true);
      setError(null);
      const [settingsData, feesData] = await Promise.all([
        api.getPricingSettings(),
        api.listSalesFees(),
      ]);
      setHourlyRateReais(centsToInputValue(settingsData.hourly_rate_cents));
      setMonthlyFixedReais(centsToInputValue(settingsData.monthly_fixed_costs_cents));
      setProductiveHours(numberToInput(settingsData.productive_hours_monthly));
      setDefaultMarkup(String(Math.round(settingsData.default_markup * 100)));
      setDefaultMargin(String(Math.round(settingsData.default_margin * 100)));
      setFees(feesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar configurações');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const derivedCosts = useMemo(() => {
    const hourly = parseReaisInput(hourlyRateReais);
    const fixedMonthly = parseReaisInput(monthlyFixedReais);
    const hours = parseDecimalBR(productiveHours) || 0;
    const fixedPerHour = hours > 0 ? calculateFixedCostPerHour(fixedMonthly, hours) : 0;
    return {
      hourly,
      fixedPerHour,
      totalPerHour: hourly + fixedPerHour,
    };
  }, [hourlyRateReais, monthlyFixedReais, productiveHours]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const hours = parseDecimalBR(productiveHours);
    const markup = (parseDecimalBR(defaultMarkup) || 0) / 100;
    const margin = (parseDecimalBR(defaultMargin) || 0) / 100;

    if (!hours || hours <= 0) {
      setError('As horas trabalhadas por mês devem ser maiores que zero.');
      return;
    }
    if (margin < 0 || margin >= 1) {
      setError('A margem padrão deve ficar entre 0% e 99%.');
      return;
    }

    try {
      setSavingSettings(true);
      await api.updatePricingSettings({
        hourly_rate_cents: parseReaisInput(hourlyRateReais),
        monthly_fixed_costs_cents: parseReaisInput(monthlyFixedReais),
        productive_hours_monthly: hours,
        default_markup: Math.max(0, markup),
        default_margin: margin,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar configurações');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddFee(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const pct = parseDecimalBR(newFeePercent);
    if (!newFeeName.trim() || Number.isNaN(pct) || pct < 0 || pct >= 100) {
      setError('Informe um nome e uma taxa válida entre 0% e 99%.');
      return;
    }

    try {
      await api.createSalesFee({
        name: newFeeName.trim(),
        percentage: pct / 100,
        active: true,
      });
      setNewFeeName('');
      setNewFeePercent('');
      const updated = await api.listSalesFees();
      setFees(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar taxa');
    }
  }

  async function handleToggleFee(fee: SalesFeeDTO) {
    try {
      await api.updateSalesFee(fee.id, { active: !fee.active });
      const updated = await api.listSalesFees();
      setFees(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar taxa');
    }
  }

  async function handleDeleteFee(fee: SalesFeeDTO) {
    const ok = await confirm({
      title: `Remover a taxa ${fee.name}?`,
      text: 'Ela deixa de entrar no cálculo dos seus preços.',
      action: 'Remover taxa',
    });
    if (!ok) return;
    try {
      await api.deleteSalesFee(fee.id);
      const updated = await api.listSalesFees();
      setFees(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover taxa');
    }
  }

  if (loading) {
    return (
      <div className="editorial-card p-10 text-center text-cocoa-secondary text-sm">
        Carregando custos e taxas...
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-2xl font-semibold text-cocoa">Custos e taxas</h1>
        <p className="text-sm text-cocoa-secondary mt-0.5">
          Quanto vale sua hora, as contas do mês e as taxas de maquininha ou app.
        </p>
      </header>

      {error && (
        <div className="bg-alert-soft border border-alert-border text-alert rounded-xl p-3.5 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-8 items-start">
        {/* Left: Labor & Fixed Costs */}
        <form onSubmit={handleSaveSettings} className="editorial-card p-6 sm:p-7 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-cocoa">
              Seu trabalho e as contas do mês
            </h2>
            <p className="text-xs text-cocoa-secondary mt-0.5">
              Entram no custo de cada doce conforme o tempo que ele leva.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-valor-da-sua-hora" className="field-label">
                Valor da sua hora (R$)
              </label>
              <input id="settings-valor-da-sua-hora"
                type="text"
                inputMode="decimal"
                value={hourlyRateReais}
                onChange={(e) => setHourlyRateReais(e.target.value)}
                className="input-editorial"
              />
            </div>

            <div>
              <label htmlFor="settings-contas-do-mes-como" className="field-label">
                Contas do mês, como aluguel e internet (R$)
              </label>
              <input id="settings-contas-do-mes-como"
                type="text"
                inputMode="decimal"
                value={monthlyFixedReais}
                onChange={(e) => setMonthlyFixedReais(e.target.value)}
                className="input-editorial"
              />
            </div>

            <div>
              <label htmlFor="settings-horas-que-voce-trabalha" className="field-label">
                Horas que você trabalha por mês
              </label>
              <input id="settings-horas-que-voce-trabalha"
                type="text"
                inputMode="decimal"
                value={productiveHours}
                onChange={(e) => setProductiveHours(e.target.value)}
                className="input-editorial"
              />
            </div>
          </div>

          <details className="rounded-xl border border-linen-border bg-white">
            <summary className="px-4 py-3 text-xs font-medium text-cocoa cursor-pointer">
              Mais detalhes: lucro padrão da montagem manual
            </summary>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-4 pb-4">
              <div>
                <label htmlFor="settings-lucro-em-cima-do" className="field-label">
                  Lucro em cima do custo (%)
                </label>
                <input id="settings-lucro-em-cima-do"
                  type="text"
                  inputMode="decimal"
                  value={defaultMarkup}
                  onChange={(e) => setDefaultMarkup(e.target.value)}
                  className="input-editorial"
                />
              </div>

              <div>
                <label htmlFor="settings-margem-no-preco-de" className="field-label">
                  Margem no preço de venda (%)
                </label>
                <input id="settings-margem-no-preco-de"
                  type="text"
                  inputMode="decimal"
                  value={defaultMargin}
                  onChange={(e) => setDefaultMargin(e.target.value)}
                  className="input-editorial"
                />
              </div>
            </div>
          </details>

          {/* Derived Cost Summary */}
          <div className="bg-linen-secondary border border-linen-border rounded-xl p-5 space-y-2.5 text-xs">
            <div className="flex justify-between text-cocoa-secondary">
              <span>Contas do mês, por hora</span>
              <strong className="text-cocoa font-medium">
                {formatCents(derivedCosts.fixedPerHour)}
              </strong>
            </div>
            <div className="flex justify-between text-cocoa-secondary">
              <span>Seu trabalho, por hora</span>
              <strong className="text-cocoa font-medium">{formatCents(derivedCosts.hourly)}</strong>
            </div>
            <div className="flex justify-between items-baseline pt-3 border-t border-linen-border">
              <span className="eyebrow text-cocoa">Custo total por hora trabalhada</span>
              <strong className="font-display text-2xl font-semibold text-copper">
                {formatCents(derivedCosts.totalPerHour)}
              </strong>
            </div>
          </div>

          <button type="submit" disabled={savingSettings} className="btn-primary w-full sm:w-auto">
            {savedNotice ? (
              <>
                <Check size={15} />
                <span>Custos salvos com sucesso!</span>
              </>
            ) : savingSettings ? (
              <span>Salvando...</span>
            ) : (
              <span>Salvar custos e taxas</span>
            )}
          </button>
        </form>

        {/* Right: Sales Fees + Editorial Tip */}
        <div className="space-y-6">
          <section className="editorial-card p-6 sm:p-7 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-cocoa">Taxas de venda</h2>
              <p className="text-xs text-cocoa-secondary mt-0.5">
                Ative as taxas aplicadas automaticamente na sugestão de preço dos seus produtos.
              </p>
            </div>

            {fees.length === 0 ? (
              <p className="text-xs text-cocoa-subtle py-3">
                Nenhuma taxa cadastrada ainda (ex: Maquininha, iFood, Link de pagamento).
              </p>
            ) : (
              <ul className="divide-y divide-linen-border border-y border-linen-border">
                {fees.map((fee) => (
                  <li key={fee.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-cocoa">{fee.name}</p>
                      <p className="text-xs text-cocoa-subtle">
                        {(fee.percentage * 100).toFixed(2).replace('.', ',')}% sobre o valor de
                        venda
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={fee.active}
                        aria-label={`Usar a taxa ${fee.name}`}
                        onClick={() => handleToggleFee(fee)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          fee.active ? 'bg-sage' : 'bg-linen-border'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-linen-surface transition-transform ${
                            fee.active ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFee(fee)}
                        className="p-1.5 rounded-full text-cocoa-subtle hover:bg-alert-soft hover:text-alert"
                        aria-label={`Remover ${fee.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleAddFee} className="grid grid-cols-12 gap-2.5 pt-1">
              <input
                type="text"
                value={newFeeName}
                onChange={(e) => setNewFeeName(e.target.value)}
                aria-label="Nome da nova taxa"
                placeholder="Nova taxa (ex: Maquininha)"
                className="input-editorial col-span-7 h-10 text-xs"
              />
              <input
                type="text"
                inputMode="decimal"
                value={newFeePercent}
                onChange={(e) => setNewFeePercent(e.target.value)}
                aria-label="Porcentagem da nova taxa"
                placeholder="%"
                className="input-editorial col-span-3 h-10 text-xs"
              />
              <button
                type="submit"
                aria-label="Adicionar taxa"
                className="btn-primary col-span-2 h-10 px-0"
              >
                <Plus size={16} />
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
