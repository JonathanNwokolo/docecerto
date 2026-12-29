import { useId, useState } from 'react';
import type { IngredientDTO } from '../services/api';
import { normalizeName, searchCatalog, type CatalogItem } from '../utils/catalog';
import { formatCents, numberToInput } from '../utils/format';

interface NameSuggestProps {
  value: string;
  onChange: (name: string) => void;
  /** Ingredients the user already saved; shown first, with their price */
  saved?: IngredientDTO[];
  onPickSaved?: (item: IngredientDTO) => void;
  onPickCatalog: (item: CatalogItem) => void;
  /** Called when the user leaves the field */
  onCommit?: () => void;
  placeholder?: string;
  label: string;
  /** Set when a visible label points to this field */
  id?: string;
  required?: boolean;
}

type Option =
  | { kind: 'saved'; key: string; item: IngredientDTO }
  | { kind: 'catalog'; key: string; item: CatalogItem };

/** Name field that fills in the rest: saved ingredients first, then common packages. */
export function NameSuggest({
  value,
  onChange,
  saved = [],
  onPickSaved,
  onPickCatalog,
  onCommit,
  placeholder,
  label,
  id,
  required,
}: NameSuggestProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const q = normalizeName(value);
  const savedMatches = q ? saved.filter((i) => normalizeName(i.name).includes(q)).slice(0, 5) : [];
  const savedNames = new Set(savedMatches.map((i) => normalizeName(i.name)));
  const options: Option[] = [
    ...savedMatches.map((item): Option => ({ kind: 'saved', key: item.id, item })),
    ...searchCatalog(value)
      .filter((i) => !savedNames.has(normalizeName(i.name)))
      .slice(0, 5)
      .map((item): Option => ({ kind: 'catalog', key: item.name, item })),
  ].slice(0, 6);
  const visible = open && options.length > 0;

  function pick(option: Option) {
    if (option.kind === 'saved') onPickSaved?.(option.item);
    else onPickCatalog(option.item);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="relative w-full">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-label={id ? undefined : label}
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        required={required}
        className="input-editorial"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onBlur={() => {
          setOpen(false);
          onCommit?.();
        }}
        onKeyDown={(e) => {
          if (!visible) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((a) => (a + step + options.length) % options.length);
          } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault();
            pick(options[active]);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {visible && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Sugestões"
          className="absolute z-20 left-0 right-0 top-full mt-1 bg-white border border-linen-border rounded-xl shadow-lift overflow-hidden"
        >
          {options.map((o, i) => (
            <li
              key={`${o.kind}-${o.key}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keeps focus on the input so blur does not close the list before the click
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              className={`px-3.5 py-2.5 cursor-pointer text-sm flex items-baseline justify-between gap-3 border-t first:border-t-0 border-linen-border ${
                i === active ? 'bg-copper-soft' : 'hover:bg-linen'
              }`}
            >
              <span className="text-cocoa truncate">{o.item.name}</span>
              <span className="text-xs text-cocoa-secondary shrink-0">
                {o.kind === 'saved'
                  ? `${formatCents(o.item.purchase_price_cents)} · ${numberToInput(o.item.purchase_quantity)} ${o.item.purchase_unit}`
                  : `${o.item.packLabel} · ${numberToInput(o.item.packageQty)} ${o.item.packageUnit}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
