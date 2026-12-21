/**
 * "Break my booking", in two parts. In the first one the visitor and another
 * student press Book at the same moment. The page looks if the slot is free and
 * saves a moment later, so both get it. In the second part the storage itself
 * lets only the first one in, and that makes it a race: slots open for a
 * moment, two other students press as well, and the most slots win.
 */
import { MathUtils } from 'three';
import { create } from 'zustand';
import { leaveChallenge, openChallenge, register } from '../challenge';
import { PAINT, spawnBurst } from '../fx';
import { kick, mode, orders } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { BOOKING_PAD, KIOSKS, STAGE } from './layout';

export const ROUNDS = 2;
export const TIMES = ['10:00', '10:30', '11:00', '11:30', '12:00'] as const;
/** How long the simple page takes between looking and saving. Long enough to see it. */
export const SAVE = 1.5;
/** Seconds of the race. */
export const RACE = 35;
/** The other request in the first part flies off this long after the visitor's. */
const MOMENT = 0.25;
/** Seconds a request of the others is in the air. Whoever sees it can still be faster. */
const FLIGHT = 0.45;
/** Seconds a slot announces itself before it opens. */
export const SOON = 0.8;
/** Seconds it stays taken. */
const TAKEN = 1.3;
/** Pressing a slot that isn't open costs this many seconds. */
const EARLY = 0.8;

/**
 * How the race gets faster: until which second, how many slots open together,
 * how long until the next ones, and how soon the others press.
 */
const PACE = [
  { until: 9, open: 1, every: 1.9, from: 0.55, to: 1.5 },
  { until: 21, open: 2, every: 2.5, from: 0.48, to: 1.43 },
  { until: RACE, open: 3, every: 2.7, from: 0.41, to: 1.36 },
] as const;
/** They hurry when the visitor leads and take it easy when they lead, in seconds for each point. */
const HURRY = 0.05;

export type Who = 'you' | 'red' | 'blue';
export type BookingStage = 'off' | 'brief' | 'run' | 'result' | 'end';
export type SlotState = 'closed' | 'soon' | 'open' | 'saving' | 'double' | Who;

interface BookingState {
  stage: BookingStage;
  round: number;
  /** What each slot says, in the order of the wall. */
  slots: SlotState[];
  /** What each slot counts. */
  worth: number[];
  score: Record<Who, number>;
  /** Requests that came second. */
  refused: number;
  left: number;
  note: string;
}

const fresh = () => ({
  slots: new Array<SlotState>(show.count).fill('closed'),
  worth: new Array<number>(show.count).fill(1),
  score: { you: 0, red: 0, blue: 0 },
  refused: 0,
  left: RACE,
  note: '',
});

/** Portrait screens show three slots instead of five. */
export const show = { count: 5 };
export const slotX = (i: number) => STAGE.x + (i - (show.count - 1) / 2) * 2.7;
/** What time a slot is for. The middle one is 11:00 on every screen. */
export const timeOf = (i: number) => TIMES[i + (TIMES.length - show.count) / 2];
export const FACE = { y: 1.5, z: STAGE.wall + 0.3 };
const middle = () => (show.count - 1) / 2;

export const useBooking = create<BookingState>()(() => ({ stage: 'off', round: 0, ...fresh() }));

/** One request, drawn as a card. */
export interface Card {
  state: 'none' | 'fly' | 'saving' | 'stuck' | 'refused';
  who: Who;
  slot: number;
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

export const CARDS = 60;
export const wall = {
  cards: Array.from({ length: CARDS }, (): Card => {
    const zero = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
    return { state: 'none', who: 'you', slot: 0, ...zero, age: 0, place: 0 };
  }),
  next: 0,
  /** For each slot: seconds in its state, since it was hit, and until the others press. */
  slots: Array.from({ length: 5 }, () => ({ age: 0, shake: 9, others: [] as { at: number; who: Who }[] })),
  clock: 0,
  wait: 0,
  /** Seconds the visitor can't press, after pressing too early. */
  lock: 0,
  /** Seconds until the result shows, once it is decided. */
  over: 0,
};

function clear() {
  for (const c of wall.cards) c.state = 'none';
  for (const s of wall.slots) Object.assign(s, { age: 0, shake: 9, others: [] });
  Object.assign(wall, { clock: 0, wait: 0.6, lock: 0, over: 0 });
}

function open() {
  const tall = window.innerHeight > window.innerWidth;
  show.count = tall ? 3 : 5;
  clear();
  useBooking.setState({ stage: 'brief', round: 0, ...fresh() });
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
  kicker: 'you against two students',
  line: 'Everyone wants the same time slots. Break the old page, then win the race on the new one.',
  open,
  leave: () => {
    useBooking.setState({ stage: 'off', round: 0, ...fresh() });
    clear();
  },
});

