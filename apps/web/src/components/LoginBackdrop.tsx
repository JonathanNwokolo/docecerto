import { useEffect, useRef, useState } from 'react';
import { startHeroLight } from '../utils/heroLight';
import { startSprinkles } from '../utils/sprinkles';
import { prefersReducedMotion } from '../utils/motion';

/**
 * Login background: the photo, relit in WebGL, with falling sprinkles.
 * The plain photo stays underneath for reduced motion or missing WebGL.
 */
export function LoginBackdrop() {
  const photoRef = useRef<HTMLImageElement>(null);
  const lightRef = useRef<HTMLCanvasElement>(null);
  const sprinklesRef = useRef<HTMLCanvasElement>(null);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const photo = photoRef.current;
    const canvas = lightRef.current;
    if (!photo || !canvas || prefersReducedMotion()) return;

    let stop: (() => void) | null = null;
    function start() {
      stop = startHeroLight(canvas!, photo!);
      setLit(stop !== null);
    }
    // The browser drops the context under memory pressure: show the photo again.
    const onContextLost = () => setLit(false);
    canvas.addEventListener('webglcontextlost', onContextLost);

    if (photo.complete && photo.naturalWidth > 0) start();
    else photo.addEventListener('load', start, { once: true });

    return () => {
      photo.removeEventListener('load', start);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      stop?.();
    };
  }, []);

  useEffect(() => {
    if (!sprinklesRef.current || prefersReducedMotion()) return;
    return startSprinkles(
      sprinklesRef.current,
      () => document.activeElement instanceof HTMLInputElement && document.activeElement.type !== 'range',
    );
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[58dvh] overflow-hidden lg:h-full">
      <img
        ref={photoRef}
        src="/hero-brigadeiros.webp"
        alt=""
        className="absolute inset-0 h-full w-full scale-105 object-cover opacity-55"
      />
      <canvas
        ref={lightRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${lit ? 'opacity-100' : 'opacity-0'}`}
      />
      <div className="login-shade absolute inset-0" />
      <canvas ref={sprinklesRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
