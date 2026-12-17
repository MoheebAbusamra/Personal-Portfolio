/**
 * Personal Card behaviour.
 *  - A spotlight follows the pointer and lights the nearest edge. Its colour
 *    follows the mode: sand on the navy card, cyan on the blueprint drawing.
 *  - The card holds several faces: the ID's front and back, and one per project.
 *    It turns over in place, flat, and swaps faces halfway. Hidden faces are
 *    `inert`, so their links leave the tab order.
 *  - The hero's three tracks turn it to their first project. The arrows, the
 *    left and right keys and a swipe walk through the ID and every project.
 */
import { attachSpotlight, type Spotlight, type SpotlightOptions } from '@/lib/spotlight';
import { getMode, MODE_EVENT } from '@/lib/mode';

let controller: AbortController | null = null;
let spotlight: Spotlight | null = null;

const CLICK_SLOP = 6; // px of movement still counted as a click
const SWIPE = 44; // px sideways that counts as a swipe
const FRONT = 'front';
const BACK = 'back';

const lightFor = (): SpotlightOptions =>
  getMode() === 'blueprint'
    ? { color: '#5cc8ff', intensity: 0.22, size: 260, borderGlow: 0.9, proximity: 90 }
    : { color: '#e8d9b5', intensity: 0.2, size: 260, borderGlow: 0.85, proximity: 90 };

export function initPersonalCard(): void {
  controller?.abort();
  spotlight?.destroy();
  controller = new AbortController();
  const { signal } = controller;

  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const stage = hero?.querySelector<HTMLElement>('[data-pcard]');
  const card = stage?.querySelector<HTMLElement>('[data-pcard-body]');
  const controls = hero?.querySelector<HTMLElement>('[data-pcard-controls]');
  if (!hero || !stage || !card || !controls) return;

  const faces = [...card.querySelectorAll<HTMLElement>('[data-face]')];
  const projects = faces.filter((f) => f.dataset['track']);
  const sets = hero.querySelectorAll<HTMLElement>('[data-pcard-set]');
  const callouts = hero.querySelectorAll<HTMLElement>('[data-callout]');
  const read = controls.querySelector<HTMLAnchorElement>('[data-pcard-read]');
  const flip = controls.querySelector<HTMLButtonElement>('[data-pcard-flip]');
  const home = hero.querySelector<HTMLButtonElement>('[data-pcard-home]');
  const count = hero.querySelector<HTMLElement>('[data-pcard-count]');
  const status = hero.querySelector<HTMLElement>('[data-pcard-status]');

  spotlight = attachSpotlight(card, lightFor());
  document.addEventListener(MODE_EVENT, () => spotlight?.update(lightFor()), { signal });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const faceOf = (id: string) => faces.find((f) => f.dataset['face'] === id);
  const position = (id: string) => projects.findIndex((p) => p.dataset['face'] === id);

  let shown = FRONT;
  let target = FRONT;
  let turning = false;

  const swap = (id: string) => {
    shown = id;
    for (const face of faces) {
      const on = face.dataset['face'] === id;
      face.toggleAttribute('data-shown', on);
      face.toggleAttribute('inert', !on);
    }
  };

  /** Everything around the card answers at once, while the card is still turning. */
  const updateControls = (id: string) => {
    const project = position(id) >= 0 ? faceOf(id) : undefined;
    const track = project?.dataset['track'];
    for (const set of sets) {
      const on = set.dataset['pcardSet'] === (project ? 'project' : 'person');
      set.toggleAttribute('data-shown', on);
      set.toggleAttribute('inert', !on);
    }
    for (const callout of callouts)
      callout.setAttribute('aria-pressed', String(callout.dataset['callout'] === track));
    if (track) hero.dataset['track'] = track;
    else delete hero.dataset['track'];
    flip?.setAttribute('aria-pressed', String(id === BACK));

    if (project) {
      if (read) {
        read.href = project.dataset['href'] ?? '/work';
        read.setAttribute('aria-label', `Read the full case study: ${project.dataset['title']}`);
      }
      const place = `${position(id) + 1} of ${projects.length}`;
      if (count) count.textContent = place;
      if (status) status.textContent = `${project.dataset['title']}, ${place}`;
    } else if (status) {
      status.textContent = id === BACK ? 'Details' : 'Personal card';
    }
  };

  /** Turn the card to a face. Asked again mid-turn, it lands on the latest one. */
  const show = async (id: string) => {
    target = id;
    updateControls(id);
    if (turning) return;
    turning = true;
    while (shown !== target && !signal.aborted) {
      if (reduced.matches) {
        swap(target);
        break;
      }
      const shut = card.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], {
        duration: 170,
        easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)',
        fill: 'forwards',
      });
      await shut.finished.catch(() => undefined);
      swap(target);
      const open = card.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: 280,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      });
      shut.cancel();
      await open.finished.catch(() => undefined);
    }
    turning = false;
  };

  /** The ID comes first, then every project, and round again. */
  const step = (by: number) => {
    const stops = projects.length + 1;
    const next = (position(target) + 1 + by + stops) % stops;
    void show(next === 0 ? FRONT : (projects[next - 1]?.dataset['face'] ?? FRONT));
  };

  const turnOver = () => void show(target === FRONT ? BACK : FRONT);

  flip?.addEventListener('click', turnOver, { signal });
  home?.addEventListener(
    'click',
    () => {
      void show(FRONT);
      flip?.focus({ preventScroll: true });
    },
    { signal },
  );
  for (const button of controls.querySelectorAll<HTMLButtonElement>('[data-pcard-step]')) {
    button.addEventListener('click', () => step(Number(button.dataset['pcardStep'])), { signal });
  }
  for (const callout of callouts) {
    callout.addEventListener(
      'click',
      () => {
        const first = projects.find((p) => p.dataset['track'] === callout.dataset['callout']);
        if (!first) return;
        void show(first.dataset['face'] ?? FRONT);
        // on phones the tracks sit under the card, so bring it back into view
        const box = stage.getBoundingClientRect();
        if (box.top < 80 || box.bottom > window.innerHeight) {
          stage.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' });
        }
      },
      { signal },
    );
  }

  for (const area of [stage, controls]) {
    area.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        step(event.key === 'ArrowRight' ? 1 : -1);
      },
      { signal },
    );
  }

  let start: { x: number; y: number } | null = null;
  let swiped = false;
  card.addEventListener(
    'pointerdown',
    (event) => {
      swiped = false;
      start = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
    },
    { signal },
  );
  card.addEventListener(
    'pointerup',
    (event) => {
      if (!start || event.pointerType === 'mouse') return;
      const dx = event.clientX - start.x;
      if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
      swiped = true;
      step(dx < 0 ? 1 : -1);
    },
    { signal },
  );
  card.addEventListener(
    'click',
    (event) => {
      if (swiped) {
        event.preventDefault();
        return;
      }
      if ((event.target as Element).closest('a, button')) return;
      // ignore text selection drags
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP) return;
      if (position(shown) < 0) turnOver();
    },
    { signal, capture: true },
  );
  signal.addEventListener('abort', () => {
    spotlight?.destroy();
    spotlight = null;
  });
}
