import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../utils/motion';

const UNIT_COST = 1.2;
const MIN_PRICE = 1.5;
const MAX_PRICE = 6;
const START_PRICE = 3.5;
const SWEEP_DELAY_MS = 750;
const SWEEP_MS = 1500;

const money = (value: number) => `R$ ${value.toFixed(2).replace('.', ',')}`;

/** Worked example with illustrative numbers. Drag the price, see what is left. */
export function PriceDemo() {
  const [price, setPrice] = useState(() => (prefersReducedMotion() ? START_PRICE : MIN_PRICE));
  const sweepRef = useRef(0);

  // On arrival the price climbs to the example by itself, showing what it does.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const startedAt = performance.now() + SWEEP_DELAY_MS;
    function step(now: number) {
      const progress = Math.min(Math.max((now - startedAt) / SWEEP_MS, 0), 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      setPrice(MIN_PRICE + (START_PRICE - MIN_PRICE) * eased);
      if (progress < 1) sweepRef.current = requestAnimationFrame(step);
    }
    sweepRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(sweepRef.current);
  }, []);

  const costShare = UNIT_COST / price;
  const leftover = Math.round((1 - costShare) * 100);

  return (
    <div className="max-w-sm border-t border-white/20 pt-4 text-sm text-[#FAF7F2]">
      <p className="mb-4 text-xs text-[#E6DDD4]/80">
        Exemplo: brigadeiro tradicional, custo de {money(UNIT_COST)} por unidade
      </p>

      <div className="flex items-end justify-between tabular-nums">
        <label htmlFor="demo-price" className="text-[#E6DDD4]/90">
          Vendendo a
          <span className="mt-1 block font-display text-[30px] font-semibold leading-none text-white">
            {money(price)}
          </span>
        </label>
        <p className="text-right text-[#E6DDD4]/90">
          Sobra {money(price - UNIT_COST)}
          <span className="mt-1 block font-display text-[30px] font-semibold leading-none text-[#F2B57C]">
            {leftover}%
          </span>
        </p>
      </div>

      <div aria-hidden="true" className="mt-4 h-2 overflow-hidden rounded-full bg-[#F2B57C]">
        <div
          className="h-full origin-left border-r-2 border-[#1D140F] bg-[#8A5940]"
          style={{ width: `${costShare * 100}%` }}
        />
      </div>
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-[#E6DDD4]/80">
        <span>Custo</span>
        <span>Sobra para você</span>
      </div>

      <input
        id="demo-price"
        type="range"
        min={MIN_PRICE}
        max={MAX_PRICE}
        step={0.05}
        value={price}
        aria-valuetext={`${money(price)}, sobra ${leftover}%`}
        onChange={(e) => {
          cancelAnimationFrame(sweepRef.current);
          setPrice(Number(e.target.value));
        }}
        className="copper-slider mt-4 w-full rounded-full focus-visible:ring-4 focus-visible:ring-[#F2B57C]/40"
      />
    </div>
  );
}
