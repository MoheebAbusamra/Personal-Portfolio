/** Delivery time: small trees stack up to follow a line you draw. */
import { C, cy, line, seg, disc, clamp, lerp, rand, type Machine, type Pt } from './kit';

export function boost(): Machine {
  const N = 64;
  let W = 1,
    H = 1,
    trees = 0,
    clock = 0,
    drawing = false;
  /* the drawn line, what the trees say, and the best straight line */
  let y: number[] = [],
    fit: number[] = [],
    straight: number[] = [];
  let last: Pt | null = null;
  const plot = () => ({ l: 16, r: W - 16, t: 16, b: H - 64 });
  const fitStraight = () => {
    let sx = 0,
      sy = 0,
      sxy = 0,
      sxx = 0;
    y.forEach((v, i) => {
      sx += i;
      sy += v;
      sxy += i * v;
      sxx += i * i;
    });
    const b = (N * sxy - sx * sy) / (N * sxx - sx * sx),
      a = (sy - b * sx) / N;
    straight = y.map((_, i) => a + b * i);
  };
  const restart = () => {
    const m = y.reduce((p, q) => p + q, 0) / N;
    fit = new Array<number>(N).fill(m);
    trees = 0;
    clock = 0;
    fitStraight();
  };
  const preset = () => {
    y = Array.from({ length: N }, (_, i) => {
      const t = i / N;
      return (t < 0.2 ? 0.2 : t < 0.42 ? 0.38 : t < 0.55 ? 0.72 : t < 0.8 ? 0.55 : 0.86) + rand(-0.03, 0.03);
    });
    restart();
  };
  /* the split that lowers squared error the most, on one stretch of the line */
  const split = (res: number[], a: number, b: number) => {
    let total = 0;
    for (let i = a; i < b; i++) total += res[i]!;
    let left = 0,
      best = -1,
      cut = a + 1,
      lv = 0,
      rv = 0;
    for (let i = a + 1; i < b; i++) {
      left += res[i - 1]!;
      const nl = i - a,
        nr = b - i,
        right = total - left,
        gain = (left * left) / nl + (right * right) / nr;
      if (gain > best) {
        best = gain;
        cut = i;
        lv = left / nl;
        rv = right / nr;
      }
    }
    return b - a < 2 ? { cut: b, lv: total / Math.max(1, b - a), rv: 0 } : { cut, lv, rv };
  };
  const addTree = () => {
    const res = y.map((v, i) => v - fit[i]!),
      root = split(res, 0, N);
    for (const [a, b] of [
      [0, root.cut],
      [root.cut, N],
    ] as const) {
      if (b <= a) continue;
      const s = split(res, a, b);
      for (let i = a; i < b; i++) fit[i]! += 0.35 * (i < s.cut ? s.lv : s.rv);
    }
    trees++;
  };
  const rmse = (p: number[]) => Math.sqrt(p.reduce((n, v, i) => n + (v - y[i]!) ** 2, 0) / N);
  preset();
  const put = (px: number, py: number) => {
    const { l, r, t, b } = plot();
    const i = clamp(Math.round(((px - l) / (r - l)) * (N - 1)), 0, N - 1),
      v = clamp((b - py) / (b - t), 0.02, 0.98);
    if (last) {
      const [j, u] = last,
        n = Math.max(1, Math.abs(i - j));
      for (let k = 0; k <= n; k++) y[Math.round(lerp(j, i, k / n))] = lerp(u, v, k / n);
    } else y[i] = v;
    last = [i, v];
    restart();
  };
  return {
    cursor: 'crosshair',
    size(w, h) {
      W = w;
      H = h;
    },
    step(dt) {
      if (drawing) return;
      clock += dt;
      if (trees < 60 && clock > (trees < 6 ? 0.45 : 0.12)) {
        clock = 0;
        addTree();
      }
    },
    draw(g) {
      const { l, r, t, b } = plot(),
        X = (i: number) => l + (i / (N - 1)) * (r - l),
        Y = (v: number) => b - v * (b - t);
      for (let i = 0; i <= 8; i++) seg(g, lerp(l, r, i / 8), t, lerp(l, r, i / 8), b, cy(0.1));
      seg(g, l, b, r, b, cy(0.6));
      for (let i = 0; i < N; i++) seg(g, X(i), Y(y[i]!), X(i), Y(fit[i]!), cy(0.35));
      g.setLineDash([6, 6]);
      line(
        g,
        straight.map((v, i): Pt => [X(i), Y(v)]),
        C.mute,
        1.5,
      );
      g.setLineDash([]);
      y.forEach((v, i) => disc(g, X(i), Y(v), 3, C.cyan));
      const w = (r - l) / (N - 1) / 2,
        steps: Pt[] = [];
      fit.forEach((v, i) => steps.push([X(i) - w, Y(v)], [X(i) + w, Y(v)]));
      line(g, steps, C.sand, 3);
      /* the pile of trees */
      const tw = Math.min(12, (r - l) / 60);
      for (let i = 0; i < 60; i++) {
        const x = l + (i + 0.5) * ((r - l) / 60),
          on = i < trees,
          col = on ? C.sand : cy(0.22);
        line(
          g,
          [
            [x - tw * 0.3, H - 18],
            [x, H - 32],
            [x + tw * 0.3, H - 18],
          ],
          col,
          1.5,
        );
      }
    },
    down(x, yy) {
      drawing = true;
      last = null;
      put(x, yy);
    },
    move(x, yy) {
      if (drawing) put(x, yy);
    },
    up() {
      drawing = false;
      last = null;
    },
    status: () =>
      `${trees} ${trees === 1 ? 'tree' : 'trees'}. Trees miss by ${(rmse(fit) * 100).toFixed(1)}, a straight line by ${(rmse(straight) * 100).toFixed(1)}.`,
    buttons: [
      { label: 'Start over', run: preset },
      {
        label: 'Give it a wave',
        run() {
          y = y.map((_, i) => 0.5 + 0.34 * Math.sin(i / 7));
          restart();
        },
      },
    ],
  };
}