/** Straight to the race. Whoever plays again knows the first part. */
export const bookAgain = () => {
  leaveChallenge();
  openChallenge('products');
  useBooking.setState({ round: 1 });
};

const say = (note: string) => useBooking.setState({ note });

export function startRound() {
  clear();
  const { round } = useBooking.getState();
  useBooking.setState({ stage: 'run', ...fresh() });
  if (round === 0) {
    setSlot(middle(), 'open');
    say('11:00 is free. Shoot it to press Book.');
  }
  sound.count(true);
}

export function nextRound() {
  clear();
  useBooking.setState({ stage: 'brief', round: 1, ...fresh() });
  sound.rise();
}

function finishRound() {
  const { round, score } = useBooking.getState();
  useBooking.setState({ stage: round === 0 ? 'result' : 'end', note: '' });
  if (round > 0)
    useGame
      .getState()
      .finishChallenge({ products: { you: score.you, rival: Math.max(score.red, score.blue) } });
}

function setSlot(i: number, state: SlotState) {
  wall.slots[i]!.age = 0;
  useBooking.setState((s) => ({ slots: s.slots.map((o, k) => (k === i ? state : o)) }));
}

const cardsOn = (slot: number, state: Card['state']) =>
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

/** One press of Book by the visitor. */
export function press(slot: number) {
  const { stage, slots } = useBooking.getState();
  if (stage !== 'run' || wall.over > 0 || wall.lock > 0) return;
  wall.slots[slot]!.shake = 0;
  const state = slots[slot];
  if (state === 'closed' || state === 'soon') {
    if (useBooking.getState().round === 0) return;
    wall.lock = EARLY;
    say('Too early. Wait until it says book.');
    sound.bad();
    return;
  }
  const card = take();
  Object.assign(card, { who: 'you', slot, age: 0 });
  arrive(card);
}

/** Red and blue throw theirs from the sides. */
function send(who: Who, slot: number) {
  const [x, z] = KIOSKS[who === 'red' ? 0 : 1]!;
  Object.assign(take(), { state: 'fly', who, slot, age: 0, x, y: 2, z });
}

function arrive(card: Card) {
  const { round, slots } = useBooking.getState();
  const { slot, who } = card;
  Object.assign(card, { age: 0, x: slotX(slot), y: FACE.y, z: FACE.z });
  if (round === 0) return save(card);
  if (slots[slot] !== 'open') {
    refuse(card);
    if (who === 'you') say('Refused. Someone was first.');
    return;
  }
  stick(card, 0);
  setSlot(slot, who);
  const { worth, score } = useBooking.getState();
  useBooking.setState({ score: { ...score, [who]: score[who] + worth[slot]! } });
  if (who === 'you') sound.good();
  else sound.tick();
}

/** The simple page: it looks, finds the slot free, and saves a moment later. That is the mistake. */
function save(card: Card) {
  if (useBooking.getState().slots[card.slot] === 'double' || cardsOn(card.slot, 'stuck').length > 0)
    return refuse(card);
  const saving = cardsOn(card.slot, 'saving').length;
  if (card.who === 'you' && saving > 0) return refuse(card);
  card.place = saving;
  card.state = 'saving';
  sound.tick();
  if (card.who === 'you') {
    setSlot(card.slot, 'saving');
    wall.slots[card.slot]!.others = [{ at: MOMENT, who: 'red' }];
    say('The page saw a free slot and is saving yours. That takes a moment.');
  } else say('Red pressed too. Yours isn’t saved yet, so the page still sees a free slot.');
}

function stick(card: Card, place: number) {
  card.state = 'stuck';
  card.place = place;
  card.age = 0;
  const color = card.who === 'you' ? PAINT.sand : PAINT.steel;
  spawnBurst({ x: card.x, y: 1.6, z: card.z + 0.4 }, 12, 4, { color, size: 0.12, life: 0.5 });
}

