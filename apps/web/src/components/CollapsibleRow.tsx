import { useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '../utils/motion';

interface CollapsibleRowProps {
  /** Opens with an animation. Rows already there when the list appears should not. */
  animateIn: boolean;
  onRemove: () => void;
  children: (remove: () => void) => ReactNode;
}

/** List row that opens when added and closes before being removed. */
export function CollapsibleRow({ animateIn, onRemove, children }: CollapsibleRowProps) {
  const [phase, setPhase] = useState<'entering' | 'idle' | 'leaving'>(() =>
    animateIn && !prefersReducedMotion() ? 'entering' : 'idle',
  );

  function remove() {
    if (prefersReducedMotion()) onRemove();
    else setPhase('leaving');
  }

  return (
    <div
      className="list-row"
      data-phase={phase}
      inert={phase === 'leaving'}
      onAnimationEnd={(e) => {
        if (e.target !== e.currentTarget) return;
        if (phase === 'leaving') onRemove();
        else setPhase('idle');
      }}
    >
      <div>
        <div className="pb-3">{children(remove)}</div>
      </div>
    </div>
  );
}
