/**
 * The chessboard in the hub: three times mate in one. A shot picks a light
 * piece, the next one picks its square. Pieces are chosen with the pointer
 * itself, so it does not matter what stands in between.
 */
import { foes, pickers, setTip, type Foe } from '../combat';
import { explode, PAINT, spawnBurst, spawnRing } from '../fx';
import { kick, mode, player } from '../play';
import { sound } from '../sound';
import { BOARD, squareX, squareZ } from './layout';
import { isMate, legal, move, PUZZLES, read, type Board } from './mate';

/** Before the first puzzle and after the last one all the pieces stand there. */
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const SLIDE = 0.55;
const TOPPLED = 1.5;

export interface Man {
  piece: string;
  square: number;
  x: number;
  y: number;
  z: number;
  /** Where it slides from, and how far it is, 0 to 1. */
  from: number;
  slid: number;
  /** Grows in after its turn comes. */
  size: number;
  wait: number;
  /** Leaves the board. */
  gone: boolean;
  /** Seconds since a car knocked it over, and the way it fell. */
  down: number;
  dx: number;
  dz: number;
}

export const chess = {
  stage: 'off' as 'off' | 'show' | 'play' | 'moving' | 'wrong' | 'mate',
  puzzle: 0,
  board: read(START),
  men: [] as Man[],
  selected: null as number | null,
  /** The squares the selected piece may go to. */
  options: [] as number[],
  timer: 0,
  /** Where the last move went, to take it back. */
  last: null as { from: number; to: number; before: Board } | null,
  /** The hint shows once for each visit to the board. */
  told: false,
};

/** Bodies for the pieces, so the robot walks around them and the car bowls them over. */
const bodies = Array.from({ length: 32 }, (_, i): Foe => {
  return {
    x: 0,
    y: 0.8,
    z: 0,
    radius: 0.36,
    alive: false,
    awake: false,
    through: true,
    hit: ({ kind, dx, dz }) => {
      const man = chess.men[i];
      if (!man || (kind !== 'ram' && kind !== 'shock')) return 'dodged';
      Object.assign(man, { down: 0.001, dx, dz });
      sound.wood();
      return 'hit';
    },
  };
});

export function openBoard() {
  for (const b of bodies) foes.add(b);
  pickers.add(pick);
  return () => {
    for (const b of bodies) foes.delete(b);
    pickers.delete(pick);
    Object.assign(chess, { stage: 'off', men: [], puzzle: 0 });
  };
}

function setUp(position: string) {
  chess.board = read(position);
  chess.selected = null;
  chess.options = [];
  chess.last = null;
  chess.men = chess.board.flatMap((piece, square) => {
    if (piece === ' ') return [];
    const at = { x: squareX(square), y: 0, z: squareZ(square) };
    const wait = 0.2 + (square % 8) * 0.04 + Math.abs(3.5 - (square >> 3)) * 0.07;
    return [
      { piece, square, ...at, from: square, slid: 1, size: 0, wait, gone: false, down: 0, dx: 0, dz: 0 },
    ];
  });
}

export function showAll() {
  setUp(START);
  chess.stage = 'show';
}

export function startPuzzle(n: number) {
  chess.puzzle = n % PUZZLES.length;
  setUp(PUZZLES[chess.puzzle]!.position);
  chess.stage = 'play';
  chess.told = false;
}

const isLight = (piece: string) => piece !== ' ' && piece === piece.toUpperCase();
const manOn = (square: number) => chess.men.find((m) => m.square === square && !m.gone);

/** The piece or the square under the pointer. */
function pick(ray: {
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
}) {
  if (chess.stage !== 'play' && chess.stage !== 'show') return null;
  if (Math.hypot(player.x - BOARD.x, player.z - BOARD.z) > 20) return null;
  const { origin: o, direction: d } = ray;
  let best = 0.62;
  let found: { square: number; y: number } | null = null;
  const look = (square: number, heights: readonly number[]) => {
    for (const y of heights) {
      const ox = squareX(square) - o.x;
      const oy = y - o.y;
      const oz = squareZ(square) - o.z;
      const along = ox * d.x + oy * d.y + oz * d.z;
      const off = Math.hypot(ox - d.x * along, oy - d.y * along, oz - d.z * along);
      if (off < best) [best, found] = [off, { square, y }];
    }
  };
  // the goal of a move counts first, then the pieces
  for (const square of chess.options) look(square, manOn(square) ? [0.1, 0.8] : [0.1]);
  if (!found) for (const m of chess.men) if (isLight(m.piece)) look(m.square, [0.2, 0.8, 1.4]);
  if (!found) return null;
  const { square, y } = found as { square: number; y: number };
  return { x: squareX(square), y: Math.max(y, 0.2), z: squareZ(square), hit: () => choose(square) };
}

