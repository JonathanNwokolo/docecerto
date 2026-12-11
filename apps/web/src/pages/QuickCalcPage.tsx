import { useEffect, useMemo, useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { formatCents, parseReaisInput } from '../utils/format';
import {
  compatibleUnits,
  computeQuick,
  itemCost,
  priceForUnit,
  type QuickItem,
  type QuickUnit,
} from '../utils/quickCalc';

const STORAGE_KEY = 'doce-certo:calculo-rapido';
const UNITS: QuickUnit[] = ['g', 'kg', 'ml', 'L', 'un'];
const PERCENT_OPTIONS = [50, 80, 100, 150, 200];

interface RowState {
  id: string;
  name: string;
  paid: string;
  packageQty: string;
  packageUnit: QuickUnit;
  usedQty: string;
  usedUnit: QuickUnit;
}

interface FormState {
  rows: RowState[];
  extra: string;
  packaging: string;
  yieldUnits: string;
  percent: string;
  fee: string;
}

const newRow = (): RowState => ({
  id: crypto.randomUUID(),
  name: '',
  paid: '',
  packageQty: '',
  packageUnit: 'g',
  usedQty: '',
  usedUnit: 'g',
});

const emptyForm = (): FormState => ({
  rows: [newRow(), newRow()],
  extra: '',
  packaging: '',
  yieldUnits: '',
  percent: '100',
  fee: '',
});

const num = (raw: string) => {
  const n = Number.parseFloat(raw.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

function loadForm(): FormState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return { ...emptyForm(), ...(JSON.parse(saved) as FormState) };
  } catch {
    /* ignore */
  }
  return emptyForm();
}

export function QuickCalcPage() {
  const [form, setForm] = useState<FormState>(loadForm);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
  }, [form]);

  // Prefill the sales fee from the user's active fees (only if empty)
  useEffect(() => {
    api
      .listSalesFees()
      .then((fees) => {
        const total = fees.filter((f) => f.active).reduce((a, f) => a + f.percentage, 0);
        if (total > 0) {
          setForm((f) => (f.fee ? f : { ...f, fee: String(Number((total * 100).toFixed(2))).replace('.', ',') }));
        }
      })
      .catch(() => {});
  }, []);

  const items: QuickItem[] = useMemo(
    () =>
      form.rows.map((r) => ({
        id: r.id,
        name: r.name,
        paidCents: parseReaisInput(r.paid),
        packageQty: num(r.packageQty),
        packageUnit: r.packageUnit,
        usedQty: num(r.usedQty),
        usedUnit: r.usedUnit,
      })),
    [form.rows]
  );

  const feePct = Math.min(0.9, num(form.fee) / 100);
  const result = useMemo(
    () =>
      computeQuick({
        items,
        extraCents: parseReaisInput(form.extra),
        packagingPerUnitCents: parseReaisInput(form.packaging),
        yieldUnits: num(form.yieldUnits),
        profitPct: num(form.percent) / 100,
        feePct,
      }),
    [items, form.extra, form.packaging, form.yieldUnits, form.percent, feePct]
  );

  const hasCost = result.unitCostCents > 0;

  function updateRow(id: string, patch: Partial<RowState>) {
    setForm((f) => ({
      ...f,
      rows: f.rows.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        // Keep the "used" unit compatible with the package unit
        if (patch.packageUnit && !compatibleUnits(patch.packageUnit).includes(next.usedUnit)) {
          next.usedUnit = patch.packageUnit === 'kg' ? 'g' : patch.packageUnit === 'L' ? 'ml' : patch.packageUnit;
        }
        return next;
      }),
    }));
  }

  function reset() {
    if (window.confirm('Limpar o cálculo e começar outro?')) setForm(emptyForm());
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cocoa">Cálculo rápido</h1>
          <p className="text-sm text-cocoa-secondary mt-0.5">
            Coloque o que você usou e quanto pagou. O preço aparece na hora, sem cadastrar nada.
          </p>
        </div>
        <button type="button" onClick={reset} className="btn-secondary shrink-0">
          <RotateCcw size={14} />
          <span>Novo</span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6">
          {/* Step 1: ingredients */}
          <section className="editorial-card p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-cocoa">1. O que você usou</h2>
              <p className="text-xs text-cocoa-secondary mt-0.5">
                Ex.: leite condensado, paguei R$ 7,50 na lata de 395 g e usei 395 g.
              </p>
            </div>

            <div className="space-y-3">
              {form.rows.map((row, idx) => {
                const cost = itemCost(items[idx]);
                return (
                  <div key={row.id} className="rounded-md border border-linen-border bg-white p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        className="input-editorial"
                        placeholder={`Ingrediente ${idx + 1}`}
                        value={row.name}
                        onChange={(e) => updateRow(row.id, { name: e.target.value })}
                        aria-label="Nome do ingrediente"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, rows: f.rows.filter((r) => r.id !== row.id) }))}
                        className="p-2 text-cocoa-subtle hover:text-alert shrink-0"
                        aria-label="Remover ingrediente"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      <label className="space-y-1">
                        <span className="eyebrow">Paguei (R$)</span>
                        <input
                          className="input-editorial"
                          inputMode="decimal"
                          placeholder="7,50"
                          value={row.paid}
                          onChange={(e) => updateRow(row.id, { paid: e.target.value })}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="eyebrow">Na embalagem de</span>
                        <div className="flex gap-1">
                          <input
                            className="input-editorial"
                            inputMode="decimal"
                            placeholder="395"
                            value={row.packageQty}
                            onChange={(e) => updateRow(row.id, { packageQty: e.target.value })}
                          />
                          <select
                            className="input-editorial w-[72px] shrink-0 px-2"
                            value={row.packageUnit}
                            onChange={(e) => updateRow(row.id, { packageUnit: e.target.value as QuickUnit })}
                            aria-label="Unidade da embalagem"
                          >
                            {UNITS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                      </label>
                      <label className="space-y-1 col-span-2 md:col-span-1">
                        <span className="eyebrow">Usei</span>
                        <div className="flex gap-1">
                          <input
                            className="input-editorial"
                            inputMode="decimal"
                            placeholder="395"
                            value={row.usedQty}
                            onChange={(e) => updateRow(row.id, { usedQty: e.target.value })}
                          />
                          <select
                            className="input-editorial w-[72px] shrink-0 px-2"
                            value={row.usedUnit}
                            onChange={(e) => updateRow(row.id, { usedUnit: e.target.value as QuickUnit })}
                            aria-label="Unidade usada"
                          >
                            {compatibleUnits(row.packageUnit).map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                      </label>
                    </div>
                    <p className="text-[11px] text-cocoa-secondary text-right">
                      Custo na receita: <strong className="text-cocoa">{formatCents(Math.round(cost))}</strong>
                    </p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, rows: [...f.rows, newRow()] }))}
              className="btn-secondary w-full"
            >
              <Plus size={14} />
              <span>Adicionar ingrediente</span>
            </button>
          </section>

          {/* Step 2: yield and extras */}
          <section className="editorial-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-cocoa">2. Quanto rende e outros custos</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="eyebrow">Rende quantas unidades?</span>
                <input
                  className="input-editorial"
                  inputMode="numeric"
                  placeholder="Ex.: 30 brigadeiros"
                  value={form.yieldUnits}
                  onChange={(e) => setForm((f) => ({ ...f, yieldUnits: e.target.value }))}
                />
              </label>
              <label className="space-y-1">
                <span className="eyebrow">Embalagem por unidade (R$)</span>
                <input
                  className="input-editorial"
                  inputMode="decimal"
                  placeholder="0,15 (forminha)"
                  value={form.packaging}
                  onChange={(e) => setForm((f) => ({ ...f, packaging: e.target.value }))}
                />
              </label>
              <label className="space-y-1">
                <span className="eyebrow">Gás, luz, seu tempo (R$ total)</span>
                <input
                  className="input-editorial"
                  inputMode="decimal"
                  placeholder="Ex.: 15,00"
                  value={form.extra}
                  onChange={(e) => setForm((f) => ({ ...f, extra: e.target.value }))}
                />
              </label>
            </div>
          </section>
        </div>

        {/* Step 3: result */}
        <aside className="editorial-card p-5 space-y-5 lg:sticky lg:top-20">
          <h2 className="text-sm font-semibold text-cocoa">3. Seu preço</h2>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-cocoa-secondary">Lucro sobre o custo</span>
              <strong className="text-copper font-semibold">{form.percent || 0}%</strong>
            </div>
            <input
              type="range"
              min="0"
              max="300"
              step="5"
              value={num(form.percent)}
              onChange={(e) => setForm((f) => ({ ...f, percent: e.target.value }))}
              className="copper-slider w-full"
              aria-label="Porcentagem de lucro"
            />
            <div className="flex flex-wrap gap-1.5">
              {PERCENT_OPTIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, percent: String(p) }))}
                  className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                    num(form.percent) === p
                      ? 'bg-copper text-white border-copper'
                      : 'bg-white text-cocoa-secondary border-linen-border hover:border-cocoa-subtle'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="eyebrow">Taxa da maquininha/app (%)</span>
            <input
              className="input-editorial"
              inputMode="decimal"
              placeholder="0"
              value={form.fee}
              onChange={(e) => setForm((f) => ({ ...f, fee: e.target.value }))}
            />
          </label>

          {!hasCost ? (
            <p className="text-sm text-cocoa-secondary bg-linen border border-linen-border rounded-lg p-4">
              Preencha pelo menos um ingrediente e quanto rende para ver o preço.
            </p>
          ) : (
            <>
              <div className="bg-linen border border-linen-border rounded-lg p-4 space-y-3">
                <div className="text-center">
                  <p className="text-[11px] text-cocoa-subtle">Venda cada unidade por</p>
                  <p className="text-3xl font-semibold text-cocoa">{formatCents(result.priceCents)}</p>
                </div>
                <div className="space-y-1.5 pt-3 border-t border-linen-border text-xs">
                  <Line label="Custo por unidade" value={formatCents(result.unitCostCents)} />
                  {result.feeCents > 0 && <Line label="Taxa por unidade" value={formatCents(result.feeCents)} />}
                  <Line label="Você lucra por unidade" value={formatCents(result.profitPerUnitCents)} strong />
                  <Line
                    label={`Lucro nas ${result.units} unidades`}
                    value={formatCents(result.profitBatchCents)}
                    strong
                  />
                  <Line label="Custo da receita toda" value={formatCents(result.batchCents)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-cocoa">Compare</p>
                <div className="rounded-md border border-linen-border overflow-hidden">
                  <div className="grid grid-cols-3 px-3 py-1.5 bg-linen-secondary text-[11px] text-cocoa-subtle">
                    <span>Lucro</span>
                    <span className="text-right">Preço</span>
                    <span className="text-right">Ganha/un.</span>
                  </div>
                  {PERCENT_OPTIONS.map((p) => {
                    const price = priceForUnit(result.unitCostCents, p / 100, feePct);
                    const profit = price - Math.round(price * feePct) - result.unitCostCents;
                    const active = num(form.percent) === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, percent: String(p) }))}
                        className={`grid grid-cols-3 w-full px-3 py-1.5 text-xs border-t border-linen-border text-left ${
                          active ? 'bg-copper/10 text-copper font-semibold' : 'bg-white text-cocoa hover:bg-linen'
                        }`}
                      >
                        <span>{p}%</span>
                        <span className="text-right tabular-nums">{formatCents(price)}</span>
                        <span className="text-right tabular-nums">{formatCents(profit)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-cocoa-secondary">{label}</span>
      <span className={strong ? 'text-sage font-semibold' : 'text-cocoa font-medium'}>{value}</span>
    </div>
  );
}
