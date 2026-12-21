/**
 * "Break my booking": the visitor fires booking requests at a wall of time
 * slots. Round one is a page that looks if a slot is free and saves a moment
 * later, so several requests get in at once. In round two the storage itself
 * holds the rule and only one request ever sticks. OfficeOurs does the same for
 * two open requests from one student.
 */
import { create } from 'zustand';
import { leaveChallenge, openChallenge, register } from '../challenge';
import { PAINT, spawnBurst } from '../fx';
import { kick, mode, orders } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { BOOKING_PAD, KIOSKS, STAGE } from './layout';

export const ROUNDS = 2;
export const TIMES = ['10:00', '10:30', '11:00', '11:30', '12:00'] as const;
/** How long the simple page takes between looking and saving. */
const SAVE = 0.55;
/** Seconds of round two. */
export const RUSH = 15;
/** A booked slot is given back every now and then, and is up for grabs again. */
const CANCEL = 2.6;

export type BookingStage = 'off' | 'brief' | 'run' | 'result' | 'end';
export type SlotState = 'free' | 'saving' | 'booked' | 'double';

interface BookingState {
  stage: BookingStage;
  round: number;
  sent: number;
  refused: number;
  booked: number;
  /** The most students that ended up in one slot at the same time. */
  most: number;
  /** What each slot says, in the order of the wall. */
  slots: SlotState[];
  /** Whole seconds left in round two. */
  left: number;
  note: string;
  /** Students in one slot of the simple page, kept for the end. */
  broke: number;
}

const fresh = { sent: 0, refused: 0, booked: 0, most: 0, left: RUSH, note: '' };

export const useBooking = create<BookingState>()(() => ({
  stage: 'off',
  round: 0,
  ...fresh,
  slots: [],
  broke: 0,
}));

/** One booking request, drawn as a card. */
export interface Card {
  state: 'none' | 'fly' | 'saving' | 'stuck' | 'refused';
  slot: number;
  /** Where it came from, for the ones that a kiosk sends. */
  fromX: number;
  fromZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  /** Its place on the slot, once it sticks. */
  place: number;
}

export const CARDS = 150;
export const wall = {
  cards: Array.from({ length: CARDS }, (): Card => {
    const zero = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
    return { state: 'none', slot: 0, fromX: 0, fromZ: 0, ...zero, age: 0, place: 0 };
  }),
  next: 0,
  /** Seconds since each slot was hit, for the shake. */
  shake: [] as number[],
  timer: 0,
  cancel: 0,
  /** Seconds until the result shows, once it is decided. */
  over: 0,
};

/** Portrait screens show three slots instead of five. */
export const show = { count: 5 };
export const slotX = (i: number) => STAGE.x + (i - (show.count - 1) / 2) * 2.7;
export const FACE = { y: 1.5, z: STAGE.wall + 0.3 };

function clear() {
  for (const c of wall.cards) c.state = 'none';
  Object.assign(wall, { timer: 0, cancel: CANCEL, over: 0, shake: new Array<number>(show.count).fill(9) });
}

const allFree = () => new Array<SlotState>(show.count).fill('free');

function open() {
  const tall = window.innerHeight > window.innerWidth;
  show.count = tall ? 3 : 5;
  clear();
  useBooking.setState({ stage: 'brief', round: 0, ...fresh, slots: allFree(), broke: 0 });
  const half = show.count * 1.35;
  mode.control = 'free';
  mode.stage = {
    minX: STAGE.x - half,
    maxX: STAGE.x + half,
    minZ: STAGE.wall + 3.6,
    maxZ: STAGE.wall + 8.6,
    x: STAGE.x,
    z: tall ? -3.6 : -5.9,
    width: show.count * 2.7 + (tall ? 0.8 : 5.4),
    aim: FACE.y,
  };
  orders.place = { x: STAGE.x, z: STAGE.wall + 6.4, yaw: Math.PI, car: false };
}

register('products', {
  pad: BOOKING_PAD,
  title: 'Break my booking',
  kicker: 'two short rounds',
  line: 'One time slot, one student. Try to get two of them in.',
  open,
  leave: () => {
    useBooking.setState({ stage: 'off', round: 0, ...fresh, slots: [], broke: 0 });
    clear();
  },
});

export const bookAgain = () => {
  leaveChallenge();
  openChallenge('products');
};

export function startRound() {
  clear();
  useBooking.setState({ stage: 'run', ...fresh, slots: allFree() });
  sound.count(true);
}

export function nextRound() {
  const { round, broke, sent } = useBooking.getState();
  clear();
  if (round + 1 >= ROUNDS) {
    useGame.getState().finishChallenge({ products: { broke, sent } });
    useBooking.setState({ stage: 'end' });
    return;
  }
  useBooking.setState({ stage: 'brief', round: round + 1, ...fresh, slots: allFree() });
  sound.rise();
}

/** Round one is about a single slot, the one in the middle. */
export const inPlay = (i: number) => useBooking.getState().round > 0 || i === (show.count - 1) / 2;

function setSlot(i: number, state: SlotState) {
  useBooking.setState((s) => ({ slots: s.slots.map((o, k) => (k === i ? state : o)) }));
}

const on = (slot: number, state: Card['state']) =>
  wall.cards.filter((c) => c.slot === slot && c.state === state);

function take(): Card {
  // the oldest card that nobody needs any more
  for (let i = 0; i < CARDS; i++) {
    const c = wall.cards[wall.next]!;
    wall.next = (wall.next + 1) % CARDS;
    if (c.state === 'none' || c.state === 'refused') return c;
  }
  return wall.cards[0]!;
}

