/**
 * Chocolate sprinkles: falling over the login photo, and in one short burst
 * when a sweet is saved.
 */

interface Sprinkle {
  x: number;
  y: number;
  vx: number;
  depth: number;
  angle: number;
  spin: number;
  tumble: number;
  tumbleSpeed: number;
  tone: number;
}

const TONES = [
  ['#3A2116', '#5E3A29'],
  ['#4E2D1E', '#75492F'],
  ['#643A27', '#8C5A3E'],
];

const SHOWER_COUNT = 90;
const STRAGGLERS = 12;
const PUSH_RADIUS = 130;

function drawSprinkle(ctx: CanvasRenderingContext2D, s: Sprinkle) {
  // Tumbling toward the viewer shortens the sprinkle.
  const half = (3 + 7 * Math.abs(Math.cos(s.tumble))) * s.depth;
  const thickness = 6.5 * s.depth;
  const cos = Math.cos(s.angle);
  const sin = Math.sin(s.angle);
  const [base, shine] = TONES[s.tone]!;

  ctx.globalAlpha = 0.5 + Math.min(s.depth, 1) * 0.5;
  ctx.strokeStyle = base!;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(s.x - cos * half, s.y - sin * half);
  ctx.lineTo(s.x + cos * half, s.y + sin * half);
  ctx.stroke();

  ctx.strokeStyle = shine!;
  ctx.lineWidth = thickness * 0.28;
  ctx.beginPath();
  ctx.moveTo(s.x - cos * half * 0.7, s.y - sin * half * 0.7 - thickness * 0.2);
  ctx.lineTo(s.x + cos * half * 0.7, s.y + sin * half * 0.7 - thickness * 0.2);
  ctx.stroke();
}

/**
 * A short shower on arrival, then a few stragglers. The pointer pushes them aside.
 * `isCalm` stops new sprinkles, so nothing moves behind someone typing.
 */
export function startSprinkles(canvas: HTMLCanvasElement, isCalm: () => boolean): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let width = 0;
  let height = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.lineCap = 'round';
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function create(y: number): Sprinkle {
    return {
      x: Math.random() * width,
      y,
      vx: (Math.random() - 0.5) * 24,
      depth: 0.6 + Math.pow(Math.random(), 2) * 0.9,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 2.4,
      tumble: Math.random() * Math.PI,
      tumbleSpeed: 1 + Math.random() * 2.5,
      tone: Math.floor(Math.random() * TONES.length),
    };
  }

  const density = width < 640 ? 0.45 : 1;
  const stragglers = Math.round(STRAGGLERS * density);
  // Starting heights are staggered above the screen, which spreads the shower.
  let sprinkles = Array.from({ length: Math.round(SHOWER_COUNT * density) }, () =>
    create(-20 - Math.random() * height * 1.3),
  );

  const pointer = { x: -9999, y: -9999 };
  function onPointerMove(event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  let last = performance.now();
  let frame = 0;

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    ctx!.clearRect(0, 0, width, height);

    for (const s of sprinkles) {
      const dx = s.x - pointer.x;
      const dy = s.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance < PUSH_RADIUS && distance > 0) {
        s.vx += (dx / distance) * (1 - distance / PUSH_RADIUS) * 900 * dt;
      }
      s.vx *= Math.exp(-dt * 1.4);
      s.x += s.vx * dt;
      s.y += (70 + s.depth * 190) * dt;
      s.angle += s.spin * dt;
      s.tumble += s.tumbleSpeed * dt;

      drawSprinkle(ctx!, s);
    }

    sprinkles = sprinkles.filter((s) => s.y < height + 20);
    if (sprinkles.length < stragglers && !isCalm() && Math.random() < dt * 2) {
      sprinkles.push(create(-20));
    }
  }
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
  };
}

const BURST_COUNT = 34;
const BURST_SECONDS = 1.4;
const GRAVITY = 1150;

/** Throws one handful of sprinkles from a point on screen. Returns a cleanup. */
export function burstSprinkles(x: number, y: number): () => void {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  document.body.append(canvas);

  const sprinkles = Array.from({ length: BURST_COUNT }, () => {
    const direction = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
    const speed = 260 + Math.random() * 380;
    return {
      x,
      y,
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed,
      depth: 0.7 + Math.random() * 0.5,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 12,
      tumble: Math.random() * Math.PI,
      tumbleSpeed: 4 + Math.random() * 8,
      tone: Math.floor(Math.random() * TONES.length),
    };
  });

  let last = performance.now();
  let elapsed = 0;
  let frame = requestAnimationFrame(function draw(now) {
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    elapsed += dt;
    if (elapsed >= BURST_SECONDS) return canvas.remove();
    canvas.style.opacity = String(Math.min(1, (BURST_SECONDS - elapsed) / 0.35));
    ctx.clearRect(0, 0, width, height);
    for (const s of sprinkles) {
      s.vy += GRAVITY * dt;
      s.vx *= Math.exp(-dt * 0.9);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt;
      s.tumble += s.tumbleSpeed * dt;
      drawSprinkle(ctx, s);
    }
    frame = requestAnimationFrame(draw);
  });

  return () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };
}
