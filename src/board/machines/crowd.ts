/** Census: six centres sort a crowd nobody labelled. */
import { C, cy, text, seg, disc, clamp, gauss, type Machine, type Pt } from './kit';

interface Person {
  x: number;
  y: number;
  /** The centre it belongs to. */
  m: number;
}

interface Centre {
  x: number;
  y: number;
  /** Where it is walking to. */
  tx: number;
  ty: number;
}

export function crowd(): Machine {
  let W = 1,
    H = 1,
    clock = 0,
    moved = 0;
  let pts: Person[] = [],
    mid: Centre[] = [];
  let held: Centre | null = null;
  const anyone = () => pts[(Math.random() * pts.length) | 0]!;
  const throwMid = () => {
    mid = Array.from({ length: 6 }, () => {
      const p = anyone();
      return { x: p.x, y: p.y, tx: p.x, ty: p.y };
    });
  };
  const people = () => {
    pts = [];
    const spots: Pt[] = [
      [0.18, 0.28],
      [0.42, 0.2],
      [0.72, 0.24],
      [0.26, 0.72],
      [0.56, 0.66],
      [0.84, 0.7],
    ];
    for (const [x, y] of spots)
      for (let i = 0; i < 26; i++)
        pts.push({
          x: clamp(x + gauss() * 0.05, 0.03, 0.97),
          y: clamp(y + gauss() * 0.07, 0.05, 0.95),
          m: 0,
        });
    throwMid();
  };
  people();
  const near = (p: Person) =>
    mid.reduce<Pt>(
      (b, m, i) => {
        const d = ((m.x - p.x) * W) ** 2 + ((m.y - p.y) * H) ** 2;
        return d < b[1] ? [i, d] : b;
      },
      [0, Infinity],
    )[0];
  return {
    cursor: 'pointer',
    size(w, h) {
      W = w;
      H = h;
    },
    step(dt) {
      clock += dt;
      mid.forEach((m) => {
        if (held !== m) {
          m.x += (m.tx - m.x) * Math.min(1, dt * 5);
          m.y += (m.ty - m.y) * Math.min(1, dt * 5);
        }
      });
      pts.forEach((p) => (p.m = near(p)));
      if (clock < 0.9 || held !== null) return;
      clock = 0;
      moved = 0;
      mid.forEach((m, i) => {
        const mine = pts.filter((p) => p.m === i);
        if (!mine.length) {
          const p = anyone();
          m.tx = p.x;
          m.ty = p.y;
          return;
        }
        const x = mine.reduce((n, p) => n + p.x, 0) / mine.length,
          y = mine.reduce((n, p) => n + p.y, 0) / mine.length;
        if (Math.hypot(x - m.tx, y - m.ty) > 0.002) moved++;
        m.tx = x;
        m.ty = y;
      });
    },
    draw(g) {
      pts.forEach((p) => {
        const m = mid[p.m]!;
        seg(g, p.x * W, p.y * H, m.x * W, m.y * H, cy(0.22));
      });
      pts.forEach((p) => disc(g, p.x * W, p.y * H, 3.5, C.ink));
      mid.forEach((m, i) => {
        const x = m.x * W,
          y = m.y * H;
        disc(g, x, y, 17, C.sand);
        text(g, String(pts.filter((p) => p.m === i).length), x, y + 1, {
          size: 13,
          color: C.navy,
          align: 'center',
          weight: 600,
        });
      });
    },
    down(x, y) {
      held = mid.find((m) => Math.hypot(m.x * W - x, m.y * H - y) < 26) ?? null;
      if (!held)
        for (let i = 0; i < 12; i++)
          pts.push({
            x: clamp(x / W + gauss() * 0.025, 0.02, 0.98),
            y: clamp(y / H + gauss() * 0.04, 0.03, 0.97),
            m: 0,
          });
      if (pts.length > 420) pts.splice(0, pts.length - 420);
      clock = 0;
    },
    move(x, y) {
      if (!held) return;
      held.x = held.tx = clamp(x / W, 0, 1);
      held.y = held.ty = clamp(y / H, 0, 1);
    },
    up() {
      held = null;
      clock = 0;
    },
    status: () =>
      moved
        ? 'Centres are walking to the middle of their group.'
        : 'Settled. Six groups, and nobody told it which.',
    buttons: [
      {
        label: 'Scatter the centres',
        run() {
          throwMid();
          clock = 0;
          moved = 6;
        },
      },
      { label: 'New crowd', run: people },
    ],
  };
}
