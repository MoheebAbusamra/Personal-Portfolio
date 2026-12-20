/**
 * Just enough chess for "mate in one": where a piece may go, and if the king is
 * lost. No castling, no en passant and no promotion, the positions need none.
 */

/** 64 squares from a1 to h8. Capitals are white, small letters black, as in FEN. */
export type Board = readonly string[];

export interface Puzzle {
  /** The pieces part of a FEN. White moves, and exactly one move mates. */
  position: string;
  hint: string;
  solved: string;
}

/** Each one was checked with a chess engine: a single move mates. */
export const PUZZLES: readonly Puzzle[] = [
  {
    position: '6k1/5ppp/8/8/8/8/5PPP/3R2K1',
    hint: 'White mates in one move. Shoot a light piece, then its square.',
    solved: 'Mate. The king’s own pawns locked it in.',
  },
  {
    position: '6rk/6pp/8/6N1/8/8/5PPP/6K1',
    hint: 'White mates in one again. Only one piece can jump.',
    solved: 'Smothered mate. The king had no square left.',
  },
  {
    position: '7k/1R6/5N2/8/8/8/5PPP/6K1',
    hint: 'White mates in one. Two pieces work together here.',
    solved: 'Mate. The knight guards the rook and the last free square.',
  },
];

export function read(position: string): Board {
  const rows = position.split('/').map((row) => row.replace(/\d/g, (n) => ' '.repeat(Number(n))));
  return rows.reverse().join('').split('');
}

const isWhite = (piece: string) => piece !== ' ' && piece === piece.toUpperCase();
const enemies = (a: string, b: string) => b !== ' ' && isWhite(a) !== isWhite(b);

const STRAIGHT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const DIAGONAL = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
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

/** Everywhere a piece can go, without asking if its own king is safe. */
function reach(board: Board, from: number): number[] {
  const piece = board[from]!;
  const file = from % 8;
  const rank = from >> 3;
  const out: number[] = [];
  /** Adds a square if it may be entered, and says if the way goes on behind it. */
  const step = (f: number, r: number) => {
    if (f < 0 || f > 7 || r < 0 || r > 7) return false;
    const there = board[r * 8 + f]!;
    if (there === ' ' || enemies(piece, there)) out.push(r * 8 + f);
    return there === ' ';
  };
  const slide = (ways: readonly (readonly [number, number])[], far = 7) => {
    for (const [df, dr] of ways) for (let k = 1; k <= far && step(file + df * k, rank + dr * k); k++);
  };
  switch (piece.toLowerCase()) {
    case 'r':
      slide(STRAIGHT);
      break;
    case 'b':
      slide(DIAGONAL);
      break;
    case 'q':
      slide([...STRAIGHT, ...DIAGONAL]);
      break;
    case 'k':
      slide([...STRAIGHT, ...DIAGONAL], 1);
      break;
    case 'n':
      slide(JUMPS, 1);
      break;
    case 'p': {
      const up = isWhite(piece) ? 1 : -1;
      const ahead = from + up * 8;
      if (board[ahead] === ' ') {
        out.push(ahead);
        if (rank === (up > 0 ? 1 : 6) && board[ahead + up * 8] === ' ') out.push(ahead + up * 8);
      }
      for (const side of [-1, 1]) {
        const at = ahead + side;
        if (file + side >= 0 && file + side <= 7 && enemies(piece, board[at] ?? ' ')) out.push(at);
      }
    }
  }
  return out;
}

export function move(board: Board, from: number, to: number): Board {
  const next = [...board];
  next[to] = next[from]!;
  next[from] = ' ';
  return next;
}

export function inCheck(board: Board, white: boolean): boolean {
  const king = board.indexOf(white ? 'K' : 'k');
  return board.some((p, i) => p !== ' ' && isWhite(p) !== white && reach(board, i).includes(king));
}

export function legal(board: Board, from: number): number[] {
  const white = isWhite(board[from]!);
  return reach(board, from).filter((to) => !inCheck(move(board, from, to), white));
}

export function isMate(board: Board, white: boolean): boolean {
  return (
    inCheck(board, white) &&
    board.every((p, i) => p === ' ' || isWhite(p) !== white || !legal(board, i).length)
  );
}
