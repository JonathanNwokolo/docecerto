import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { burstSprinkles } from '../utils/sprinkles';
import { prefersReducedMotion } from '../utils/motion';

/** Confirms a saved sweet, with one short burst of chocolate sprinkles. */
export function SavedNotice({ name, onStartOver }: { name: string; onStartOver: () => void }) {
  const iconRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!iconRef.current || prefersReducedMotion()) return;
    const box = iconRef.current.getBoundingClientRect();
    return burstSprinkles(box.left + box.width / 2, box.top + box.height / 2);
  }, []);

  return (
    <div className="saved-notice bg-sage-soft border border-sage/30 rounded-xl p-3.5 text-xs text-cocoa space-y-2">
      <p className="flex items-center gap-2 font-medium">
        <svg ref={iconRef} viewBox="0 0 20 20" aria-hidden="true" className="h-5 w-5 shrink-0">
          <circle cx="10" cy="10" r="10" fill="#2F6F4E" />
          <path
            className="saved-check"
            d="M5.500 10.500 L8.700 13.600 L14.600 7"
            pathLength="1"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        “{name}” está em Meus doces.
      </p>
      <div className="flex gap-4">
        <Link to="/produtos" className="text-copper-dark font-medium hover:underline">
          Ver meus doces
        </Link>
        <button type="button" className="text-copper-dark font-medium hover:underline" onClick={onStartOver}>
          Calcular outro
        </button>
      </div>
    </div>
  );
}
