/**
 * Spotlight: a soft light that follows the pointer across a surface and lights
 * the edge nearest to it. A framework-free port of react-bits' SpotlightCard
 * (DavidHDev/react-bits), so the home page ships no React. Same maths: a
 * smoothstep falloff blended with a gaussian glow, proximity fade-in before the
 * pointer arrives, eased following, a flare while pressed, and keyboard focus
 * that pulls the light to the focused element.
 *
 * Markup it expects inside `root` (see PersonalCard.astro):
 *   .spotlight__light  .spotlight__grain  .spotlight__border  .spotlight__edge
 * The animation loop sleeps when nothing moves.
 */

export interface SpotlightOptions {
  color: string;
  /** 0 to 1, how bright the fill gets. */
  intensity?: number;
  /** Radius in px. */
  size?: number;
  /** 0 hard edge, 1 soft glow. */
  softness?: number;
  shape?: 'circle' | 'beam';
  /** 0 to 1, how bright the lit edge gets. */
  borderGlow?: number;
  /** Distance in px outside the surface where the light starts to show. */
  proximity?: number;
  /** 0 snaps to the pointer, 1 trails it. */
  smoothing?: number;
  /** Drift on its own when the pointer is away. */
  ambient?: boolean;
  /** Brighten while pressed. */
  flare?: boolean;
  /** 0 to 1 film grain inside the light. */
  grain?: number;
}

const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Gradient stops for a light that fades out smoothly, with an optional glow tail. */
function falloff(color: string, softness: number): string {
  const soft = clamp(softness, 0, 1);
  const core = (1 - soft) ** 1.5 * 0.85;
  const stop = (alpha: number, at: number) =>
    `color-mix(in srgb, ${color} ${(alpha * 100).toFixed(2)}%, transparent) ${(at * 100).toFixed(2)}%`;
  const list = [stop(1, 0)];
  for (let i = 0; i <= 14; i++) {
    const t = core + ((1 - core) * i) / 14;
    const g = (t - core) / (1 - core);
    const smooth = 1 - g * g * (3 - 2 * g);
    const glow = Math.exp(-4.6 * g * g) * (1 - g ** 6);
    list.push(stop(smooth + (glow - smooth) * soft, t));
  }
  return list.join(', ');
}

interface Settings {
  shape: 'circle' | 'beam';
  fill: string;
  edge: string;
  size: number;
  intensity: number;
  borderGlow: number;
  proximity: number;
  smoothing: number;
  ambient: boolean;
  flare: boolean;
  grain: number;
}

function resolve(o: SpotlightOptions): Settings {
  return {
    shape: o.shape ?? 'circle',
    fill: falloff(o.color, o.softness ?? 0.7),
    edge: falloff(o.color, 1),
    size: Math.max(20, o.size ?? 240),
    intensity: clamp(o.intensity ?? 0.15, 0, 1),
    borderGlow: clamp(o.borderGlow ?? 0.6, 0, 1),
    proximity: Math.max(0, o.proximity ?? 80),
    smoothing: clamp(o.smoothing ?? 0.3, 0, 1),
    ambient: o.ambient ?? false,
    flare: o.flare ?? true,
    grain: clamp(o.grain ?? 0, 0, 1),
  };
}

export interface Spotlight {
  /** Change options, for example the colour when the mode switches. */
  update(options: SpotlightOptions): void;
  destroy(): void;
}

