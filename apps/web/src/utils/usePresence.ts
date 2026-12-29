import { useEffect, useState } from 'react';
import { prefersReducedMotion } from './motion';

/** Keeps something on screen for `exitMs` after it closes, so it can animate out. */
export function usePresence(open: boolean, exitMs: number) {
  const [lingering, setLingering] = useState(open);

  useEffect(() => {
    if (open) {
      setLingering(true);
      return;
    }
    const timer = setTimeout(() => setLingering(false), prefersReducedMotion() ? 0 : exitMs);
    return () => clearTimeout(timer);
  }, [open, exitMs]);

  return { mounted: open || lingering, closing: !open && lingering };
}
