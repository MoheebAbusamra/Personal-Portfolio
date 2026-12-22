/**
 * Puts a machine on the page: its canvas, one line that says what is going on,
 * and its buttons. It stops while it is off screen. For visitors who turn
 * motion off it starts still, with a button to run it.
 */
import type { Machine } from './kit';

export interface Mounted {
  remove(): void;
}

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

export function mountMachine(host: HTMLElement, machine: Machine, description: string): Mounted {
  const stage = document.createElement('div');
  stage.className = 'machine__stage';
  const canvas = document.createElement('canvas');
  canvas.style.cursor = machine.cursor;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', description);
  stage.append(canvas);

  const status = document.createElement('p');
  status.className = 'machine__status';
  const bar = document.createElement('div');
  bar.className = 'machine__buttons';
  host.append(stage, status, bar);

  const g = canvas.getContext('2d');
  if (!g) return { remove: () => host.replaceChildren() };

  let w = 0;
  let h = 0;
  let raf = 0;
  let last = 0;
  let visible = true;
  let gone = false;
  let playing = !calm.matches;

  const defs = [...machine.buttons];
  if (calm.matches) {
    defs.push({ label: () => (playing ? 'Pause' : 'Run it'), run: () => (playing = !playing) });
  }
  const buttons = defs.map((def) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.addEventListener('click', () => {
      def.run();
      words();
    });
    bar.append(el);
    return { el, def };
  });

  /** Only touch the page when a word changed. */
  function words(): void {
    const now = machine.status();
    if (status.textContent !== now) status.textContent = now;
    for (const { el, def } of buttons) {
      const label = typeof def.label === 'string' ? def.label : def.label();
      if (el.textContent !== label) el.textContent = label;
      if (def.off) el.disabled = def.off();
    }
  }

  const frame = (now: number) => {
    raf = 0;
    if (gone || !visible) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (playing) machine.step(dt);
    const scale = canvas.width / w;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, w, h);
    machine.draw(g);
    words();
    raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (raf || gone || !visible || !w) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const resize = new ResizeObserver(() => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height || (width === w && height === h)) return;
    w = width;
    h = height;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * scale;
    canvas.height = h * scale;
    machine.size(w, h);
    // standing still, it shows a moment from the middle and not the first one
    if (!playing) for (let i = 0; i < 300; i++) machine.step(0.02);
    wake();
  });
  resize.observe(stage);

  const sight = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    wake();
  });
  sight.observe(stage);

  const point = (event: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * w, ((event.clientY - box.top) / box.height) * h];
  };
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    machine.down?.(...point(event));
  });
  canvas.addEventListener('pointermove', (event) => machine.move?.(...point(event)));
  canvas.addEventListener('pointerup', (event) => machine.up?.(...point(event)));
  canvas.addEventListener('pointercancel', () => machine.up?.());

  return {
    remove() {
      gone = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      sight.disconnect();
      host.replaceChildren();
    },
  };
}
