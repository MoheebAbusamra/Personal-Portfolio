/**
 * Personal Card behaviour.
 *  - Pointer hover tilts the card toward the cursor (fine pointers only).
 *  - Drag sideways to turn it over. A drag past 70 degrees commits the flip.
 *  - A plain click, or the "Flip the card" button, flips it too.
 * The hidden face is `inert`, so its links leave the tab order.
 */
let controller: AbortController | null = null;

const MAX_TILT = 8;
const DRAG_RATIO = 0.6; // degrees per pixel
const COMMIT_DEG = 70;
const CLICK_SLOP = 6; // px of movement still counted as a click

export function initPersonalCard(): void {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;

  const stage = document.querySelector<HTMLElement>('[data-pcard]');
  const card = stage?.querySelector<HTMLElement>('[data-pcard-body]');
  const button = document.querySelector<HTMLButtonElement>('[data-pcard-flip]');
  if (!stage || !card || !button) return;

  const front = card.querySelector<HTMLElement>('[data-face="front"]');
  const back = card.querySelector<HTMLElement>('[data-face="back"]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Accumulated angle, so repeated flips keep turning the same way instead of rewinding.
  let angle = 0;
  let flipped = false;

  const setFlip = (deg: number) => card.style.setProperty('--flip', `${deg}deg`);
  const setTilt = (x: number, y: number) => {
    card.style.setProperty('--tilt-x', `${x}deg`);
    card.style.setProperty('--tilt-y', `${y}deg`);
  };

  const commit = (next: number) => {
    angle = next;
    flipped = Math.abs(Math.round(angle / 180)) % 2 === 1;
    setFlip(angle);
    button.setAttribute('aria-pressed', String(flipped));
    front?.toggleAttribute('inert', flipped);
    back?.toggleAttribute('inert', !flipped);
  };

  button.addEventListener('click', () => commit(angle + 180), { signal });

  // ---- hover tilt ----
  if (finePointer && !reduceMotion) {
    card.addEventListener(
      'pointermove',
      (event) => {
        if (card.hasAttribute('data-dragging')) return;
        const rect = stage.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width - 0.5;
        const py = (event.clientY - rect.top) / rect.height - 0.5;
        card.setAttribute('data-tracking', '');
        setTilt(-py * MAX_TILT * 2, px * MAX_TILT * 2 * (flipped ? -1 : 1));
      },
      { signal },
    );
    card.addEventListener(
      'pointerleave',
      () => {
        card.removeAttribute('data-tracking');
        setTilt(0, 0);
      },
      { signal },
    );
  }

  // ---- drag to flip, click to flip ----
  let startX = 0;
  let moved = 0;
  let pointerId: number | null = null;

  card.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || (event.target as Element).closest('a, button')) return;
      pointerId = event.pointerId;
      startX = event.clientX;
      moved = 0;
    },
    { signal },
  );

  card.addEventListener(
    'pointermove',
    (event) => {
      if (pointerId !== event.pointerId) return;
      const dx = event.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved <= CLICK_SLOP || reduceMotion) return;
      if (!card.hasAttribute('data-dragging')) {
        card.setPointerCapture(event.pointerId);
        card.setAttribute('data-dragging', '');
        card.removeAttribute('data-tracking');
        setTilt(0, 0);
      }
      setFlip(angle + dx * DRAG_RATIO);
    },
    { signal },
  );

  const end = (event: PointerEvent) => {
    if (pointerId !== event.pointerId) return;
    pointerId = null;
    const dragging = card.hasAttribute('data-dragging');
    card.removeAttribute('data-dragging');
    if (!dragging) {
      if (moved <= CLICK_SLOP && event.type === 'pointerup') commit(angle + 180);
      return;
    }
    const turned = (event.clientX - startX) * DRAG_RATIO;
    commit(Math.abs(turned) > COMMIT_DEG ? angle + Math.sign(turned) * 180 : angle);
  };
  card.addEventListener('pointerup', end, { signal });
  card.addEventListener('pointercancel', end, { signal });
}
