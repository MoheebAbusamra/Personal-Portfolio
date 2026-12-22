/** PPO: forty beginners balance a pole, the best teach the next forty. */
import { C, cy, sa, seg, disc, rand, gauss, type Machine } from './kit';

type Weights = readonly [number, number, number, number];

interface Cart {
  w: Weights;
  /** Place and speed of the cart, angle and turn of the pole. */
  x: number;
  v: number;
  a: number;
  o: number;
  alive: boolean;
  t: number;
}

export function balance(): Machine {
  const N = 40,
    KEEP = 6,
    LIMIT = 10;
  let W = 1,
    H = 1,
    time = 0,
    gen = 1,
    wind = 0,
    windDir = 1;
  let mean: Weights = [0, 0, 0, 0],
    spread: Weights = [1, 1, 1.6, 1.6];
  let crew: Cart[] = [],
    history: number[] = [];
  const each = (w: Weights, fn: (v: number, i: 0 | 1 | 2 | 3) => number): Weights => [
    fn(w[0], 0),
    fn(w[1], 1),
    fn(w[2], 2),
    fn(w[3], 3),
  ];
  const fresh = () => {
    crew = Array.from({ length: N }, () => ({
      w: each(mean, (m, i) => m + gauss() * spread[i]),
      x: 0,
      v: 0,
      a: rand(-0.12, 0.12),
      o: rand(-0.3, 0.3),
      alive: true,
      t: 0,
    }));
    time = 0;
  };
  const begin = () => {
    mean = [0, 0, 0, 0];
    spread = [1, 1, 1.6, 1.6];
    gen = 1;
    history = [];
    fresh();
  };
  const next = () => {
    const best = [...crew]
      .sort((p, q) => q.t - Math.abs(q.x) * 0.3 - (p.t - Math.abs(p.x) * 0.3))
      .slice(0, KEEP);
    history.push(crew.filter((c) => c.alive).length);
    mean = each(mean, (_, i) => best.reduce((n, b) => n + b.w[i], 0) / KEEP);
    spread = each(mean, (m, i) => Math.sqrt(best.reduce((n, b) => n + (b.w[i] - m) ** 2, 0) / KEEP) + 0.12);
    gen++;
    fresh();
  };
  begin();
  /* The same cart and pole equations as the classic control task. */
  const physics = (c: Cart, dt: number) => {
    const f =
      10 * Math.tanh(c.w[0] * c.x + c.w[1] * c.v + c.w[2] * c.a * 4 + c.w[3] * c.o) + wind * windDir * 7;
    const sn = Math.sin(c.a),
      cs = Math.cos(c.a);
    const tmp = (f + 0.05 * c.o * c.o * sn) / 1.1;
    const oa = (9.8 * sn - cs * tmp) / (0.5 * (4 / 3 - (0.1 * cs * cs) / 1.1));
    const xa = tmp - (0.05 * oa * cs) / 1.1;
    c.x += dt * c.v;
    c.v += dt * xa;
    c.a += dt * c.o;
    c.o += dt * oa;
    c.t += dt;
    if (Math.abs(c.x) > 2.4 || Math.abs(c.a) > 0.6) c.alive = false;
  };
  const push = (dir: number) => {
    wind = 1;
    windDir = dir;
  };
  return {
    cursor: 'pointer',
    size(w, h) {
      W = w;
      H = h;
    },
    step(dt) {
      for (let i = 0; i < 2; i++) {
        crew.forEach((c) => c.alive && physics(c, Math.min(dt, 0.02)));
        time += Math.min(dt, 0.02);
      }
      wind = Math.max(0, wind - dt * 2.2);
      if (time > LIMIT || !crew.some((c) => c.alive)) next();
    },
    draw(g) {
      const ground = H * 0.66,
        u = Math.min(W / 5.4, H / 3.2),
        X = (x: number) => W / 2 + x * u;
      seg(g, X(-2.4), ground, X(2.4), ground, cy(0.8), 2);
      for (const e of [-2.4, 2.4]) seg(g, X(e), ground - 12, X(e), ground + 12, C.cyan, 2);
      const alive = crew.filter((c) => c.alive);
      const lead = alive.reduce<Cart | null>(
        (b, c) => (!b || Math.abs(c.a) + Math.abs(c.x) * 0.1 < Math.abs(b.a) + Math.abs(b.x) * 0.1 ? c : b),
        null,
      );
      const cart = (c: Cart, color: string, w: number) => {
        const x = X(c.x),
          L = u * 1.15;
        g.strokeStyle = color;
        g.lineWidth = w;
        g.strokeRect(x - u * 0.22, ground - u * 0.2, u * 0.44, u * 0.2);
        seg(
          g,
          x,
          ground - u * 0.2,
          x + Math.sin(c.a) * L,
          ground - u * 0.2 - Math.cos(c.a) * L,
          color,
          w * 1.6,
        );
      };
      alive.forEach((c) => c !== lead && cart(c, cy(0.28), 1));
      if (lead) {
        cart(lead, C.sand, 2);
        disc(
          g,
          X(lead.x) + Math.sin(lead.a) * u * 1.15,
          ground - u * 0.2 - Math.cos(lead.a) * u * 1.15,
          u * 0.07,
          C.sand,
        );
      }
      if (wind > 0)
        for (let i = 0; i < 4; i++) {
          const y = ground - u * (0.35 + i * 0.28),
            x = W / 2 - windDir * u * (1.6 - (1 - wind) * 2.4);
          seg(g, x, y, x + windDir * u * 0.5, y, sa(wind), 2);
        }
      /* one bar per generation: how many were still standing */
      const bw = Math.min(26, (W * 0.8) / 14),
        base = H - 16,
        top = Math.min(64, H * 0.16),
        shown = history.slice(-12);
      shown.forEach((n, i) => {
        const x = W / 2 - (shown.length * bw) / 2 + i * bw;
        g.fillStyle = i === shown.length - 1 ? C.sand : cy(0.5);
        g.fillRect(x + 2, base - (n / N) * top - 1, bw - 4, (n / N) * top + 1);
      });
    },
    down(x) {
      push(x < W / 2 ? 1 : -1);
    },
    status: () => `Generation ${gen}. ${crew.filter((c) => c.alive).length} of ${N} standing.`,
    buttons: [
      { label: 'Push them', run: () => push(Math.random() < 0.5 ? 1 : -1) },
      { label: 'Forget everything', run: begin },
    ],
  };
}
