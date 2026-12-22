/** Football: play the 6, find the open player. */
import { C, cy, sa, COND, text, seg, disc, clamp, lerp, type Machine, type Pt } from './kit';

interface Spot {
  x: number;
  y: number;
}

interface Ball extends Spot {
  /** The player who has it, and the one it is on its way to. */
  at: number;
  to: number | null;
  /** Where the pass started and how far along it is. */
  fx: number;
  fy: number;
  t: number;
}

const SPOTS: readonly Pt[] = [
  [0.5, 0.52],
  [0.16, 0.3],
  [0.38, 0.12],
  [0.7, 0.14],
  [0.88, 0.42],
  [0.74, 0.86],
  [0.24, 0.84],
];
const kickOff = (): Ball => ({ at: 0, to: null, x: 0.5, y: 0.52, fx: 0.5, fy: 0.52, t: 0 });

export function rondo(): Machine {
  let W = 1,
    H = 1,
    passes = 0,
    best = 0,
    out = 0;
  const us = SPOTS.map(([x, y]) => ({ x, y }));
  let them: Spot[] = [],
    ball = kickOff();
  const begin = () => {
    them = [
      { x: 0.36, y: 0.4 },
      { x: 0.62, y: 0.36 },
    ];
    ball = kickOff();
    passes = 0;
    out = 0;
  };
  begin();
  const pass = (i: number) => {
    if (ball.to === null && i !== ball.at && !out) {
      ball.to = i;
      ball.t = 0;
      ball.fx = ball.x;
      ball.fy = ball.y;
    }
  };
  /* how close the nearest opponent is to a pass */
  const gap = (i: number) => {
    const a = us[ball.at]!,
      b = us[i]!,
      dx = (b.x - a.x) * W,
      dy = (b.y - a.y) * H,
      l2 = dx * dx + dy * dy;
    return Math.min(
      ...them.map((d) => {
        const t = clamp(((d.x - a.x) * W * dx + (d.y - a.y) * H * dy) / l2, 0, 1);
        return Math.hypot(a.x * W + dx * t - d.x * W, a.y * H + dy * t - d.y * H);
      }),
    );
  };
  const u = () => Math.min(W, H);
  return {
    cursor: 'pointer',
    size(w, h) {
      W = w;
      H = h;
    },
    step(dt) {
      if (out) {
        out -= dt;
        if (out <= 0) begin();
        return;
      }
      if (!passes && ball.to === null) return; /* they wait for the first pass */
      const speed = (0.17 + Math.min(0.16, passes * 0.008)) * u();
      them.forEach((d, i) => {
        const goal = i ? ball : us[ball.to ?? ball.at]!,
          tx = i ? lerp(ball.x, 0.5, 0.45) : goal.x,
          ty = i ? lerp(ball.y, 0.5, 0.45) : goal.y;
        const dx = (tx - d.x) * W,
          dy = (ty - d.y) * H,
          l = Math.hypot(dx, dy) || 1,
          v = Math.min(l, speed * dt * (i ? 0.8 : 1));
        d.x += ((dx / l) * v) / W;
        d.y += ((dy / l) * v) / H;
      });
      if (ball.to !== null) {
        const b = us[ball.to]!,
          l = Math.hypot((b.x - ball.fx) * W, (b.y - ball.fy) * H);
        ball.t += (dt * u() * 1.25) / l;
        const t = Math.min(1, ball.t);
        ball.x = lerp(ball.fx, b.x, t);
        ball.y = lerp(ball.fy, b.y, t);
        if (ball.t >= 1) {
          ball.at = ball.to;
          ball.to = null;
          passes++;
          best = Math.max(best, passes);
        }
      }
      if (them.some((d) => Math.hypot((d.x - ball.x) * W, (d.y - ball.y) * H) < u() * 0.045)) out = 1.3;
    },
    draw(g) {
      g.strokeStyle = cy(0.35);
      g.lineWidth = 1.5;
      g.strokeRect(8, 8, W - 16, H - 16);
      seg(g, 8, H / 2, W - 8, H / 2, cy(0.35), 1.5);
      disc(g, W / 2, H / 2, u() * 0.18, null, cy(0.35));
      const r = clamp(u() * 0.045, 13, 24);
      const from = us[ball.at]!;
      if (ball.to === null && !out)
        us.forEach((p, i) => {
          if (i !== ball.at) {
            const ok = gap(i) > u() * 0.09;
            g.setLineDash(ok ? [] : [3, 7]);
            seg(g, from.x * W, from.y * H, p.x * W, p.y * H, ok ? sa(0.55) : cy(0.25), ok ? 2 : 1);
            g.setLineDash([]);
          }
        });
      us.forEach((p, i) => {
        disc(g, p.x * W, p.y * H, r, i ? C.navy : C.sand, C.sand);
        if (!i) text(g, '6', p.x * W, p.y * H + 1, { align: 'center', color: C.navy, size: r, weight: 600 });
      });
      them.forEach((d) => {
        const x = d.x * W,
          y = d.y * H,
          k = r * 0.7;
        seg(g, x - k, y - k, x + k, y + k, C.cyan, 4);
        seg(g, x + k, y - k, x - k, y + k, C.cyan, 4);
      });
      disc(g, ball.x * W + r * 0.8, ball.y * H + r * 0.6, r * 0.38, C.ink, C.navy);
      if (out)
        text(g, 'Lost it', W / 2, H / 2, {
          align: 'center',
          size: 34,
          font: COND,
          weight: 700,
          color: C.sand,
        });
    },
    down(x, y) {
      const far = us.map((p) => Math.hypot(p.x * W - x, p.y * H - y)),
        d = Math.min(...far);
      if (d < 60) pass(far.indexOf(d));
    },
    status: () => `${passes} passes in a row. Best ${best}. Solid lines are safe right now.`,
    buttons: [
      {
        label: 'Pass to the safest player',
        run() {
          const safest = us
            .map((_, i) => i)
            .filter((i) => i !== ball.at)
            .sort((a, b) => gap(b) - gap(a))[0];
          if (safest !== undefined) pass(safest);
        },
      },
    ],
  };
}
