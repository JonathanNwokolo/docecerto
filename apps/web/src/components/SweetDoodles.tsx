/**
 * Decorative hand-drawn sweets (cupcakes, brigadeiros, cake slice, confetti)
 * scattered on the app background. Purely decorative: hidden from screen
 * readers and never captures clicks.
 */

type DoodleProps = { className?: string; style?: React.CSSProperties };

const stroke = {
  fill: 'none',
  strokeWidth: 3,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function Cupcake({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} style={style}>
      <g {...stroke} stroke="currentColor">
        <path d="M16 34h32l-4 22H20z" />
        <path d="M24 34l2 22M32 34v22M40 34l-2 22" />
        <path d="M14 34c-4 0-4-8 2-9 0-7 8-10 12-6 3-6 13-6 15 1 7-1 10 7 5 10 3 3 1 4-2 4" />
        <circle cx="33" cy="12" r="4" />
        <path d="M35 8c2-3 5-4 7-3" />
      </g>
      <g fill="currentColor">
        <rect x="22" y="26" width="5" height="2" rx="1" transform="rotate(-25 24 27)" />
        <rect x="36" y="25" width="5" height="2" rx="1" transform="rotate(30 38 26)" />
        <rect x="29" y="29" width="5" height="2" rx="1" transform="rotate(10 31 30)" />
      </g>
    </svg>
  );
}

function Brigadeiro({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} style={style}>
      <g {...stroke} stroke="currentColor">
        <path d="M12 38c2 10 10 16 20 16s18-6 20-16" />
        <path d="M12 38l4 2 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-2" />
        <circle cx="32" cy="30" r="14" />
      </g>
      <g fill="currentColor">
        <circle cx="26" cy="24" r="1.6" />
        <circle cx="34" cy="21" r="1.6" />
        <circle cx="39" cy="28" r="1.6" />
        <circle cx="28" cy="32" r="1.6" />
        <circle cx="35" cy="35" r="1.6" />
        <circle cx="23" cy="30" r="1.6" />
      </g>
    </svg>
  );
}

function CakeSlice({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} style={style}>
      <g {...stroke} stroke="currentColor">
        <path d="M8 46l48-14v18L8 56z" />
        <path d="M8 46V36l48-14v10" />
        <path d="M8 41l48-14" />
        <path d="M8 36c4-6 10-3 14-7s10-3 14-7 12-4 20 0" />
        <circle cx="44" cy="14" r="4" />
      </g>
    </svg>
  );
}

function Donut({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} style={style}>
      <g {...stroke} stroke="currentColor">
        <circle cx="32" cy="32" r="22" />
        <circle cx="32" cy="32" r="7" />
        <path d="M12 28c4 2 6-3 10-1s5 5 9 3 6-4 10-2 6 4 10 1" />
      </g>
      <g fill="currentColor">
        <rect x="20" y="18" width="5" height="2" rx="1" transform="rotate(-30 22 19)" />
        <rect x="40" y="20" width="5" height="2" rx="1" transform="rotate(40 42 21)" />
        <rect x="42" y="40" width="5" height="2" rx="1" transform="rotate(-10 44 41)" />
        <rect x="18" y="40" width="5" height="2" rx="1" transform="rotate(25 20 41)" />
      </g>
    </svg>
  );
}

function Confetti({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} style={style}>
      <g fill="currentColor">
        <rect x="6" y="10" width="8" height="3" rx="1.5" transform="rotate(-30 10 11)" />
        <circle cx="40" cy="8" r="2.5" />
        <rect x="28" y="30" width="8" height="3" rx="1.5" transform="rotate(40 32 31)" />
        <circle cx="12" cy="44" r="2" />
        <rect x="48" y="40" width="8" height="3" rx="1.5" transform="rotate(-60 52 41)" />
        <circle cx="54" cy="22" r="1.8" />
        <rect x="22" y="54" width="7" height="3" rx="1.5" transform="rotate(15 25 55)" />
      </g>
    </svg>
  );
}

const COPPER = '#C2682B';
const BERRY = '#D6456B';
const CHOCO = '#7A4A35';

// Positions keep to the edges so content stays clean and readable.
const ITEMS: { C: (p: DoodleProps) => React.ReactElement; pos: React.CSSProperties; size: number; color: string; rotate: number; mobile?: boolean; wide?: boolean }[] = [
  { C: Cupcake, pos: { top: '9%', left: '3%' }, size: 84, color: BERRY, rotate: -12, wide: true },
  { C: Confetti, pos: { top: '4%', left: '22%' }, size: 70, color: COPPER, rotate: 0 },
  { C: Brigadeiro, pos: { top: '38%', left: '6%' }, size: 72, color: CHOCO, rotate: 8, mobile: true },
  { C: Confetti, pos: { top: '62%', left: '2%' }, size: 64, color: BERRY, rotate: 40 },
  { C: Donut, pos: { bottom: '6%', left: '14%' }, size: 80, color: COPPER, rotate: -18 },
  { C: CakeSlice, pos: { bottom: '10%', left: '44%' }, size: 86, color: BERRY, rotate: -6 },
  { C: Confetti, pos: { top: '12%', right: '20%' }, size: 70, color: BERRY, rotate: 20 },
  { C: Brigadeiro, pos: { top: '20%', right: '4%' }, size: 78, color: CHOCO, rotate: -10 },
  { C: Cupcake, pos: { top: '52%', right: '6%' }, size: 88, color: COPPER, rotate: 10, mobile: true },
  { C: Confetti, pos: { bottom: '22%', right: '22%' }, size: 60, color: COPPER, rotate: -25 },
  { C: Brigadeiro, pos: { bottom: '4%', right: '3%' }, size: 70, color: BERRY, rotate: 14 },
];

export function SweetDoodles() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 lg:left-[232px] overflow-hidden z-0">
      {ITEMS.map(({ C, pos, size, color, rotate, mobile, wide }, i) => (
        <C
          key={i}
          className={`absolute opacity-[0.24] ${mobile ? '' : wide ? 'hidden 2xl:block' : 'hidden md:block'}`}
          style={{ ...pos, width: size * 1.15, height: size * 1.15, color, transform: `rotate(${rotate}deg)` }}
        />
      ))}
    </div>
  );
}
