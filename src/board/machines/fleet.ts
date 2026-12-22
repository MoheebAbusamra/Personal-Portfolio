/** Factory fleet: two robots, A*, walls you draw. */
import { C, cy, sa, line, seg, disc, clamp, lerp, type Machine, type Pt } from './kit';

interface Bot {
  x: number;
  y: number;
  /** Where it was a tick ago, to draw it in between. */
  px: number;
  py: number;
  color: string;
  goal: Pt;
  /** Null when there is no way through. */
  path: Pt[] | null;
  /** Cells the search looked at, for the glow. */
  seen: number[];
  flash: number;
  stuck: number;
}
/** A cell and the tick it is reached on. */
type Node = readonly [number, number, number];
const STEPS: readonly Pt[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const STAY: Pt = [0, 0];

export function fleet(): Machine {
  let cols = 0,
    rows = 0,
    s = 1,
    ox = 0,
    oy = 0,
    tick = 0,
    trips = 0;
  let wall = new Uint8Array();
  let brush: 0 | 1 | null = null;
  const makeBot = (color: string): Bot => ({
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    color,
    goal: [0, 0],
    path: [],
    seen: [],
    flash: 0,
    stuck: 0,
  });
  let bots: [Bot, Bot] = [makeBot(C.sand), makeBot(C.cyan)];
  const id = (x: number, y: number) => y * cols + x;
  const open = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && !wall[id(x, y)];
  const freeCell = (): Pt => {
    for (let i = 0; i < 400; i++) {
      const x = (Math.random() * cols) | 0,
        y = (Math.random() * rows) | 0;
      if (open(x, y) && !bots.some((b) => (b.x === x && b.y === y) || (b.goal[0] === x && b.goal[1] === y)))
        return [x, y];
    }
    return [0, 0];
  };
  /* A* over cell and time. `busy` says where the other robot will be, so this one can wait or go around. */
  function plan(b: Bot, busy: ((t: number) => Pt) | null): Pt[] | null {
    const [gx, gy] = b.goal,
      T = 70;
    const h = (x: number, y: number) => Math.abs(x - gx) + Math.abs(y - gy);
    const layers = busy ? T : 1;
    const key = (x: number, y: number, t: number) => id(x, y) + cols * rows * (busy ? Math.min(t, T - 1) : 0);
    const cost = new Int32Array(cols * rows * layers).fill(-1);
    const from = new Map<number, Node>(),
      buckets: Node[][] = [],
      seen: number[] = [];
    const push = (f: number, n: Node) => (buckets[f] ??= []).push(n);
    cost[key(b.x, b.y, 0)] = 0;
    push(h(b.x, b.y), [b.x, b.y, 0]);
    for (let f = 0; f < 600; f++) {
      const list = buckets[f];
      for (let node = list?.pop(); node; node = list?.pop()) {
        const [x, y, t] = node,
          k = key(x, y, t);
        if (cost[k] !== t) continue;
        seen.push(id(x, y));
        if (x === gx && y === gy) {
          const path: Pt[] = [];
          for (let n: Node | undefined = node; n; n = from.get(key(...n))) path.push([n[0], n[1]]);
          b.seen = seen;
          return path.reverse().slice(1);
        }
        if (busy && t >= T - 1) continue;
        for (const [dx, dy] of busy ? [...STEPS, STAY] : STEPS) {
          const nx = x + dx,
            ny = y + dy,
            nt = t + 1;
          if (!open(nx, ny)) continue;
          if (busy) {
            const now = busy(nt),
              was = busy(t);
            if (now[0] === nx && now[1] === ny) continue;
            if (now[0] === x && now[1] === y && was[0] === nx && was[1] === ny) continue;
          }
          const nk = key(nx, ny, nt);
          const known = cost[nk]!;
          if (known !== -1 && known <= nt) continue;
          cost[nk] = nt;
          from.set(nk, [x, y, t]);
          push(nt + h(nx, ny), [nx, ny, nt]);
        }
      }
    }
    b.seen = seen;
    return null;
  }
  function replan() {
    const [a, b] = bots;
    a.path = plan(a, null);
    const at = (t: number): Pt => a.path?.[Math.min(t, a.path.length) - 1] ?? [a.x, a.y];
    b.path = plan(b, at);
    a.flash = b.flash = 1;
  }
  function shelves() {
    wall.fill(0);
    for (let y = 2; y < rows - 2; y += 3)
      for (let x = 3; x < cols - 3; x++) if (x % 7 !== 0) wall[id(x, y)] = 1;
  }
  function reset(w: number, h: number) {
    s = Math.max(18, Math.min(w / 14, h / 9, 42));
    cols = Math.floor(w / s);
    rows = Math.floor(h / s);
    ox = (w - cols * s) / 2;
    oy = (h - rows * s) / 2;
    wall = new Uint8Array(cols * rows);
    shelves();
    bots = [makeBot(C.sand), makeBot(C.cyan)];
    const [a, b] = bots;
    a.x = a.px = a.y = a.py = 1;
    b.x = b.px = cols - 2;
    b.y = b.py = rows - 1;
    bots.forEach((b) => (b.goal = freeCell()));
    replan();
  }
  const cellAt = (x: number, y: number): Pt => [Math.floor((x - ox) / s), Math.floor((y - oy) / s)];
  function paint(x: number, y: number) {
    if (brush === null) return;
    const [cx, cyy] = cellAt(x, y);
    if (cx < 0 || cyy < 0 || cx >= cols || cyy >= rows) return;
    if (
      bots.some(
        (b) =>
          (b.x === cx && b.y === cyy) ||
          (b.px === cx && b.py === cyy) ||
          (b.goal[0] === cx && b.goal[1] === cyy),
      )
    )
      return;
    if (wall[id(cx, cyy)] !== brush) {
      wall[id(cx, cyy)] = brush;
      replan();
    }
  }
  return {
    cursor: 'crosshair',
    size: reset,
    step(dt) {
      tick += dt / 0.2;
      bots.forEach((b) => (b.flash = Math.max(0, b.flash - dt * 0.9)));
      if (tick < 1) return;
      tick = 0;
      bots.forEach((b) => {
        b.px = b.x;
        b.py = b.y;
      });
      const [a, b] = bots;
      const next = (r: Bot): Pt => r.path?.[0] ?? [r.x, r.y];
      const na = next(a),
        nb = next(b);
      const bGo = !(nb[0] === a.x && nb[1] === a.y && na[0] === a.x && na[1] === a.y);
      if (bGo && b.path?.length) {
        [b.x, b.y] = nb;
        b.path.shift();
      }
      if (a.path?.length && !(na[0] === b.x && na[1] === b.y)) {
        [a.x, a.y] = na;
        a.path.shift();
        a.stuck = 0;
      } else a.stuck++;
      let again = a.stuck > 0 || !b.path;
      for (const r of bots)
        if (r.x === r.goal[0] && r.y === r.goal[1]) {
          trips++;
          r.goal = freeCell();
          again = true;
        }
      if (a.stuck > 8) {
        a.goal = freeCell();
        a.stuck = 0;
        again = true;
      }
      if (again) {
        const flash = [a.flash, b.flash] as const;
        replan();
        if (a.stuck) [a.flash, b.flash] = flash;
      }
    },
    draw(g) {
      const X = (x: number) => ox + x * s,
        Y = (y: number) => oy + y * s;
      g.strokeStyle = cy(0.1);
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x <= cols; x++) {
        g.moveTo(X(x), oy);
        g.lineTo(X(x), Y(rows));
      }
      for (let y = 0; y <= rows; y++) {
        g.moveTo(ox, Y(y));
        g.lineTo(X(cols), Y(y));
      }
      g.stroke();
      for (const b of bots) {
        if (b.flash <= 0) continue;
        g.fillStyle = b.color === C.sand ? sa(b.flash * 0.16) : cy(b.flash * 0.16);
        for (const k of new Set(b.seen)) g.fillRect(X(k % cols) + 1, Y((k / cols) | 0) + 1, s - 2, s - 2);
      }
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
          if (wall[id(x, y)]) {
            g.fillStyle = C.fill;
            g.fillRect(X(x) + 1, Y(y) + 1, s - 2, s - 2);
            g.strokeStyle = cy(0.75);
            g.strokeRect(X(x) + 1.5, Y(y) + 1.5, s - 3, s - 3);
          }
      const e = clamp(tick, 0, 1);
      for (const b of bots) {
        const bx = X(lerp(b.px, b.x, e) + 0.5),
          by = Y(lerp(b.py, b.y, e) + 0.5);
        if (b.path?.length) {
          g.setLineDash([5, 5]);
          line(g, [[bx, by], ...b.path.map(([x, y]): Pt => [X(x + 0.5), Y(y + 0.5)])], b.color, 2);
          g.setLineDash([]);
        }
        const [tx, ty] = b.goal;
        g.strokeStyle = b.color;
        g.lineWidth = 2;
        g.strokeRect(X(tx) + s * 0.2, Y(ty) + s * 0.2, s * 0.6, s * 0.6);
        seg(g, X(tx) + s * 0.2, Y(ty) + s * 0.2, X(tx) + s * 0.8, Y(ty) + s * 0.8, b.color);
        seg(g, X(tx) + s * 0.8, Y(ty) + s * 0.2, X(tx) + s * 0.2, Y(ty) + s * 0.8, b.color);
        disc(g, bx, by, s * 0.4, b.color);
        const n = b.path?.[0] ?? [b.x + 1, b.y],
          a = Math.atan2(n[1] - b.y, n[0] - b.x);
        disc(g, bx + Math.cos(a) * s * 0.18, by + Math.sin(a) * s * 0.18, s * 0.11, C.navy);
      }
    },
    down(x, y) {
      const [cx, cyy] = cellAt(x, y);
      if (cx < 0 || cyy < 0 || cx >= cols || cyy >= rows) return;
      brush = wall[id(cx, cyy)] ? 0 : 1;
      paint(x, y);
    },
    move: paint,
    up() {
      brush = null;
    },
    status: () => (bots.some((b) => !b.path) ? 'No way through. Erase a wall.' : `${trips} deliveries`),
    buttons: [
      {
        label: 'Clear walls',
        run() {
          wall.fill(0);
          replan();
        },
      },
      {
        label: 'Put shelves back',
        run() {
          shelves();
          bots.forEach((b) => {
            wall[id(b.x, b.y)] = 0;
            wall[id(b.goal[0], b.goal[1])] = 0;
          });
          replan();
        },
      },
    ],
  };
}
