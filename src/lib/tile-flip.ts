/**
 * The chessboard mode switch.
 *
 * 1. An 8x8 board of tiles, painted in the target mode's colours, turns face up
 *    in rings that spread from the switch. Light squares lead dark squares by half
 *    a beat, so the board reads as a chessboard while it builds.
 * 2. With the screen covered, the mode changes underneath.
 * 3. The tiles fold away in the same order and reveal the page in its new mode.
 */
import type { Mode } from './mode';

const SIZE = 8;
const TURN_MS = 380;
const STEP_MS = 26;
const HOLD_MS = 90;

export interface FlipOptions {
  to: Mode;
  origin?: { x: number; y: number } | undefined;
  /** Runs once every tile is face up and the page is hidden. */
  onCovered: () => void;
}

export async function flipTiles({ to, origin, onCovered }: FlipOptions): Promise<void> {
  const root = document.documentElement;
  const { innerWidth: vw, innerHeight: vh } = window;
  const tileW = vw / SIZE;
  const tileH = vh / SIZE;

  const start = origin ?? { x: vw / 2, y: 0 };
  const startCol = clampIndex(Math.floor(start.x / tileW));
  const startRow = clampIndex(Math.floor(start.y / tileH));

  const board = document.createElement('div');
  board.className = 'flip-board';
  board.dataset['cover'] = to;
  board.setAttribute('aria-hidden', 'true');

  const tiles: { el: HTMLElement; delay: number }[] = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const el = document.createElement('div');
      el.className = (row + col) % 2 === 0 ? 'flip-tile is-light' : 'flip-tile is-dark';
      // Keep the blueprint grid continuous across tiles.
      el.style.backgroundPosition = `${-col * tileW}px ${-row * tileH}px`;
      const ring = Math.max(Math.abs(col - startCol), Math.abs(row - startRow));
      const parity = (row + col) % 2;
      tiles.push({ el, delay: (ring * 2 + parity) * STEP_MS });
      board.appendChild(el);
    }
  }

  let covered = false;
  root.dataset['flipping'] = '';
  document.body.appendChild(board);

  try {
    await Promise.all(
      tiles.map(
        ({ el, delay }) =>
          el.animate(
            [
              { transform: 'perspective(800px) rotateY(90deg) scale(0.86)', opacity: 0.4 },
              { transform: 'perspective(800px) rotateY(0deg) scale(1)', opacity: 1 },
            ],
            { duration: TURN_MS, delay, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' },
          ).finished,
      ),
    );

    covered = true;
    onCovered();
    await wait(HOLD_MS);

    await Promise.all(
      tiles.map(
        ({ el, delay }) =>
          el.animate(
            [
              { transform: 'perspective(800px) rotateX(0deg) scale(1)', opacity: 1 },
              { transform: 'perspective(800px) rotateX(-90deg) scale(0.86)', opacity: 0 },
            ],
            { duration: TURN_MS, delay, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' },
          ).finished,
      ),
    );
  } finally {
    // If an animation was interrupted, still land in the requested mode.
    if (!covered) onCovered();
    board.remove();
    delete root.dataset['flipping'];
  }
}

const clampIndex = (n: number) => Math.min(SIZE - 1, Math.max(0, n));
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
