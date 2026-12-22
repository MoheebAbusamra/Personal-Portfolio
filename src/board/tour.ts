/**
 * The knight's tour. From every square the knight jumps to the one with the
 * fewest ways out (Warnsdorff's rule), and backs up when that leads nowhere.
 * Squares are numbered 0 to 63 from a8 to h1, row by row.
 */
export const SIZE = 8;
export const SQUARES = SIZE * SIZE;

export const column = (square: number) => square % SIZE;
export const row = (square: number) => Math.floor(square / SIZE);
export const nameOf = (square: number) => `${'abcdefgh'[column(square)]}${SIZE - row(square)}`;
export const squareOf = (name: string) => (SIZE - Number(name[1])) * SIZE + name.charCodeAt(0) - 97;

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

const REACH = Array.from({ length: SQUARES }, (_, square) =>
  JUMPS.map(([dc, dr]) => [column(square) + dc, row(square) + dr] as const)
    .filter(([c, r]) => c >= 0 && r >= 0 && c < SIZE && r < SIZE)
    .map(([c, r]) => r * SIZE + c),
);

/** Squares a knight can jump to that are not taken yet. */
export const jumps = (from: number, taken: ReadonlySet<number>) =>
  REACH[from]!.filter((square) => !taken.has(square));

/** The same squares, the one with the fewest ways out first. */
export const ranked = (from: number, taken: ReadonlySet<number>) =>
  jumps(from, taken)
    .map((square) => ({ square, ways: jumps(square, taken).length }))
    .sort((a, b) => a.ways - b.ways);

/** A tour of every square that is not taken, starting on `start`. Null if there is none in reach. */
export function solve(start: number, taken: ReadonlySet<number> = new Set()): number[] | null {
  const used = new Set(taken).add(start);
  const path = [start];
  const goal = SQUARES - taken.size;
  let tries = 60_000; // a full board needs far fewer, a hopeless one must end

  const go = (from: number): boolean => {
    if (path.length === goal) return true;
    if (tries-- <= 0) return false;
    for (const { square } of ranked(from, used)) {
      used.add(square);
      path.push(square);
      if (go(square)) return true;
      if (tries <= 0) return false;
      path.pop();
      used.delete(square);
    }
    return false;
  };
  return go(start) ? path : null;
}

/** The fewest knight jumps from one square to another, without the first square. */
export function shortest(from: number, to: number): number[] {
  const cameFrom = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (const square of queue) {
    if (square === to) break;
    for (const next of REACH[square]!) {
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, square);
      queue.push(next);
    }
  }
  const path: number[] = [];
  for (let square = to; square !== from; square = cameFrom.get(square)!) path.unshift(square);
  return path;
}