function refuse(card: Card) {
  card.state = 'refused';
  const side = Math.random() - 0.5;
  Object.assign(card, { vx: side * 7, vy: 2 + Math.random() * 3.5, vz: 3.5 + Math.random() * 4.5 });
  sound.refuse();
  useBooking.setState((s) => ({ refused: s.refused + 1 }));
}

/** How far the first request is with being saved, from 0 to 1. */
export const progress = () =>
  Math.min(1, Math.max(0, ...cardsOn(middle(), 'saving').map((c) => c.age)) / SAVE);

/** Once a frame, in game time. */
export function tickBooking(dt: number) {
  const s = useBooking.getState();
  if (s.stage === 'off') return;
  for (const slot of wall.slots) {
    slot.age += dt;
    slot.shake += dt;
  }
  for (const c of wall.cards) if (c.state !== 'none') move(c, dt);
  if (s.stage !== 'run') return;
  if (wall.over > 0) {
    wall.over -= dt;
    if (wall.over <= 0) finishRound();
    return;
  }
  if (wall.lock > 0) {
    wall.lock = Math.max(0, wall.lock - dt);
    if (wall.lock === 0) say('');
  }
  // the others press
  wall.slots.forEach((slot, i) => {
    while (slot.others[0] && slot.age >= slot.others[0].at) send(slot.others.shift()!.who, i);
  });
  if (s.round > 0) race(dt);
}

function move(c: Card, dt: number) {
  c.age += dt;
  if (c.state === 'fly') {
    const [x, z] = KIOSKS[c.who === 'red' ? 0 : 1]!;
    const k = Math.min(1, c.age / FLIGHT);
    c.x = x + (slotX(c.slot) - x) * k;
    c.y = 2 + (FACE.y - 2) * k + Math.sin(k * Math.PI) * 1.2;
    c.z = z + (FACE.z - z) * k;
    if (k === 1) arrive(c);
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
    const place = cardsOn(c.slot, 'stuck').length;
    stick(c, place);
    sound.good();
    if (place === 0) return;
    // both are in, and the page never noticed
    setSlot(c.slot, 'double');
    kick(0.4);
    sound.bad();
    say('Both of you got 11:00.');
    wall.over = 2;
  }
}

/** Slots open, get taken and close again, a little faster all the time. */
function race(dt: number) {
  wall.clock += dt;
  const left = Math.max(0, Math.ceil(RACE - wall.clock));
  if (left !== useBooking.getState().left) useBooking.setState({ left });
  if (wall.clock >= RACE) {
    wall.over = 1.2;
    say('Time is up.');
    sound.deliver(true);
    return;
  }
  const pace = PACE.find((p) => wall.clock < p.until) ?? PACE[2];
  useBooking.getState().slots.forEach((state, i) => {
    const slot = wall.slots[i]!;
    if (state === 'soon' && slot.age >= SOON) {
      setSlot(i, 'open');
      sound.dial(0.8);
      const { you, red, blue } = useBooking.getState().score;
      const hurry = MathUtils.clamp((you - Math.max(red, blue)) * HURRY, -0.3, 0.2);
      const reaction = Math.max(0.2, pace.from + Math.random() * (pace.to - pace.from) - hurry);
      const first: Who = Math.random() < 0.5 ? 'red' : 'blue';
      slot.others = [{ at: reaction, who: first }];
      // now and then both want the same one
      if (Math.random() < 0.35)
        slot.others.push({ at: reaction + 0.12, who: first === 'red' ? 'blue' : 'red' });
    } else if ((state === 'you' || state === 'red' || state === 'blue') && slot.age >= TAKEN) {
      for (const c of cardsOn(i, 'stuck')) c.state = 'none';
      setSlot(i, 'closed');
    }
  });
  wall.wait -= dt;
  if (wall.wait > 0 || wall.clock > RACE - SOON - 1) return;
  wall.wait = pace.every;
  const { slots, worth } = useBooking.getState();
  const free = slots.flatMap((state, i) => (state === 'closed' ? [i] : [])).sort(() => Math.random() - 0.5);
  const chosen = free.slice(0, Math.min(pace.open, show.count - 1));
  // when several open together, one of them counts double
  const best = chosen.length > 1 ? chosen[0] : -1;
  useBooking.setState({ worth: worth.map((w, i) => (chosen.includes(i) ? (i === best ? 2 : 1) : w)) });
  for (const i of chosen) setSlot(i, 'soon');
}
