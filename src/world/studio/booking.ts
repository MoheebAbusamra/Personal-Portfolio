/**
 * "Break my booking": the visitor is a student on a slow page, and every shot
 * is one press of Book. Round one is a page that looks for an earlier request
 * and saves a moment later, so a second press gets in as well. In round two the
 * storage itself keeps one request for each student and slot, like the database
 * of OfficeOurs, and only the first press ever sticks.
 */
import { create } from 'zustand';
import { leaveChallenge, openChallenge, register } from '../challenge';
import { PAINT, spawnBurst } from '../fx';
import { kick, mode, orders } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { BOOKING_PAD, STAGE } from './layout';

export const ROUNDS = 2;
export const TIMES = ['10:00', '10:30', '11:00', '11:30', '12:00'] as const;
/** How long the simple page takes between looking and saving. Long enough to see it. */
export const SAVE = 1.2;
/** Seconds of round two. */
export const RUSH = 8;

export type BookingStage = 'off' | 'brief' | 'run' | 'result' | 'end';
export type SlotState = 'free' | 'saving' | 'booked' | 'double';

interface BookingState {
  stage: BookingStage;
  round: number;
  sent: number;
  refused: number;
  /** Requests that were saved. */
  saved: number;
  slot: SlotState;
  /** Whole seconds left in round two. */
  left: number;
  note: string;
  /** Copies of one request on the simple page, kept for the end. */
  broke: number;
}

const fresh = { sent: 0, refused: 0, saved: 0, left: RUSH, note: '' };

export const useBooking = create<BookingState>()(() => ({
  stage: 'off',
  round: 0,
  ...fresh,
  slot: 'free',
  broke: 0,
}));

/** One request, drawn as a card. */
export interface Card {
  state: 'none' | 'saving' | 'stuck' | 'refused';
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
    return { state: 'none', ...zero, age: 0, place: 0 };
  }),
  next: 0,
  /** Seconds since the slot was hit, for the shake. */
  shake: 9,
  timer: 0,
  /** Seconds until the result shows, once it is decided. */
  over: 0,
};

/** Portrait screens show three slots instead of five. */
export const show = { count: 5 };
/** What time a slot is for. The middle one is 11:00 on every screen. */
export const timeOf = (i: number) => TIMES[i + (TIMES.length - show.count) / 2];
export const slotX = (i: number) => STAGE.x + (i - (show.count - 1) / 2) * 2.7;
export const FACE = { y: 1.5, z: STAGE.wall + 0.3 };

function clear() {
  for (const c of wall.cards) c.state = 'none';
  Object.assign(wall, { timer: 0, over: 0, shake: 9 });
}

function open() {
  const tall = window.innerHeight > window.innerWidth;
  show.count = tall ? 3 : 5;
  clear();
  useBooking.setState({ stage: 'brief', round: 0, ...fresh, slot: 'free', broke: 0 });
  const half = tall ? 3 : 4;
  mode.control = 'free';
  mode.stage = {
    minX: STAGE.x - half,
    maxX: STAGE.x + half,
    minZ: STAGE.wall + 3.6,
    maxZ: STAGE.wall + 8.6,
    x: STAGE.x,
    z: tall ? -3.6 : -5.4,
    width: tall ? 7 : 9,
    aim: FACE.y,
  };
  orders.place = { x: STAGE.x, z: STAGE.wall + 6.4, yaw: Math.PI, car: false };
}

register('products', {
  pad: BOOKING_PAD,
  title: 'Break my booking',
  kicker: 'two short rounds',
  line: 'Press Book twice on a slow page. Does your request get in twice?',
  open,
  leave: () => {
    useBooking.setState({ stage: 'off', round: 0, ...fresh, slot: 'free', broke: 0 });
    clear();
  },
});

export const bookAgain = () => {
  leaveChallenge();
  openChallenge('products');
};

export function startRound() {
  clear();
  useBooking.setState({ stage: 'run', ...fresh, slot: 'free' });
  sound.count(true);
}

export function nextRound() {
  clear();
  useBooking.setState({ stage: 'brief', round: 1, ...fresh, slot: 'free' });
  sound.rise();
}

function finishRound() {
  const { round, broke, sent } = useBooking.getState();
  useBooking.setState({ stage: round === 0 ? 'result' : 'end', note: '' });
  if (round > 0) useGame.getState().finishChallenge({ products: { broke, sent } });
}

/** The challenge is about a single slot, the one in the middle. */
export const inPlay = (i: number) => i === (show.count - 1) / 2;
const x = STAGE.x;

