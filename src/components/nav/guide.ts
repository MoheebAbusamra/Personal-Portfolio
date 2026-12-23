/**
 * The robot in the top bar. Its head follows the pointer, and pressing it opens
 * the bubble with the other views.
 */
import { navigate } from 'astro:transitions/client';
import { getMode, setMode, type Mode } from '@/lib/mode';

/** The head sheet: directions from left to right, then from up to down, in radians. */
const YAW = { from: -1.1, to: 0.47, count: 13 };
const PITCH = { from: -0.2, to: 0.36, count: 5 };
/** How far in front of the robot the page seems to be, in pixels. Less makes it turn sooner. */
const DEPTH = { x: 420, y: 620 };
/** Looking straight at the visitor. */
const AHEAD = { yaw: 0, pitch: 0.08 };
/** How much of the way it turns, so its eyes stay in sight. */
const TURN = { yaw: 0.72, pitch: 0.42 };
/** How fast the head turns, per second. */
const SPEED = 9;

const frame = (value: number, { from, to, count }: typeof YAW) =>
  Math.min(count - 1, Math.max(0, Math.round(((value - from) / (to - from)) * (count - 1))));

export function initGuide(signal: AbortSignal): void {
  const guide = document.querySelector<HTMLElement>('[data-guide]');
  if (!guide) return;
  initHead(guide, signal);
  initBubble(guide, signal);
}

function initHead(guide: HTMLElement, signal: AbortSignal): void {
  const bust = guide.querySelector<HTMLElement>('[data-guide-bust]');
  if (!bust || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const heads = [...guide.querySelectorAll<HTMLElement>('.guide__head')];
  const look = { ...AHEAD };
  let target = { ...AHEAD };
  let running = 0;
  let last = 0;
  let shown = '';

  const draw = () => {
    const x = (frame(look.yaw, YAW) / (YAW.count - 1)) * 100;
    const y = (frame(look.pitch, PITCH) / (PITCH.count - 1)) * 100;
    const position = `${x}% ${y}%`;
    if (position === shown) return;
    shown = position;
    for (const head of heads) head.style.backgroundPosition = position;
  };
  const turn = (now: number) => {
    const k = 1 - Math.exp(-SPEED * Math.min(0.05, (now - last) / 1000));
    last = now;
    look.yaw += (target.yaw - look.yaw) * k;
    look.pitch += (target.pitch - look.pitch) * k;
    draw();
    const left = Math.abs(target.yaw - look.yaw) + Math.abs(target.pitch - look.pitch);
    running = left > 0.01 && !signal.aborted ? requestAnimationFrame(turn) : 0;
  };
  const face = (next: typeof AHEAD) => {
    target = next;
    if (running) return;
    last = performance.now();
    running = requestAnimationFrame(turn);
  };
  const lookAt = (x: number, y: number) => {
    const box = bust.getBoundingClientRect();
    face({
      yaw: TURN.yaw * Math.atan((x - box.left - box.width / 2) / DEPTH.x),
      pitch: TURN.pitch * Math.atan((y - box.top - box.height / 3) / DEPTH.y),
    });
  };

  // A sheet is only fetched once there is something to look at. The one for the
  // other look can wait until the bubble opens.
  const fetchSheets = (all: boolean) => {
    for (const head of heads) {
      const src = head.dataset['sheet'];
      if (!src || (!all && getComputedStyle(head.parentElement as Element).opacity === '0')) continue;
      delete head.dataset['sheet'];
      const sheet = new Image();
      sheet.src = src;
      sheet.decode().then(
        () => {
          head.style.backgroundImage = `url("${src}")`;
          head.dataset['ready'] = '';
        },
        () => undefined, // without its sheet the head stays straight
      );
    }
  };
  draw();
  document.addEventListener('pointermove', () => fetchSheets(false), { signal, once: true });
  guide.addEventListener('pointerdown', () => fetchSheets(true), { signal, once: true });
  guide.addEventListener('focusin', () => fetchSheets(true), { signal, once: true });

  for (const type of ['pointermove', 'pointerdown'] as const) {
    document.addEventListener(type, (event) => lookAt(event.clientX, event.clientY), {
      signal,
      passive: true,
    });
  }
  document.documentElement.addEventListener('pointerleave', () => face({ ...AHEAD }), { signal });
  // with the keyboard it looks at the view in focus
  guide.addEventListener(
    'focusin',
    (event) => {
      const option = event.target as HTMLElement;
      if (!option.matches('.guide__option:focus-visible')) return;
      const box = option.getBoundingClientRect();
      lookAt(box.left, box.top + box.height / 2);
    },
    { signal },
  );
}

function initBubble(guide: HTMLElement, signal: AbortSignal): void {
  const button = guide.querySelector<HTMLButtonElement>('[data-guide-button]');
  const bubble = guide.querySelector<HTMLElement>('[data-guide-bubble]');
  const bust = guide.querySelector<HTMLElement>('[data-guide-bust]');
  if (!button || !bubble || !bust) return;

  const tryOn = (event: Event) => {
    const option = (event.target as Element).closest<HTMLElement>('[data-world]');
    guide.dataset['try'] = option?.dataset['world'] ?? '';
  };
  const setOpen = (open: boolean) => {
    button.setAttribute('aria-expanded', String(open));
    bubble.hidden = !open;
    if (!open) delete guide.dataset['try'];
  };

  button.addEventListener('click', () => setOpen(Boolean(bubble.hidden)), { signal });
  bubble.addEventListener('pointerover', tryOn, { signal });
  bubble.addEventListener('focusin', tryOn, { signal });
  bubble.addEventListener('pointerleave', () => delete guide.dataset['try'], { signal });

  bubble.addEventListener(
    'click',
    (event) => {
      const option = (event.target as Element).closest<HTMLElement>('.guide__option');
      if (!option) return;
      const mode = option.dataset['world'] as Mode | undefined;
      setOpen(false);
      if (!mode) return; // Play is a plain link
      button.focus({ preventScroll: true });
      void change(mode, bust);
    },
    { signal },
  );

  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!guide.contains(event.target as Node)) setOpen(false);
    },
    { signal },
  );
  guide.addEventListener(
    'focusout',
    (event) => {
      if (event.relatedTarget && !guide.contains(event.relatedTarget as Node)) setOpen(false);
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || bubble.hidden) return;
      setOpen(false);
      button.focus();
    },
    { signal },
  );
}

/** The page turns over from where the robot stands. */
async function change(mode: Mode, from: HTMLElement): Promise<void> {
  const box = from.getBoundingClientRect();
  const origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  // A case study looks the same in both views, so Technical leads to the board it promises.
  const toBoard = mode === 'blueprint' && getMode() !== mode && 'case' in document.body.dataset;
  await setMode(mode, { origin, animate: !toBoard });
  if (toBoard) await navigate('/');
}