function choose(square: number) {
  if (chess.stage === 'show') {
    startPuzzle(0);
    return;
  }
  if (chess.selected !== null && chess.options.includes(square)) {
    play(chess.selected, square);
    return;
  }
  const same = chess.selected === square;
  chess.selected = same ? null : square;
  chess.options = same ? [] : legal(chess.board, square);
  sound.wood();
}

function slide(from: number, to: number) {
  const man = manOn(from);
  const taken = manOn(to);
  if (taken) {
    taken.gone = true;
    spawnBurst({ x: taken.x, y: 0.8, z: taken.z }, 20, 6, { color: PAINT.navy, size: 0.16 });
  }
  if (man) Object.assign(man, { square: to, from, slid: 0 });
}

function play(from: number, to: number) {
  chess.last = { from, to, before: chess.board };
  chess.selected = null;
  chess.options = [];
  slide(from, to);
  chess.board = move(chess.board, from, to);
  chess.stage = 'moving';
  chess.timer = SLIDE + 0.1;
}

function arrived() {
  sound.wood();
  if (!isMate(chess.board, false)) {
    chess.stage = 'wrong';
    chess.timer = 1.1;
    setTip('Not mate yet, the king still has a way out. Try another move.');
    return;
  }
  chess.stage = 'mate';
  chess.timer = 3.4;
  setTip(PUZZLES[chess.puzzle]!.solved);
  const king = chess.men.find((m) => m.piece === 'k');
  if (king) {
    Object.assign(king, { down: 0.001, dx: 0.5, dz: -0.87 });
    explode({ x: king.x, y: 0.8, z: king.z }, 0.7);
    spawnRing(king.x, king.z, 5, 0.7);
  }
  kick(0.4);
  sound.deliver(true);
}

/** Once a frame, in game time. */
export function tickChess(dt: number) {
  if (chess.stage === 'off') return;
  for (const m of chess.men) {
    m.wait -= dt;
    if (m.wait <= 0) m.size = Math.min(1, m.size + dt * 3.2);
    m.slid = Math.min(1, m.slid + dt / SLIDE);
    const k = m.slid * m.slid * (3 - 2 * m.slid);
    m.x = squareX(m.from) + (squareX(m.square) - squareX(m.from)) * k;
    m.z = squareZ(m.from) + (squareZ(m.square) - squareZ(m.from)) * k;
    // a knight jumps, the others are lifted a little
    const lift = Math.sin(Math.PI * m.slid) * (m.piece.toLowerCase() === 'n' ? 1.9 : 0.25);
    m.y = m.slid < 1 ? lift : chess.selected === m.square ? 0.3 : 0;
    if (m.down > 0) {
      m.down += dt;
      // a lost king stays down
      if (m.down > TOPPLED && !(m.piece === 'k' && chess.stage === 'mate')) m.down = 0;
    }
  }
  bodies.forEach((b, i) => {
    const m = chess.men[i];
    b.alive = m !== undefined && !m.gone && m.size > 0.6 && m.down === 0 && m.y < 0.5;
    if (m) [b.x, b.z] = [m.x, m.z];
  });

  const near = Math.hypot(player.x - BOARD.x, player.z - BOARD.z) < 9;
  // far enough back to see the whole board
  if (near) mode.wide = true;
  if (!near && Math.hypot(player.x - BOARD.x, player.z - BOARD.z) > 13) chess.told = false;
  if (chess.stage === 'play' && near && !chess.told) {
    chess.told = true;
    setTip(PUZZLES[chess.puzzle]!.hint);
  }

  chess.timer -= dt;
  if (chess.timer > 0) return;
  if (chess.stage === 'moving') arrived();
  else if (chess.stage === 'wrong' && chess.last) {
    const { from, to, before } = chess.last;
    slide(to, from);
    // whoever was taken stands up again
    const back = chess.men.find((m) => m.gone && m.square === to);
    if (back) Object.assign(back, { gone: false, size: 0, wait: 0.3 });
    chess.board = before;
    chess.last = null;
    chess.stage = 'play';
  } else if (chess.stage === 'mate') {
    if (chess.puzzle + 1 < PUZZLES.length) startPuzzle(chess.puzzle + 1);
    else {
      showAll();
      setTip('All three solved. Shoot a light piece to play them again.');
    }
  }
}
