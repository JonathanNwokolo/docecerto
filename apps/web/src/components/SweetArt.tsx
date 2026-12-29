/** Hand-drawn sweets used on the first screen and in empty states. Decorative. */

export type SweetArtName = 'brigadeiro' | 'pote' | 'brownie' | 'bolo' | 'tigela';

const INK = '#2A1812';

function Shadow({ cx = 80, cy = 118, rx = 52 }: { cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.11} fill={INK} opacity="0.16" />;
}

/** Sprinkles spread over a ball with the golden angle, foreshortened near the edge. */
const COATING = Array.from({ length: 46 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 46);
  const a = i * 2.39996;
  return {
    x: Math.cos(a) * r * 23,
    y: Math.sin(a) * r * 23,
    turn: (i * 67) % 180,
    length: 7.5 - r * 2.5,
    color: ['#6B4230', '#4A2A1C', '#8A583E', '#392015'][i % 4],
  };
});

function CoatedBall({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle r="26" fill="url(#art-ball)" />
      {COATING.map((s, i) => (
        <rect
          key={i}
          x={-s.length / 2}
          y={-1.3}
          width={s.length}
          height="2.6"
          rx="1.3"
          fill={s.color}
          transform={`translate(${s.x} ${s.y}) rotate(${s.turn})`}
        />
      ))}
      <circle r="26" fill="url(#art-ball-light)" />
      <path d="M-28 10 L-22 31 Q0 38 22 31 L28 10 Q0 24 -28 10Z" fill="url(#art-paper)" />
      {[-19, -11, -3, 5, 13, 20].map((px) => (
        <path key={px} d={`M${px * 1.15} ${17 - Math.abs(px) * 0.25} L${px} ${33 - Math.abs(px) * 0.1}`} stroke="#A44A2A" strokeWidth="1.1" opacity="0.45" />
      ))}
    </g>
  );
}

function Brigadeiro() {
  return (
    <>
      <defs>
        <radialGradient id="art-ball" cx="0.35" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#7A4A34" />
          <stop offset="1" stopColor="#2A1510" />
        </radialGradient>
        <radialGradient id="art-ball-light" cx="0.32" cy="0.22" r="0.85">
          <stop offset="0" stopColor="#FFD9B0" stopOpacity="0.42" />
          <stop offset="0.45" stopColor="#FFD9B0" stopOpacity="0" />
          <stop offset="1" stopColor="#1A0C08" stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id="art-paper" x1="0" x2="1">
          <stop offset="0" stopColor="#F0A46C" />
          <stop offset="1" stopColor="#C2602F" />
        </linearGradient>
      </defs>
      <Shadow rx={62} />
      <CoatedBall x={80} y={52} scale={0.94} />
      <CoatedBall x={45} y={82} scale={1.02} />
      <CoatedBall x={113} y={83} scale={1.06} />
    </>
  );
}

function Pote() {
  return (
    <>
      <defs>
        <linearGradient id="art-cake" x1="0" x2="1">
          <stop offset="0" stopColor="#7E4A33" />
          <stop offset="1" stopColor="#4B2819" />
        </linearGradient>
        <linearGradient id="art-cream" x1="0" x2="1">
          <stop offset="0" stopColor="#FFF6E8" />
          <stop offset="1" stopColor="#EBCFAE" />
        </linearGradient>
        <radialGradient id="art-berry" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#F0657F" />
          <stop offset="1" stopColor="#B02347" />
        </radialGradient>
        <clipPath id="art-jar">
          <path d="M46 40 H114 V104 Q114 116 102 116 H58 Q46 116 46 104Z" />
        </clipPath>
      </defs>
      <Shadow rx={46} />
      <g clipPath="url(#art-jar)">
        <rect x="46" y="40" width="68" height="78" fill="url(#art-cake)" />
        <path d="M46 54 Q58 49 70 54 T94 54 T118 53 V68 Q104 72 92 67 T68 68 T44 67Z" fill="url(#art-cream)" />
        <path d="M46 86 Q60 81 72 86 T98 85 T118 86 V99 Q102 103 90 98 T66 99 T44 98Z" fill="url(#art-cream)" />
        {[[54, 76], [66, 80], [79, 75], [92, 79], [104, 75], [58, 109], [74, 107], [90, 110], [103, 107]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#2F170E" opacity="0.5" />
        ))}
      </g>
      <path d="M46 40 Q46 28 58 30 Q62 19 76 23 Q90 15 98 27 Q114 26 114 40 Q80 48 46 40Z" fill="url(#art-cream)" />
      <path d="M69 22 Q66 6 80 5 Q95 6 91 22 Q86 32 80 32 Q73 31 69 22Z" fill="url(#art-berry)" />
      {[[76, 13], [84, 12], [80, 20], [73, 21], [87, 21]].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="0.9" ry="1.4" fill="#FFD9A0" />
      ))}
      <path d="M80 7 Q72 8 69 3 Q76 1 80 4 Q85 0 91 3 Q88 8 80 7Z" fill="#4F8A5C" />
      <path d="M46 40 H114 V104 Q114 116 102 116 H58 Q46 116 46 104Z" fill="#FFFFFF" opacity="0.1" />
      <path d="M46 40 V104 Q46 116 58 116 H102 Q114 116 114 104 V40" fill="none" stroke="#C9AD93" strokeWidth="2" />
      <rect x="43" y="37" width="74" height="7" rx="3.5" fill="#FFFDF9" opacity="0.85" stroke="#C9AD93" strokeWidth="1.2" />
      <path d="M53 52 V100" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
    </>
  );
}

