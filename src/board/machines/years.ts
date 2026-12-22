/** Experience: drag through the years, tools pile up. */
import { experience } from '@/data/experience';
import { C, cy, COND, text, seg, disc, clamp, lerp, type Machine, type Ctx } from './kit';

const FIRST = 2023;
const LAST = 2027;

interface Lane {
  name: string;
  where: string;
  a: number;
  b: number;
  tools: readonly string[];
  study: boolean;
}

/** A tool that drops onto the pile when its time comes. */
interface Chip {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  when: number;
  /** 0 in the air, 1 on the pile. */
  fall: number;
  study: boolean;
}

const year = (ym: string, months: number) => {
  const [y = FIRST, m = 1] = ym.split('-').map(Number);
  return y + (m - 1 + months) / 12;
};

/** The same facts as the Experience page, oldest first. */
const LANES: readonly Lane[] = [...experience].reverse().map((stop) => ({
  name: stop.short,
  where: stop.kind === 'Degree' ? stop.org : stop.title,
  a: year(stop.span.start, 0),
  b: stop.span.end ? year(stop.span.end, 1) : LAST,
  tools: stop.tools,
  study: stop.kind === 'Degree',
}));

export function years(): Machine {
  let W = 1,
    H = 1,
    at = FIRST,
    auto = true,
    held = false;
  /* laid out when the size is known */
  let chips: Chip[] | null = null;
  const lay = (g: Ctx): Chip[] => {
    const size = clamp(W / 40, 13, 17);
    g.font = `500 ${size}px ${COND}`;
    const row = size * 2.3;
    let x = 16,
      y = H - row / 2 - 10;
    const laid: Chip[] = [];
    LANES.forEach((l) =>
      l.tools.forEach((t, i) => {
        const w = g.measureText(t).width + size * 1.6;
        if (x + w > W - 16) {
          x = 16;
          y -= row;
        }
        const when = l.a + ((Math.min(l.b, LAST - 0.05) - l.a) * (i + 0.5)) / l.tools.length;
        laid.push({ t, x, y, w, h: row - 6, size, when, fall: 0, study: l.study });
        x += w + 6;
      }),
    );
    return laid;
  };
  const yearAt = (x: number) => clamp(lerp(FIRST, LAST, (x - 16) / (W - 32)), FIRST, LAST);
  return {
    cursor: 'ew-resize',
    size(w, h) {
      W = w;
      H = h;
      chips = null;
    },
    step(dt) {
      if (auto) {
        at += dt * 0.55;
        if (at >= LAST) {
          at = LAST;
          auto = false;
        }
      }
      chips?.forEach((c) => (c.fall = clamp(c.fall + (at >= c.when ? dt : -dt) * 1.9, 0, 1)));
    },
    draw(g) {
      chips ??= lay(g);
      const X = (y: number) => lerp(16, W - 16, (y - FIRST) / (LAST - FIRST)),
        top = 34,
        gap = Math.min(76, (H * 0.55) / 3);
      for (let y = FIRST; y <= LAST; y++) {
        seg(g, X(y), 26, X(y), H * 0.62, cy(0.18));
        text(g, String(y), clamp(X(y), 16, W - 16), 12, {
          size: 13,
          color: C.mute,
          align: y === FIRST ? 'left' : y === LAST ? 'right' : 'center',
        });
      }
      LANES.forEach((l, i) => {
        const y = top + gap * i + gap * 0.62,
          a = X(l.a),
          b = X(l.b),
          n = clamp(X(at), a, b);
        seg(g, a, y, b, y, cy(0.3), 2);
        if (at > l.a) seg(g, a, y, n, y, i ? C.sand : C.cyan, 7);
        const right = i > 0,
          tx = right ? b : a;
        text(g, l.name, tx, y - 25, {
          size: clamp(W / 42, 14, 18),
          font: COND,
          weight: 700,
          color: at > l.a ? C.ink : C.mute,
          align: right ? 'right' : 'left',
        });
        if (gap > 58)
          text(g, l.where, tx, y + 18, {
            size: 13,
            font: COND,
            color: C.mute,
            align: right ? 'right' : 'left',
          });
      });
      seg(g, X(at), 24, X(at), H * 0.62, C.sand, 2);
      disc(g, X(at), 26, 9, C.sand);
      chips.forEach((c) => {
        if (c.fall <= 0) return;
        const t = c.fall,
          e = t < 0.7 ? (t / 0.7) ** 2 : 1 - 0.08 * Math.sin(((t - 0.7) / 0.3) * Math.PI),
          y = lerp(H * 0.35, c.y, e);
        g.fillStyle = c.study ? C.fill : C.sand;
        g.globalAlpha = Math.min(1, t * 3);
        g.fillRect(c.x, y - c.h / 2, c.w, c.h);
        text(g, c.t, c.x + c.w / 2, y + 1, {
          align: 'center',
          size: c.size,
          font: COND,
          color: c.study ? C.ink : C.navy,
        });
        g.globalAlpha = 1;
      });
    },
    down(x) {
      held = true;
      auto = false;
      at = yearAt(x);
    },
    move(x) {
      if (held) at = yearAt(x);
    },
    up() {
      held = false;
    },
    status: () => 'Drag across the years.',
    buttons: [
      {
        label: 'Play it again',
        run() {
          at = FIRST;
          auto = true;
        },
      },
    ],
  };
}
