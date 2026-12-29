import { useState } from 'react';
import { numberToInput, parseDecimalBR } from '../utils/format';

export const TIME_OPTIONS = [
  { value: 0, label: 'Não contar' },
  { value: 0.5, label: '30 min' },
  { value: 1, label: '1 h' },
  { value: 2, label: '2 h' },
  { value: 3, label: '3 h' },
];

export const MISC_OPTIONS = [
  { value: 0, label: 'Nenhum' },
  { value: 5, label: 'Pouco · 5%' },
  { value: 10, label: 'Normal · 10%' },
  { value: 15, label: 'Bastante · 15%' },
];

interface ChipPickerProps {
  label: string;
  options: Array<{ value: number; label: string }>;
  value: number | null;
  onChange: (value: number) => void;
  /** Unit after the custom field: "horas", "%" */
  suffix: string;
  max: number;
}

/** One-tap choices with an "Outro" escape hatch for an exact number. */
export function ChipPicker({ label, options, value, onChange, suffix, max }: ChipPickerProps) {
  const isPreset = value === null || options.some((o) => o.value === value);
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const showCustom = customOpen || !isPreset;

  const chip = (active: boolean) =>
    `min-h-[40px] px-3.5 rounded-full text-xs border transition-colors ${
      active
        ? 'bg-copper text-white border-copper font-semibold'
        : 'bg-white text-cocoa-secondary border-linen-border hover:border-cocoa-subtle'
    }`;

  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {options.map((o) => {
        const active = !showCustom && value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            className={chip(active)}
            onClick={() => {
              setCustomOpen(false);
              setDraft(null);
              onChange(o.value);
            }}
          >
            {o.label}
          </button>
        );
      })}
      {showCustom ? (
        <span className="inline-flex items-center gap-1.5 text-xs text-cocoa-secondary">
          <input
            className="input-editorial !h-10 w-20"
            inputMode="decimal"
            autoFocus={customOpen}
            aria-label={`${label} (${suffix})`}
            value={draft ?? (value === null ? '' : numberToInput(value))}
            onChange={(e) => {
              setDraft(e.target.value);
              const n = parseDecimalBR(e.target.value);
              onChange(Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0);
            }}
          />
          {suffix}
        </span>
      ) : (
        <button type="button" className={chip(false)} onClick={() => setCustomOpen(true)}>
          Outro
        </button>
      )}
    </div>
  );
}