function BrownieBlock({ y, x = 0 }: { y: number; x?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M28 30 L80 50 V76 L28 55Z" fill="#59301F" />
      <path d="M80 50 L132 30 V55 L80 76Z" fill="#3B1D12" />
      <path d="M28 30 L80 10 L132 30 L80 50Z" fill="url(#art-crust)" />
      <path d="M44 30 Q60 24 68 29 T90 25 M62 38 Q76 32 84 38 T106 31 M74 18 Q82 22 92 20" fill="none" stroke="#5A311F" strokeWidth="1.5" strokeLinecap="round" />
      {[[40, 45], [52, 56], [66, 60], [46, 52], [72, 67]].map(([cx, cy]) => (
        <circle key={`${cx}`} cx={cx} cy={cy} r="1.7" fill="#2F170E" opacity="0.6" />
      ))}
      {[[92, 56], [106, 50], [120, 44], [98, 63]].map(([cx, cy]) => (
        <circle key={`${cx}`} cx={cx} cy={cy} r="1.7" fill="#1F0D07" opacity="0.7" />
      ))}
    </g>
  );
}

function Brownie() {
  return (
    <>
      <defs>
        <linearGradient id="art-crust" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B87D58" />
          <stop offset="1" stopColor="#7B4830" />
        </linearGradient>
      </defs>
      <Shadow rx={60} cy={116} />
      <BrownieBlock y={42} />
      <BrownieBlock y={14} x={3} />
      <g fill="#E3B27C" stroke="#A66F40" strokeWidth="1">
        <path d="M70 36 Q74 28 82 31 Q91 28 93 36 Q91 43 82 41 Q73 44 70 36Z" />
        <path d="M81 32 V41" fill="none" />
        <path d="M99 43 Q103 38 109 41 Q112 46 106 48 Q100 49 99 43Z" />
      </g>
      <g fill="#5A311F">
        <circle cx="20" cy="108" r="3" />
        <circle cx="29" cy="114" r="2" />
        <circle cx="139" cy="110" r="2.6" />
      </g>
    </>
  );
}

