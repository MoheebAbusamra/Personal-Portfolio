/** OfficeOurs: the line sorts itself by booked time. */
import { C, cy, TAU, COND, text, seg, disc, clamp, type Machine, type Pt } from './kit';

interface Student {
  /** Booked time in minutes after 10:00. */
  t: number;
  spot: number;
  state: 'hall' | 'line' | 'in' | 'done';
  /** Null until it is first placed. */
  x: number | null;
  y: number;
  hop: number;
}

export function queue(): Machine {
  let W = 1,
    H = 1,
    served = 0,
    clock = 0;
  let all: Student[] = [];
  const label = (m: number) => `${10 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const begin = () => {
    /* booked times go up, places in the hallway are mixed */
    all = [3, 0, 5, 2, 6, 1, 4].map((spot, i): Student => ({
      t: i * 20,
      spot,
      state: i === 2 || i === 4 ? 'line' : 'hall',
      x: null,
      y: 0,
      hop: Math.random() * TAU,
    }));
    served = 0;
    clock = 2;
  };
  begin();
  const waiting = () => all.filter((s) => s.state === 'line').sort((a, b) => a.t - b.t);
  const spot = (s: Student): Pt => {
    const u = W / 8;
    if (s.state === 'hall') return [u * (s.spot + 1), H * 0.26];
    if (s.state === 'line')
      return [W - Math.min(150, W * 0.26) - waiting().indexOf(s) * Math.min(72, W / 9.5), H * 0.72];
    if (s.state === 'in') return [W - Math.min(56, W * 0.09), H * 0.72];
    return [W + 60, H * 0.72];
  };
  const checkIn = (s: Student | undefined) => {
    if (s && s.state === 'hall') {
      s.state = 'line';
      clock = Math.min(clock, 1.2);
    }
  };
  return {
    cursor: 'pointer',
    size(w, h) {
      W = w;
      H = h;
      all.forEach((s) => (s.x = null));
    },
    step(dt) {
      clock += dt;
      for (const s of all) {
        const [x, y] = spot(s);
        if (s.x === null) {
          s.x = x;
          s.y = y;
        }
        s.x += (x - s.x) * Math.min(1, dt * 6);
        s.y += (y - s.y) * Math.min(1, dt * 6);
        s.hop += dt * 3;
      }
      const next = waiting()[0];
      if (clock > 3.4) {
        clock = 0;
        const inside = all.find((s) => s.state === 'in');
        if (inside) {
          inside.state = 'done';
          served++;
        }
        if (next) next.state = 'in';
      }
      if (all.every((s) => s.state === 'done')) begin();
    },
    draw(g) {
      const y = H * 0.72,
        r = Math.min(24, W / 26);
      seg(g, 0, y + r * 1.6, W, y + r * 1.6, cy(0.8), 2);
      text(g, 'Hallway. Tap someone to check them in.', W / 2, H * 0.08, {
        align: 'center',
        color: C.mute,
        size: 14,
        font: COND,
      });
      const dw = Math.min(112, W * 0.18);
      g.strokeStyle = C.sand;
      g.lineWidth = 2;
      g.strokeRect(W - dw, y - r * 3, dw - 4, r * 4.6);
      text(g, 'Office', W - dw / 2 - 2, y - r * 3.7, {
        align: 'center',
        color: C.sand,
        font: COND,
        size: 15,
      });
      const inside = all.some((s) => s.state === 'in');
      if (inside) {
        g.fillStyle = C.sand;
        g.fillRect(W - dw, y + r * 1.6 + 6, (dw - 4) * clamp(1 - clock / 3.4, 0, 1), 4);
      }
      for (const s of all) {
        if (s.x === null) continue;
        if (s.state === 'done' && s.x > W + 40) continue;
        const by = s.y - (s.state === 'hall' ? Math.abs(Math.sin(s.hop)) * 5 : 0),
          col = s.state === 'hall' ? C.cyan : C.sand;
        disc(g, s.x, by - r * 0.55, r * 0.5, s.state === 'hall' ? C.navy : C.sand, col);
        g.beginPath();
        g.arc(s.x, by + r * 1.5, r * 0.95, Math.PI, 0);
        g.closePath();
        g.fillStyle = s.state === 'hall' ? C.navy : C.sand;
        g.fill();
        g.strokeStyle = col;
        g.lineWidth = 1.5;
        g.stroke();
        text(g, label(s.t), s.x, by - r * 1.75, {
          align: 'center',
          size: Math.max(12, r * 0.6),
          color: C.ink,
        });
      }
    },
    down(x, y) {
      checkIn(all.find((s) => s.state === 'hall' && s.x !== null && Math.hypot(s.x - x, s.y - y) < 48));
    },
    status: () => `${waiting().length} in line, ${served} seen. Booked time beats arrival time.`,
    buttons: [
      {
        label: 'Check in the next one',
        run: () => checkIn(all.filter((s) => s.state === 'hall').sort((a, b) => a.spot - b.spot)[0]),
      },
      { label: 'Everyone at once', run: () => all.forEach(checkIn) },
    ],
  };
}
