/**
 * Personal Card behaviour.
 *  - A spotlight follows the pointer and lights the nearest edge. Its colour
 *    follows the mode: sand on the navy card, cyan on the blueprint drawing.
 *  - The "Flip the card" button, or a click on the card away from its links,
 *    swaps the faces. The hidden face is `inert`, so its links leave the tab order.
 */
import { attachSpotlight, type Spotlight, type SpotlightOptions } from '@/lib/spotlight';
import { getMode, MODE_EVENT } from '@/lib/mode';

let controller: AbortController | null = null;
let spotlight: Spotlight | null = null;

const CLICK_SLOP = 6; // px of movement still counted as a click

const lightFor = (): SpotlightOptions =>
  getMode() === 'blueprint'
    ? { color: '#5cc8ff', intensity: 0.22, size: 260, borderGlow: 0.9, proximity: 90 }
    : { color: '#e8d9b5', intensity: 0.2, size: 260, borderGlow: 0.85, proximity: 90 };

export function initPersonalCard(): void {
  controller?.abort();
  spotlight?.destroy();
  controller = new AbortController();
  const { signal } = controller;

  const stage = document.querySelector<HTMLElement>('[data-pcard]');
  const card = stage?.querySelector<HTMLElement>('[data-pcard-body]');
  const button = document.querySelector<HTMLButtonElement>('[data-pcard-flip]');
  if (!stage || !card || !button) return;

  const front = card.querySelector<HTMLElement>('[data-face="front"]');
  const back = card.querySelector<HTMLElement>('[data-face="back"]');

  spotlight = attachSpotlight(card, lightFor());
  document.addEventListener(MODE_EVENT, () => spotlight?.update(lightFor()), { signal });

  const setFlipped = (flipped: boolean) => {
    card.dataset['flipped'] = String(flipped);
    button.setAttribute('aria-pressed', String(flipped));
    front?.toggleAttribute('inert', flipped);
    back?.toggleAttribute('inert', !flipped);
  };
  const toggle = () => setFlipped(card.dataset['flipped'] !== 'true');

  button.addEventListener('click', toggle, { signal });

  let start: { x: number; y: number } | null = null;
  card.addEventListener(
    'pointerdown',
    (event) => {
      start = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
    },
    { signal },
  );
  card.addEventListener(
    'click',
    (event) => {
      if ((event.target as Element).closest('a, button')) return;
      // ignore text selection drags
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP) return;
      toggle();
    },
    { signal },
  );
  signal.addEventListener('abort', () => {
    spotlight?.destroy();
    spotlight = null;
  });
}