function Bolo() {
  return (
    <>
      <defs>
        <linearGradient id="art-frosting" x1="0" x2="1">
          <stop offset="0" stopColor="#FBE1E3" />
          <stop offset="0.35" stopColor="#F7C6CE" />
          <stop offset="1" stopColor="#D98598" />
        </linearGradient>
        <linearGradient id="art-drip" x1="0" x2="1">
          <stop offset="0" stopColor="#7A4630" />
          <stop offset="1" stopColor="#3A1D12" />
        </linearGradient>
        <linearGradient id="art-stand" x1="0" x2="1">
          <stop offset="0" stopColor="#FFFDF9" />
          <stop offset="1" stopColor="#D9C3AA" />
        </linearGradient>
        <radialGradient id="art-cherry" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#F0657F" />
          <stop offset="1" stopColor="#A31D3F" />
        </radialGradient>
      </defs>
      <Shadow rx={38} cy={121} />
      <path d="M72 102 H88 L94 119 H66Z" fill="url(#art-stand)" />
      <ellipse cx="80" cy="99" rx="60" ry="9" fill="#C9AD93" />
      <ellipse cx="80" cy="96" rx="60" ry="9" fill="url(#art-stand)" />
      <path d="M36 40 V92 Q80 106 124 92 V40Z" fill="url(#art-frosting)" />
      <path
        d="M36 38 V56 Q36 62 40.500 62 T45 56 V53 Q50 53 50 60 V72 Q50 77 54.500 77 T59 72 V60 Q66 58 67 64 V68 Q67 73 71.500 73 T76 68 V62 Q83 60 84 68 V80 Q84 85 88.500 85 T93 80 V61 Q100 59 101 65 V67 Q101 72 105.500 72 T110 67 V57 Q115 54 116 60 T124 60 V38Z"
        fill="url(#art-drip)"
      />
      <ellipse cx="80" cy="38" rx="44" ry="12" fill="#7F4A33" />
      <ellipse cx="74" cy="35.500" rx="30" ry="6" fill="#A2664A" opacity="0.55" />
      {[[50, 34], [65, 29], [81, 27], [97, 29], [111, 34], [73, 37], [90, 37]].map(([x, y], i) => (
        <g key={x}>
          <path d={`M${x} ${y! - 6} q2 -8 7 -9`} fill="none" stroke="#5E7F4A" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx={x} cy={y} r={i > 4 ? 7.5 : 6.8} fill="url(#art-cherry)" />
          <circle cx={x! - 2.2} cy={y! - 2.4} r="1.6" fill="#FFFFFF" opacity="0.65" />
        </g>
      ))}
      {Array.from({ length: 11 }, (_, i) => {
        const t = (i - 5) / 5;
        return <circle key={i} cx={80 + t * 42} cy={98 - t * t * 7} r="4" fill="#FFF2E6" stroke="#E6BFA8" strokeWidth="0.8" />;
      })}
    </>
  );
}

function Tigela() {
  return (
    <>
      <defs>
        <linearGradient id="art-bowl" x1="0" x2="1">
          <stop offset="0" stopColor="#FFFDF9" />
          <stop offset="0.45" stopColor="#F1E2CF" />
          <stop offset="1" stopColor="#C9AB8C" />
        </linearGradient>
        <linearGradient id="art-batter" x1="0" x2="1">
          <stop offset="0" stopColor="#96593E" />
          <stop offset="1" stopColor="#51291A" />
        </linearGradient>
      </defs>
      <Shadow rx={44} />
      <ellipse cx="80" cy="56" rx="54" ry="14" fill="#D8BE9F" />
      <ellipse cx="80" cy="59" rx="48" ry="11" fill="url(#art-batter)" />
      <path d="M46 60 Q62 52 78 59 T112 57" fill="none" stroke="#C08562" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <g fill="none" stroke="#8C8079" strokeWidth="1.8">
        <path d="M112 25 Q82 22 76 58" />
        <path d="M112 25 Q92 30 84 61" />
        <path d="M113 26 Q104 38 94 62" />
        <path d="M114 27 Q116 44 103 60" />
      </g>
      <path d="M112 27 L133 5" stroke="#A9673B" strokeWidth="8" strokeLinecap="round" />
      <path d="M113 24 L131 5" stroke="#D69A68" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 56 Q28 114 66 117 H94 Q132 114 134 56 Q132 71 80 71 Q28 71 26 56Z" fill="url(#art-bowl)" />
      <path d="M31 78 Q46 89 80 89 T129 78" fill="none" stroke="#C2682B" strokeWidth="3" opacity="0.75" />
      <path d="M41 82 Q44 101 57 108" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
    </>
  );
}

const ART: Record<SweetArtName, () => React.ReactElement> = {
  brigadeiro: Brigadeiro,
  pote: Pote,
  brownie: Brownie,
  bolo: Bolo,
  tigela: Tigela,
};

export function SweetArt({ name, className }: { name: SweetArtName; className?: string }) {
  const Art = ART[name];
  return (
    <svg viewBox="0 0 160 128" aria-hidden="true" className={className}>
      <Art />
    </svg>
  );
}
