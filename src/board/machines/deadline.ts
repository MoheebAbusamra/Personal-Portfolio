/** OpenBook: deadlines that only fire when somebody looks. */
import { C, cy, sa, TAU, COND, text, seg, disc, clamp, lerp, type Machine } from './kit';

type State = 'requested' | 'accepted' | 'held' | 'completed' | 'expired' | 'refunded' | 'disputed';

export function deadline(): Machine {
  let W = 1,
    H = 1,
    hours = 0,
    since = 0,
    glow = 0,
    spin = 0;
  let state: State = 'requested';
  const DEADLINE: Partial<Record<State, number>> = { requested: 24, accepted: 24, held: 48 };
  const AFTER: Partial<Record<State, State>> = {
    requested: 'expired',
    accepted: 'expired',
    held: 'completed',
  };
  const NAME: Record<State, string> = {
    requested: 'Requested',
    accepted: 'Accepted',
    held: 'Paid and held',
    completed: 'Completed',
    expired: 'Expired',
    refunded: 'Refunded',
    disputed: 'Disputed',
  };
  const begin = () => {
    hours = 0;
    spin = 0;
    state = 'requested';
    since = 0;
    glow = 0;
  };
  begin();
  const go = (to: State) => {
    state = to;
    since = hours;
    glow = 1;
  };
  const left = () => (DEADLINE[state] ?? Infinity) - (hours - since);
  const late = () => left() <= 0;
  const read = () => {
    const next = AFTER[state];
    if (late() && next) go(next);
    else glow = 0.6;
  };
  const act = () => {
    if (late()) return read();
    if (state === 'requested') go('accepted');
    else if (state === 'accepted') go('held');
    else if (!DEADLINE[state]) begin();
  };
  return {
    cursor: 'pointer',
    size(w, h) {
      W = w;
      H = h;
    },
    step(dt) {
      spin += (hours - spin) * Math.min(1, dt * 5);
      glow = Math.max(0, glow - dt);
    },
    draw(g) {
      const wide = W > 620,
        r = Math.min(H * (wide ? 0.3 : 0.17), W * 0.2);
      const cx = wide ? W * 0.2 : W / 2,
        cyy = wide ? H * 0.5 : r + 24;
      disc(g, cx, cyy, r, C.deep, C.cyan);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU,
          k = i % 6 ? 0.92 : 0.84;
        seg(
          g,
          cx + Math.cos(a) * r * k,
          cyy + Math.sin(a) * r * k,
          cx + Math.cos(a) * r * 0.98,
          cyy + Math.sin(a) * r * 0.98,
          cy(0.8),
        );
      }
      const a = (spin / 24) * TAU - Math.PI / 2;
      seg(g, cx, cyy, cx + Math.cos(a) * r * 0.72, cyy + Math.sin(a) * r * 0.72, C.sand, 4);
      disc(g, cx, cyy, 6, C.sand);
      text(g, `Day ${Math.floor(spin / 24 + 0.01) + 1}`, cx, cyy + r * 0.42, {
        align: 'center',
        size: 16,
        color: C.ink,
      });
      const l = wide ? W * 0.42 : W * 0.1,
        rr = wide ? W * 0.95 : W * 0.9,
        top = wide ? H * 0.5 : cyy + r + (H - cyy - r) * 0.42;
      const main: State[] = ['requested', 'accepted', 'held', 'completed'],
        off: [State, number][] = [
          ['expired', 0.5],
          ['refunded', 2],
          ['disputed', 2.8],
        ];
      const X = (i: number) => lerp(l + 14, rr - 30, i / 3),
        low = top + Math.min(100, H * 0.18);
      seg(g, X(0), top, X(3), top, cy(0.7), 2);
      for (const i of [0, 1]) seg(g, X(i), top, X(0.5), low, cy(0.35), 1.5);
      seg(g, X(2), top, X(2), low, cy(0.35), 1.5);
      seg(g, X(2), top, X(2.8), low, cy(0.35), 1.5);
      const size = clamp(W / 46, 12, 16);
      const node = (k: State, x: number, y: number, up: boolean) => {
        const on = state === k;
        if (on && glow) disc(g, x, y, 13 + (1 - glow) * 26, null, sa(glow));
        disc(g, x, y, on ? 14 : 8, on ? C.sand : C.navy, on ? C.sand : C.cyan);
        text(g, NAME[k], x, y + (up ? -30 : 28), {
          align: 'center',
          size,
          font: COND,
          color: on ? C.sand : C.mute,
          weight: on ? 700 : 500,
        });
      };
      main.forEach((k, i) => node(k, X(i), top, true));
      off.forEach(([k, i]) => node(k, X(i), low, false));
      if (late())
        text(
          g,
          'The deadline passed. The booking does not know yet.',
          (l + rr) / 2,
          low + 68 > H - 10 ? H - 14 : low + 68,
          { align: 'center', size: clamp(W / 30, 13, 17), font: COND, color: C.sand },
        );
    },
    down() {
      hours += 6;
    },
    status: () =>
      late()
        ? 'Nobody has opened the page, so nothing has changed.'
        : DEADLINE[state]
          ? `${NAME[state]}. ${left()} hours left.`
          : `${NAME[state]}.`,
    buttons: [
      {
        label: () =>
          DEADLINE[state] && !late()
            ? state === 'requested'
              ? 'Accept the request'
              : state === 'accepted'
                ? 'Pay'
                : 'Session is booked'
            : 'New booking',
        off: () => (state === 'held' && !late()) || late(),
        run: act,
      },
      {
        label: 'Wait a day',
        run() {
          hours += 24;
        },
      },
      { label: 'Open the page', run: read },
    ],
  };
}