export function attachSpotlight(root: HTMLElement, options: SpotlightOptions): Spotlight | null {
  const light = root.querySelector<HTMLElement>('.spotlight__light');
  const noise = root.querySelector<HTMLElement>('.spotlight__grain');
  const edge = root.querySelector<HTMLElement>('.spotlight__edge');
  if (!light || !noise || !edge) return null;
  noise.style.backgroundImage = NOISE;

  let s = resolve(options);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = {
    x: 0,
    y: 0,
    presence: 0,
    flare: 0,
    time: Math.random() * 60,
    pressed: false,
    visible: true,
  };
  const pointer = { x: 0, y: 0, active: false };
  const drawn = { light: '', edge: '', noise: '' };
  let focus: Element | null = null;
  let raf = 0;
  let last = 0;
  let alive = true;

  const gradient = (size: number, x: number, y: number, stops: string) => {
    if (s.shape === 'beam') {
      const reach = Math.max(size * 0.6, y + size * 0.55);
      return `radial-gradient(${(size * 0.55).toFixed(1)}px ${reach.toFixed(1)}px at ${x.toFixed(1)}px 0px, ${stops})`;
    }
    return `radial-gradient(circle ${size.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px, ${stops})`;
  };

  const paint = () => {
    const size = s.size * (1 + 0.2 * state.flare);
    const boost = 1 + 0.7 * state.flare;
    const fill = gradient(size, state.x, state.y, s.fill);
    const rim = gradient(size * 0.6, state.x, s.shape === 'beam' ? 0 : state.y, s.edge);
    if (fill !== drawn.light) {
      drawn.light = fill;
      light.style.background = fill;
    }
    if (rim !== drawn.edge) {
      drawn.edge = rim;
      edge.style.background = rim;
    }
    light.style.opacity = String(Math.min(1, state.presence * s.intensity * boost));
    edge.style.opacity = String(Math.min(1, state.presence * s.borderGlow * boost));
    const grainy = s.grain > 0 ? gradient(size, state.x, state.y, '#000 0%, transparent 100%') : 'none';
    if (grainy !== drawn.noise) {
      drawn.noise = grainy;
      noise.style.maskImage = grainy;
      noise.style.setProperty('-webkit-mask-image', grainy);
    }
    noise.style.opacity = String(state.presence * s.grain);
  };

  const tick = (now: number) => {
    raf = 0;
    if (!alive) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const rect = root.getBoundingClientRect();
    let tx = state.x;
    let ty = state.y;
    let target = 0;
    if (focus && root.contains(focus)) {
      const box = focus.getBoundingClientRect();
      tx = box.left + box.width / 2 - rect.left;
      ty = box.top + box.height / 2 - rect.top;
      target = 1;
    } else if (pointer.active) {
      tx = pointer.x - rect.left;
      ty = pointer.y - rect.top;
      const gap = Math.hypot(Math.max(0, -tx, tx - rect.width), Math.max(0, -ty, ty - rect.height));
      if (gap === 0) target = 1;
      else if (s.proximity > 0) target = Math.max(0, 1 - gap / s.proximity) ** 2;
    }
    if (target < 0.6 && s.ambient && state.visible) {
      if (!reduce) state.time += dt;
      const drift = 0.6 - target;
      tx += (rect.width * (0.5 + 0.34 * Math.sin(state.time * 0.43)) - tx) * (drift / 0.6);
      ty += (rect.height * (0.5 + 0.3 * Math.sin(state.time * 0.61 + 1.3)) - ty) * (drift / 0.6);
      target = 0.6;
    }
    // appear where the pointer is instead of sliding in from the last spot
    if (state.presence < 0.02 && target > 0 && !s.ambient) {
      state.x = tx;
      state.y = ty;
    }
    const follow = reduce || s.smoothing === 0 ? 1 : 1 - Math.exp(-dt / (0.015 + s.smoothing * 0.22));
    state.x += (tx - state.x) * follow;
    state.y += (ty - state.y) * follow;
    const fade = reduce ? 1 : 1 - Math.exp(-dt / (target > state.presence ? 0.1 : 0.32));
    state.presence += (target - state.presence) * fade;
    if (Math.abs(target - state.presence) < 0.002) state.presence = target;
    const press = state.pressed && s.flare && !reduce ? 1 : 0;
    state.flare += (press - state.flare) * (1 - Math.exp(-dt / (press ? 0.05 : 0.28)));
    if (Math.abs(press - state.flare) < 0.002) state.flare = press;
    paint();
    const moving = Math.abs(tx - state.x) > 0.1 || Math.abs(ty - state.y) > 0.1;
    const settled = !moving && state.presence === target && state.flare === press;
    if (!settled || (s.ambient && state.visible && !reduce)) raf = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (raf || !alive) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const controller = new AbortController();
  const opts = { signal: controller.signal };

  window.addEventListener(
    'pointermove',
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
      if (state.presence > 0 || s.proximity > 0 || root.contains(event.target as Node)) wake();
    },
    opts,
  );
  const onUp = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') pointer.active = false;
    if (!state.pressed && event.pointerType === 'mouse') return;
    state.pressed = false;
    wake();
  };
  window.addEventListener('pointerup', onUp, opts);
  window.addEventListener('pointercancel', onUp, opts);
  window.addEventListener(
    'scroll',
    () => {
      if (pointer.active || state.presence > 0) wake();
    },
    { capture: true, passive: true, signal: controller.signal },
  );
  document.addEventListener(
    'pointerout',
    (event) => {
      if (event.relatedTarget) return;
      pointer.active = false;
      wake();
    },
    opts,
  );
  root.addEventListener(
    'pointerdown',
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
      state.pressed = true;
      wake();
    },
    opts,
  );
  root.addEventListener(
    'focusin',
    (event) => {
      if (!(event.target instanceof Element) || !event.target.matches(':focus-visible')) return;
      focus = event.target;
      wake();
    },
    opts,
  );
  root.addEventListener(
    'focusout',
    (event) => {
      if (root.contains(event.relatedTarget as Node | null)) return;
      focus = null;
      wake();
    },
    opts,
  );

  const observer = new IntersectionObserver((entries) => {
    state.visible = entries.some((entry) => entry.isIntersecting);
    if (state.visible) wake();
  });
  observer.observe(root);
  wake();

  return {
    update(next) {
      s = resolve(next);
      wake();
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      controller.abort();
    },
  };
}
