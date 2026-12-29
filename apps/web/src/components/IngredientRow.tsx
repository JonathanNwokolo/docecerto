import { Trash2 } from 'lucide-react';
import type { IngredientDTO } from '../services/api';
import { findInCatalog, normalizeName } from '../utils/catalog';
import {
  matchSaved,
  packLabelFor,
  packagePatch,
  positive,
  rowToItem,
  savedPatch,
  type RowState,
} from '../utils/calcForm';
import { formatCents, numberToInput, parseReaisInput } from '../utils/format';
import { itemCost, measuresFor, type QuickUnit, type UsedMeasure } from '../utils/quickCalc';
import { NameSuggest } from './NameSuggest';

const UNITS: QuickUnit[] = ['g', 'kg', 'ml', 'L', 'un'];
const MEASURE_LABELS: Record<Exclude<UsedMeasure, 'pack'>, string> = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  L: 'L',
  un: 'un',
  cup: 'xícara',
  tbsp: 'colher (sopa)',
  tsp: 'colher (chá)',
};

interface IngredientRowProps {
  row: RowState;
  saved: IngredientDTO[];
  onChange: (patch: Partial<RowState>) => void;
  onRemove: () => void;
}

export function IngredientRow({ row, saved, onChange, onRemove }: IngredientRowProps) {
  const item = rowToItem(row, saved);
  const cost = itemCost(item);
  const match = matchSaved(row, saved);
  const packLabel = packLabelFor(row);
  const cupGrams = findInCatalog(row.name)?.cupGrams;
  const isKitchenMeasure = ['cup', 'tbsp', 'tsp'].includes(row.usedMeasure);
  const summarized = row.ingredientId !== null && match?.id === row.ingredientId && !row.editingPrice;
  const priceChanged =
    match !== undefined &&
    item.paidCents > 0 &&
    item.packageQty > 0 &&
    (match.purchase_price_cents !== item.paidCents ||
      match.purchase_quantity !== item.packageQty ||
      match.purchase_unit !== item.packageUnit);

  /** Fills price or package when the typed name is already known */
  function fillFromName() {
    if (row.ingredientId || row.paid.trim() || !row.name.trim()) return;
    const n = normalizeName(row.name);
    const own = saved.find((i) => normalizeName(i.name) === n);
    if (own) return onChange({ ...savedPatch(own), name: row.name });
    const known = findInCatalog(row.name);
    if (known && !row.packageQty.trim()) onChange(packagePatch(known));
  }

  return (
    <div className="rounded-xl border border-linen-border bg-white p-3 space-y-2.5">
      <div className="flex items-center gap-1">
        <NameSuggest
          label="Nome do ingrediente"
          placeholder="Ex.: leite condensado"
          value={row.name}
          saved={saved}
          onChange={(name) => onChange({ name, ingredientId: null })}
          onPickSaved={(i) => onChange(savedPatch(i))}
          onPickCatalog={(i) => onChange({ name: i.name, ingredientId: null, ...packagePatch(i) })}
          onCommit={fillFromName}
        />
        <button
          type="button"
          onClick={onRemove}
          className="p-3 text-cocoa-subtle hover:text-alert shrink-0"
          aria-label={`Remover ${row.name || 'ingrediente'}`}
        >
          <Trash2 size={16} />
        </button>
      </div>

      {summarized ? (
        <p className="text-xs text-cocoa-secondary flex items-center justify-between gap-2">
          <span>
            Você paga <strong className="text-cocoa">{formatCents(parseReaisInput(row.paid))}</strong>{' '}
            por {row.packageQty} {row.packageUnit}
          </span>
          <button
            type="button"
            className="text-copper font-medium hover:underline py-1.5 shrink-0"
            onClick={() => onChange({ editingPrice: true })}
          >
            Mudar preço
          </button>
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="eyebrow">Paguei (R$)</span>
            <input
              className="input-editorial"
              inputMode="decimal"
              placeholder="0,00"
              value={row.paid}
              onChange={(e) => onChange({ paid: e.target.value })}
            />
          </label>
          <div className="space-y-1">
            <span className="eyebrow block">Vem quanto?</span>
            <div className="flex gap-1">
              <input
                className="input-editorial"
                inputMode="decimal"
                placeholder="395"
                aria-label="Quantidade na embalagem"
                value={row.packageQty}
                onChange={(e) => onChange({ packageQty: e.target.value })}
              />
              <select
                className="input-editorial !w-[68px] shrink-0 !px-2"
                value={row.packageUnit}
                onChange={(e) => onChange({ packageUnit: e.target.value as QuickUnit })}
                aria-label="Unidade da embalagem"
              >
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-1">
        <span className="eyebrow block">Quanto usei</span>
        <div className="flex flex-wrap gap-1.5">
          <input
            className="input-editorial !w-24"
            inputMode="decimal"
            placeholder="0"
            aria-label="Quantidade usada"
            value={row.usedQty}
            onChange={(e) => onChange({ usedQty: e.target.value })}
          />
          <select
            className="input-editorial !w-auto min-w-[84px] max-w-[150px] !px-2"
            value={row.usedMeasure}
            onChange={(e) => onChange({ usedMeasure: e.target.value as UsedMeasure })}
            aria-label="Medida usada"
          >
            {measuresFor(row.packageUnit, cupGrams).map((m) => (
              <option key={m} value={m}>
                {m === 'pack' ? packLabel : MEASURE_LABELS[m]}
              </option>
            ))}
          </select>
          {[
            { label: 'Usei tudo', qty: '1' },
            { label: 'Metade', qty: '0,5' },
          ].map((b) => {
            const active = row.usedMeasure === 'pack' && positive(row.usedQty) === positive(b.qty);
            return (
              <button
                key={b.label}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ usedQty: b.qty, usedMeasure: 'pack' })}
                className={`h-11 px-3 rounded-full text-xs border transition-colors ${
                  active
                    ? 'bg-copper text-white border-copper font-semibold'
                    : 'bg-white text-cocoa-secondary border-linen-border hover:border-cocoa-subtle'
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-between gap-3 text-[11px] text-cocoa-secondary">
        <span>
          {isKitchenMeasure && item.usedQty > 0 && (
            <>
              cerca de {numberToInput(Math.round(item.usedQty))} {item.usedUnit}
            </>
          )}
        </span>
        <span>
          {cost > 0 ? (
            <>
              Custo: <strong className="text-cocoa">{formatCents(Math.round(cost))}</strong>
            </>
          ) : (
            row.name.trim() && (
              <span className="text-copper-dark">
                {item.paidCents <= 0 ? 'Falta o preço' : 'Falta a quantidade'}
              </span>
            )
          )}
        </span>
      </div>

      {priceChanged && match && (
        <p className="text-[11px] text-cocoa-secondary bg-linen rounded-lg px-3 py-2">
          Antes: {formatCents(match.purchase_price_cents)} por {numberToInput(match.purchase_quantity)}{' '}
          {match.purchase_unit}. Ao salvar, o preço novo vale para todos os seus doces.
        </p>
      )}
    </div>
  );
}