/** A shot at a slot. A strong one sends several requests at the same moment. */
export function request(slot: number, count: number) {
  const { stage, round } = useBooking.getState();
  if (stage !== 'run' || wall.over > 0 || !inPlay(slot)) return;
  wall.shake[slot] = 0;
  for (let i = 0; i < count; i++) arrive(slot);
  if (round > 0) {
    // the kiosks send theirs as well
    for (const [x, z] of KIOSKS) {
      const at = { fromX: x, fromZ: z, x, y: 2, z };
      Object.assign(take(), { state: 'fly', slot, age: 0, ...at });
    }
  }
}

function arrive(slot: number, card = take()) {
  const { round } = useBooking.getState();
  Object.assign(card, { slot, age: 0, x: slotX(slot), y: FACE.y, z: FACE.z });
  useBooking.setState((s) => ({ sent: s.sent + 1 }));
  const taken = on(slot, 'stuck').length > 0;
  if (taken) return refuse(card);
  if (round === 0) {
    // it looked, and the slot was free. Saving takes a moment, and that is the mistake.
    card.place = on(slot, 'saving').length;
    card.state = 'saving';
    setSlot(slot, 'saving');
    sound.tick();
    return;
  }
  stick(card, 0);
  setSlot(slot, 'booked');
}

function stick(card: Card, place: number) {
  card.state = 'stuck';
  card.place = place;
  card.age = 0;
  spawnBurst({ x: card.x, y: 1.6, z: card.z + 0.4 }, 12, 4, { color: PAINT.sand, size: 0.12, life: 0.5 });
  sound.good();
  useBooking.setState((s) => ({ booked: s.booked + 1, most: Math.max(s.most, place + 1) }));
}

function refuse(card: Card) {
  card.state = 'refused';
  const side = Math.random() - 0.5;
  Object.assign(card, { vx: side * 7, vy: 2 + Math.random() * 3.5, vz: 3.5 + Math.random() * 4.5 });
  sound.refuse();
  useBooking.setState((s) => ({ refused: s.refused + 1 }));
}

/** Once a frame, in game time. */
export function tickBooking(dt: number) {
  const s = useBooking.getState();
  if (s.stage === 'off') return;
  wall.shake = wall.shake.map((t) => t + dt);
  for (const c of wall.cards) {
    if (c.state === 'none') continue;
    c.age += dt;
    if (c.state === 'fly') {
      const k = Math.min(1, c.age / 0.4);
      c.x = c.fromX + (slotX(c.slot) - c.fromX) * k;
      c.y = 2 + (FACE.y - 2) * k + Math.sin(k * Math.PI) * 1.2;
      c.z = c.fromZ + (FACE.z - c.fromZ) * k;
      if (k === 1) arrive(c.slot, c);
    } else if (c.state === 'refused') {
      c.vy -= 13 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < 0.05) {
        c.y = 0.05;
        c.vy *= -0.3;
        c.vx *= 0.5;
        c.vz *= 0.5;
      }
      if (c.age > 1.5) c.state = 'none';
    } else if (c.state === 'saving' && c.age >= SAVE) {
      const place = on(c.slot, 'stuck').length;
      stick(c, place);
      setSlot(c.slot, place > 0 ? 'double' : 'booked');
      if (place > 0) kick(0.3);
    }
  }
  if (s.stage !== 'run') return;
  if (wall.over > 0) {
    wall.over -= dt;
    if (wall.over <= 0) finish();
    return;
  }
  if (s.round === 0) checkSimple(dt);
  else rush(dt);
}

/** The simple page is broken once two students hold the same slot. */
function checkSimple(dt: number) {
  const slot = (show.count - 1) / 2;
  if (on(slot, 'saving').length > 0) return;
  const students = on(slot, 'stuck').length;
  if (students >= 2) {
    wall.over = 1.3;
    sound.bad();
    useBooking.setState({ broke: students, note: `${students} students, one slot. It broke.` });
  } else if (students === 1) {
    // too slow: the slot opens again for another try
    wall.timer += dt;
    if (wall.timer < 1.4) {
      useBooking.setState({ note: 'Only one got in. Send them faster, or all at once with a strong shot.' });
      return;
    }
    wall.timer = 0;
    release(slot);
  }
}

function release(slot: number) {
  for (const c of on(slot, 'stuck')) {
    c.state = 'none';
    spawnBurst({ x: c.x, y: 1.6, z: c.z + 0.3 }, 8, 3, { size: 0.1, life: 0.4 });
  }
  setSlot(slot, 'free');
  sound.drip();
}

function rush(dt: number) {
  wall.timer += dt;
  const left = Math.max(0, Math.ceil(RUSH - wall.timer));
  if (left !== useBooking.getState().left) useBooking.setState({ left });
  wall.cancel -= dt;
  if (wall.cancel <= 0) {
    wall.cancel = CANCEL;
    const booked = useBooking.getState().slots.flatMap((o, i) => (o === 'booked' ? [i] : []));
    const slot = booked[Math.floor(Math.random() * booked.length)];
    if (slot !== undefined && booked.length > 1) release(slot);
  }
  if (wall.timer >= RUSH) {
    wall.over = 0.9;
    useBooking.setState({ note: 'Time is up. The wall held.' });
    sound.deliver(true);
  }
}

function finish() {
  useBooking.setState({ stage: 'result', note: '' });
}
