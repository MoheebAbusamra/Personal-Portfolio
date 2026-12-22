/** Nael Yafi Studio: stand inside a drawing and look around. */
import { cy, sa, TAU, line, clamp, lerp, type Machine, type Pt } from './kit';

type V3 = readonly [number, number, number];
/** 0 furniture and walls, 1 faint detail, 2 the lamp. */
type Kind = 0 | 1 | 2;
type Edge = readonly [V3, V3, Kind];

const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function room(): Machine {
  let W = 1,
    H = 1,
    yaw = -0.5,
    pitch = -0.03,
    vy = 0,
    lamp = true,
    idle = 0;
  /* the last point and where the drag began */
  let drag: { x: number; y: number; x0: number; y0: number } | null = null;
  let lampAt: Pt | null = null;
  const L: Edge[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, k: Kind = 0) => {
    const p: V3[] = [
      [x, y, z],
      [x + w, y, z],
      [x + w, y, z + d],
      [x, y, z + d],
      [x, y + h, z],
      [x + w, y + h, z],
      [x + w, y + h, z + d],
      [x, y + h, z + d],
    ];
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 4],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ] as const)
      L.push([p[a]!, p[b]!, k]);
  };
  const ring = (x: number, y: number, z: number, r: number, k: Kind, n = 20) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU;
      L.push([
        [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
        [x + Math.cos(b) * r, y, z + Math.sin(b) * r],
        k,
      ]);
    }
  };
  box(-3.5, -1.5, -3, 7, 3, 6);
  for (let i = 1; i < 14; i++) L.push([[-3.5 + i * 0.5, -1.5, -3], [-3.5 + i * 0.5, -1.5, 3], 1]);
  for (const x of [-2.2, 0.2]) {
    box(x, -0.7, 2.98, 2, 1.8, 0.02);
    L.push([[x + 1, -0.7, 3], [x + 1, 1.1, 3], 0]);
    L.push([[x, 0.3, 3], [x + 2, 0.3, 3], 0]);
  }
  box(-1.6, -1.5, -2.9, 3.2, 0.5, 1);
  box(-1.6, -1, -2.9, 3.2, 0.55, 0.25);
  box(-1.6, -1, -2.9, 0.25, 0.25, 1);
  box(1.35, -1, -2.9, 0.25, 0.25, 1);
  L.push([[0, -1, -2.65], [0, -1, -1.9], 0]);
  box(-0.9, -1.12, -1.3, 1.8, 0.07, 0.8);
  for (const [x, z] of [
    [-0.85, -1.25],
    [0.8, -1.25],
    [-0.85, -0.6],
    [0.8, -0.6],
  ] as const)
    L.push([[x, -1.5, z], [x, -1.12, z], 0]);
  ring(0, -1.49, -1, 1.9, 1, 36);
  ring(0, -1.49, -1, 1.75, 1, 36);
  box(3.1, -1.5, -1.6, 0.38, 2.4, 2.4);
  for (const y of [-0.9, -0.3, 0.3]) L.push([[3.1, y, -1.6], [3.1, y, 0.8], 0]);
  for (let i = 0; i < 17; i++) {
    const shelf = Math.floor(i / 6),
      z = -1.5 + (i % 6) * 0.13 + shelf * 0.2,
      y = -0.9 + shelf * 0.6;
    box(3.12, y, z, 0.2, 0.28 + (i % 3) * 0.08, 0.09, 1);
  }
  box(-3.48, -1.5, -0.4, 0.05, 2.3, 1.1);
  box(-3.47, -0.2, -2.3, 0.04, 1.1, 1.4);
  box(-3.46, -0.05, -2.15, 0.03, 0.8, 1.1, 1);
  ring(2.3, -1.48, -2.3, 0.25, 2);
  L.push([[2.3, -1.5, -2.3], [2.3, 0.1, -2.3], 2]);
  ring(2.3, 0.1, -2.3, 0.34, 2);
  ring(2.3, 0.5, -2.3, 0.2, 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    L.push([
      [2.3 + Math.cos(a) * 0.34, 0.1, -2.3 + Math.sin(a) * 0.34],
      [2.3 + Math.cos(a) * 0.2, 0.5, -2.3 + Math.sin(a) * 0.2],
      2,
    ]);
  }
  const view = ([x, y, z]: V3): V3 => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      a = x * c + z * s,
      b = -(-x * s + z * c),
      p = Math.cos(pitch),
      q = Math.sin(pitch);
    return [a, y * p - b * q, b * p + y * q];
  };
  return {
    cursor: 'grab',
    size(w, h) {
      W = w;
      H = h;
    },
    step(dt) {
      idle += dt;
      if (!drag) {
        yaw += vy * dt;
        vy *= 0.94;
        if (idle > 2) yaw += dt * 0.12;
      }
    },
    draw(g) {
      const f = Math.max(W, H * 1.2) * 0.62,
        near = 0.12;
      const P = ([x, y, z]: V3): Pt => [W / 2 + (x / z) * f, H / 2 - (y / z) * f];
      const lp = view([2.3, 0.25, -2.3]);
      lampAt = lp[2] > near ? P(lp) : null;
      if (lamp && lampAt) {
        const r = (f / lp[2]) * 2.3,
          gr = g.createRadialGradient(lampAt[0], lampAt[1], 0, lampAt[0], lampAt[1], r);
        gr.addColorStop(0, sa(0.42));
        gr.addColorStop(1, sa(0));
        g.fillStyle = gr;
        g.fillRect(0, 0, W, H);
      }
      for (const [p, q, k] of L) {
        let a = view(p),
          b = view(q);
        if (a[2] < near && b[2] < near) continue;
        if (a[2] < near) {
          const t = (near - a[2]) / (b[2] - a[2]);
          a = mix(a, b, t);
        }
        if (b[2] < near) {
          const t = (near - b[2]) / (a[2] - b[2]);
          b = mix(b, a, t);
        }
        const depth = clamp(2.6 / ((a[2] + b[2]) / 2), 0.25, 1),
          away = Math.hypot((p[0] + q[0]) / 2 - 2.3, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + 2.3);
        const lit = lamp ? clamp(1.5 - away / 2.6, 0, 1) : 0;
        line(
          g,
          [P(a), P(b)],
          k === 2 || lit > 0.45 ? sa(depth * (k === 1 ? 0.5 : 1)) : cy(depth * (k === 1 ? 0.3 : 0.9)),
          k === 1 ? 1 : 1.6,
        );
      }
    },
    down(x, y) {
      drag = { x, y, x0: x, y0: y };
      idle = 0;
      vy = 0;
    },
    move(x, y) {
      if (!drag) return;
      const d = (x - drag.x) / W;
      yaw -= d * 1.9;
      vy = -d * 45;
      pitch = clamp(pitch + ((y - drag.y) / H) * 0.9, -0.5, 0.5);
      drag.x = x;
      drag.y = y;
      idle = 0;
    },
    up(x, y) {
      if (
        drag &&
        x !== undefined &&
        y !== undefined &&
        Math.hypot(x - drag.x0, y - drag.y0) < 5 &&
        lampAt &&
        Math.hypot(x - lampAt[0], y - lampAt[1]) < 70
      )
        lamp = !lamp;
      drag = null;
    },
    status: () => 'Drag to look around. The lamp works.',
    buttons: [
      {
        label: () => (lamp ? 'Lamp off' : 'Lamp on'),
        run() {
          lamp = !lamp;
        },
      },
      {
        label: 'Turn around',
        run() {
          vy = 5.2;
          idle = 0;
        },
      },
    ],
  };
}
