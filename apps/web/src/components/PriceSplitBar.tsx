interface PriceSplitBarProps {
  costCents: number;
  feeCents: number;
  profitCents: number;
}

/** Where each real of the price goes, for the dark price block. */
export function PriceSplitBar({ costCents, feeCents, profitCents }: PriceSplitBarProps) {
  const total = Math.max(1, costCents + feeCents + Math.max(0, profitCents));
  const parts = [
    { label: 'Custo', cents: costCents, color: '#C98A5E' },
    { label: 'Taxa', cents: feeCents, color: '#B9A79B' },
    { label: 'Lucro', cents: Math.max(0, profitCents), color: '#9BE0B8' },
  ];

  return (
    <div aria-hidden="true">
      <div className="flex h-2 overflow-hidden rounded-full bg-white/10">
        {parts.map((p) => (
          <div
            key={p.label}
            className="h-full motion-safe:transition-[width] duration-300 ease-out"
            style={{ width: `${(p.cents / total) * 100}%`, backgroundColor: p.color }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-white/80">
        {parts
          .filter((p) => p.cents > 0)
          .map((p) => (
            <span key={p.label} className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.color }} />
              {p.label} {Math.round((p.cents / total) * 100)}%
            </span>
          ))}
      </div>
    </div>
  );
}
