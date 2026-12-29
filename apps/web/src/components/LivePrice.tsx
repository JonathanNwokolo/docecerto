import { useEffect, useRef, useState } from 'react';
import { formatCents } from '../utils/format';
import { prefersReducedMotion } from '../utils/motion';

const SETTLE_RATE = 13;

/** Price that rolls to its new value. Follows a dragged slider without lagging behind. */
export function LivePrice({ cents }: { cents: number }) {
  const [shown, setShown] = useState(cents);
  const current = useRef(cents);

  useEffect(() => {
    if (current.current === cents) return;
    if (prefersReducedMotion()) {
      current.current = cents;
      setShown(cents);
      return;
    }
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
      last = now;
      current.current += (cents - current.current) * (1 - Math.exp(-dt * SETTLE_RATE));
      if (Math.abs(cents - current.current) < 0.5) current.current = cents;
      else frame = requestAnimationFrame(step);
      setShown(Math.round(current.current));
    });
    return () => cancelAnimationFrame(frame);
  }, [cents]);

  return (
    <>
      <span aria-hidden="true">{formatCents(shown)}</span>
      <span className="sr-only">{formatCents(cents)}</span>
    </>
  );
}
