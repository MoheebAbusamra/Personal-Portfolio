/**
 * A small knight's tour. Only squares the knight can legally reach are enabled,
 * so keyboard users tab through at most eight choices.
 */
let controller: AbortController | null = null;

const JUMPS = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
] as const;

const START = { file: 6, rank: 1 }; // g1
const FILES = 'abcdefgh';

export function initKnightTour(): void {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;

  const root = document.querySelector<HTMLElement>('[data-tour]');
  const board = root?.querySelector<HTMLElement>('[data-tour-board]');
  const knight = root?.querySelector<HTMLElement>('[data-tour-knight]');
  const status = root?.querySelector<HTMLElement>('[data-tour-status]');
  const reset = root?.querySelector<HTMLButtonElement>('[data-tour-reset]');
  if (!board || !knight || !status || !reset) return;

  const squares = [...board.querySelectorAll<HTMLButtonElement>('[data-sq]')];
  const at = (file: number, rank: number) =>
    squares.find((s) => Number(s.dataset['file']) === file && Number(s.dataset['rank']) === rank);

  let pos = { ...START };
  let visited = 1;

  const render = (announce: string) => {
    knight.style.setProperty('--kf', String(pos.file));
    knight.style.setProperty('--kr', String(pos.rank));
    squares.forEach((s) => (s.disabled = true));
    let moves = 0;
    for (const [df, dr] of JUMPS) {
      const target = at(pos.file + df, pos.rank + dr);
      if (target && !target.hasAttribute('data-visited')) {
        target.disabled = false;
        moves++;
      }
    }
    status.textContent =
      moves === 0
        ? `No squares left to reach. You visited ${visited} of 64.`
        : `${announce} Visited ${visited} of 64.`;
  };

  const start = () => {
    pos = { ...START };
    visited = 1;
    squares.forEach((s) => s.removeAttribute('data-visited'));
    at(pos.file, pos.rank)?.setAttribute('data-visited', '');
    render('Knight on g1. Pick a dot to jump.');
  };

  board.addEventListener(
    'click',
    (event) => {
      const square = (event.target as Element).closest<HTMLButtonElement>('[data-sq]');
      if (!square || square.disabled) return;
      pos = { file: Number(square.dataset['file']), rank: Number(square.dataset['rank']) };
      square.setAttribute('data-visited', '');
      visited++;
      render(`Knight to ${FILES[pos.file]}${pos.rank}.`);
      // keep focus on the board after the clicked square disables itself
      board.querySelector<HTMLButtonElement>('[data-sq]:not(:disabled)')?.focus({ preventScroll: true });
    },
    { signal },
  );
  reset.addEventListener('click', start, { signal });

  start();
}