const setSlot = (slot: SlotState) => useBooking.setState({ slot });
const say = (note: string) => useBooking.setState({ note });
const cardsThat = (state: Card['state']) => wall.cards.filter((c) => c.state === state);

function take(): Card {
  // the oldest card that nobody needs any more
  for (let i = 0; i < CARDS; i++) {
    const c = wall.cards[wall.next]!;
    wall.next = (wall.next + 1) % CARDS;
    if (c.state === 'none' || c.state === 'refused') return c;
  }
  return wall.cards[0]!;
}

/** One press of Book. */
export function press() {
  const { stage, round } = useBooking.getState();
  if (stage !== 'run' || wall.over > 0) return;
  wall.shake = 0;
  const card = take();
  Object.assign(card, { age: 0, x, y: FACE.y, z: FACE.z });
  useBooking.setState((s) => ({ sent: s.sent + 1 }));
  if (cardsThat('stuck').length > 0) {
    refuse(card);
    if (round > 0) say('Refused. The database already has your request.');
    return;
  }
  if (round > 0) {
    stick(card, 0);
    setSlot('booked');
    say('Your first press is saved. Press again and try to get a second one in.');
    return;
  }
  // it looked and found no earlier request. Saving takes a moment, and that is the mistake.
  card.place = cardsThat('saving').length;
  card.state = 'saving';
  setSlot('saving');
  sound.tick();
  say(
    card.place === 0
      ? 'The page found no earlier request and is saving yours. Press again before the bar is full.'
      : `Press ${card.place + 1}: the first one isn’t saved yet, so the page finds nothing and saves this one too.`,
  );
}

function stick(card: Card, place: number) {
  card.state = 'stuck';
  card.place = place;
  card.age = 0;
  spawnBurst({ x: card.x, y: 1.6, z: card.z + 0.4 }, 12, 4, { color: PAINT.sand, size: 0.12, life: 0.5 });
  sound.good();
  useBooking.setState((s) => ({ saved: s.saved + 1 }));
}

function refuse(card: Card) {
  card.state = 'refused';
  const side = Math.random() - 0.5;
  Object.assign(card, { vx: side * 7, vy: 2 + Math.random() * 3.5, vz: 3.5 + Math.random() * 4.5 });
  sound.refuse();
  useBooking.setState((s) => ({ refused: s.refused + 1 }));
}

/** How far the first request is with being saved, from 0 to 1. */
export const progress = () => Math.min(1, Math.max(0, ...cardsThat('saving').map((c) => c.age)) / SAVE);

/** Once a frame, in game time. */
export function tickBooking(dt: number) {
  const s = useBooking.getState();
  if (s.stage === 'off') return;
  wall.shake += dt;
  for (const c of wall.cards) {
    if (c.state === 'none') continue;
    c.age += dt;
    if (c.state === 'refused') {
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
      const place = cardsThat('stuck').length;
      stick(c, place);
      setSlot(place > 0 ? 'double' : 'booked');
      if (place > 0) kick(0.3);
    }
  }
  if (s.stage !== 'run') return;
  if (wall.over > 0) {
    wall.over -= dt;
    if (wall.over <= 0) finishRound();
    return;
  }
  if (s.round === 0) checkSimple(dt);
  else rush(dt);
}

/** The simple page is broken once the same request was saved twice. */
function checkSimple(dt: number) {
  if (cardsThat('saving').length > 0) return;
  const copies = cardsThat('stuck').length;
  if (copies >= 2) {
    wall.over = 1.6;
    sound.bad();
    useBooking.setState({ broke: copies, note: `Your request is in ${copies} times.` });
  } else if (copies === 1) {
    // too slow: the page opens again for another try
    wall.timer += dt;
    if (wall.timer < 2.6) {
      say('Saved once, that’s fine. Now press Book again while the bar is still filling.');
      return;
    }
    wall.timer = 0;
    for (const c of cardsThat('stuck')) {
      c.state = 'none';
      spawnBurst({ x: c.x, y: 1.6, z: c.z + 0.3 }, 8, 3, { size: 0.1, life: 0.4 });
    }
    useBooking.setState({ slot: 'free', sent: 0, saved: 0 });
    sound.drip();
  }
}

/** The clock starts with the first press. */
function rush(dt: number) {
  if (useBooking.getState().sent === 0) return;
  wall.timer += dt;
  const left = Math.max(0, Math.ceil(RUSH - wall.timer));
  if (left !== useBooking.getState().left) useBooking.setState({ left });
  if (wall.timer < RUSH) return;
  wall.over = 1.2;
  say('Time is up. Still one request.');
  sound.deliver(true);
}
