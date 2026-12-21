/**
 * The scanner challenge, a contest between two banks. People ride past a
 * scanner that guesses how likely each one is to earn a lot, and land on a
 * scale. A moment later everyone right of a bank's line gets its call. A call
 * to a high earner makes five points, any other call loses one.
 *
 * The practice stops the belt to explain what just happened. Then four groups
 * come, and the model guesses too high for one and too low for the next, so the
 * line has to move with them. The other bank notices that a few people late.
 * The store holds what the panels show, `belt` what moves.
 */
import { create } from 'zustand';
import { MISS, quantile, STEPS } from '@/lib/cutoff';
import { leaveChallenge, openChallenge, register } from '../challenge';
import { PAINT, spawnBurst, spawnRing } from '../fx';
import { mode, orders } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { SCAN_PAD, STAGE } from './layout';

/** Everybody in a group, and how many of them earn a lot. */
const GROUP = 15;
const HIGH = 4;
/** Where each group lands compared to the first one, in steps. */
const GROUPS = [
  { shift: 0, note: 'The first group. Everyone lands where the practice did.' },
  { shift: 6, note: 'New group! The model guesses too high for them. Move your line right.' },
  { shift: -5, note: 'New group! The model guesses too low for them. Move your line left.' },
  { shift: 5, note: 'Last group. Nobody knows how the model does here, so watch where the gold lands.' },
] as const;
export const ROUNDS = GROUPS.length;
export const PEOPLE = GROUP * ROUNDS;
/** The middle of the two hills in the first group, how wide they are, and the line between them. */
const LOW_AT = 7;
const HIGH_AT = 14;
const WIDE = 2.3;
const GOOD_LINE = 12;
/** So many people of a new group pass before the other bank moves its line. */
const LATE = 7;

/** The practice crowd: where each one lands on the scale, and if they earn a lot. */
const PRACTICE: readonly (readonly [step: number, high: boolean])[] = [
  [13, true],
  [5, false],
  [15, true],
  [14, false],
  [7, false],
  [12, true],
];
/** Too far right on purpose, so the first person shows what the line is for. */
const FIRST_LINE = 17;

/** Height of the belt people stand on. */
export const BELT_TOP = 0.87;
const RIDE = 3.3;
/** Where the arch stands on the belt, from the middle. */
export const ARCH = -3;
const EDGE = 8.6;
/** Seconds from the scan to the call. Until then nobody knows what somebody earns. */
export const DECIDE = 1.15;
/** Seconds until a cube makes room for newer ones. */
const STAYS = 6;

export type Verdict = 'found' | 'missed' | 'wasted' | 'fine';

export interface Rider {
  group: number;
  step: number;
  high: boolean;
  /** Along the belt, from the middle. */
  x: number;
  scanned: boolean;
  verdict: Verdict | null;
  /** Seconds since the scan. */
  since: number;
  /** How many cubes lie below its own, on the way there. */
  height: number;
}

export type ScanStage = 'off' | 'brief' | 'run' | 'end';
export interface Points {
  you: number;
  rival: number;
}

interface ScanState {
  stage: ScanStage;
  /** The practice is round 0. */
  round: number;
  group: number;
  /** The step of the scale from which on people get a call, for both banks. */
  cutoff: number;
  rival: number;
  /** People who are decided. */
  done: number;
  points: Points;
  /** The points of each group. */
  groups: Points[];
  /** What just happened, in words. */
  note: string;
}

const none = (): Points => ({ you: 0, rival: 0 });
const fresh = () => ({
  group: 0,
  rival: GOOD_LINE,
  done: 0,
  points: none(),
  groups: GROUPS.map(none),
  note: '',
});

export const useScan = create<ScanState>()(() => ({
  stage: 'off',
  round: 0,
  cutoff: FIRST_LINE,
  ...fresh(),
}));

export const belt = {
  riders: [] as Rider[],
  /** The last calls, for the words that rise above the scale. */
  notes: [] as { kind: Exclude<Verdict, 'fine'>; step: number; age: number }[],
  /** Seconds the belt still stands, so the words can be read. */
  rest: 0,
  /** It stands until the line is at this step or further left. */
  waitFor: null as number | null,
  told: new Set<Verdict>(),
};

/** Portrait screens get a narrower scale. */
export const size = { k: 1 };
export const stepX = (step: number) => STAGE.x + (step - (STEPS - 1) / 2) * 0.7 * size.k;

function clear() {
  belt.riders = [];
  belt.notes = [];
  belt.rest = 0;
  belt.waitFor = null;
  belt.told.clear();
}

function toStage() {
  const tall = window.innerHeight > window.innerWidth;
  size.k = tall ? 0.62 : 1;
  const half = 7.4 * size.k;
  mode.control = 'free';
  mode.stage = {
    minX: STAGE.x - half,
    maxX: STAGE.x + half,
    minZ: STAGE.scale + 2.4,
    maxZ: STAGE.scale + 7,
    x: STAGE.x,
    z: tall ? -4 : -5.4,
    width: 15.6 * size.k,
    aim: 0.5,
  };
}

function open() {
  clear();
  useScan.setState({ stage: 'brief', round: 0, cutoff: FIRST_LINE, ...fresh() });
  toStage();
  orders.place = { x: STAGE.x, z: STAGE.scale + 5, yaw: Math.PI, car: false };
}

register('tables', {
  pad: SCAN_PAD,
  title: 'Who gets the call?',
  kicker: 'you against another bank',
  line: 'Two banks look for people who earn a lot. Call the right ones before the other bank does better.',
  open,
  leave: () => {
    useScan.setState({ stage: 'off', round: 0, cutoff: FIRST_LINE, ...fresh() });
    clear();
  },
});

/** Straight to the contest. Whoever plays again knows the rules. */
export const scanAgain = () => {
  leaveChallenge();
  openChallenge('tables');
  useScan.setState({ round: 1, cutoff: GOOD_LINE });
};

const rider = (group: number, step: number, high: boolean): Rider => {
  const place = Math.max(0, Math.min(STEPS - 1, Math.round(step)));
  return { group, step: place, high, x: 0, scanned: false, verdict: null, since: 0, height: 0 };
};

/** Two hills of people, always the same shape, in a random order. */
function makeGroup(shift: number, group: number): Rider[] {
  const hill = (count: number, middle: number, high: boolean) =>
    Array.from({ length: count }, (_, i) => {
      const jitter = 0.5 + (Math.random() - 0.5) * 0.7;
      return rider(group, middle + shift + quantile((i + jitter) / count) * WIDE, high);
    });
  const all = [...hill(GROUP - HIGH, LOW_AT, false), ...hill(HIGH, HIGH_AT, true)];
  for (let i = all.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [all[i], all[k]] = [all[k]!, all[i]!];
  }
  // one high earner comes early, so being late with the line costs something
  const first = all.findIndex((r) => r.high);
  const early = 1 + Math.floor(Math.random() * 4);
  if (first > early) [all[early], all[first]] = [all[first]!, all[early]!];
  return all;
}

export function startRound() {
  clear();
  const practice = useScan.getState().round === 0;
  let x = ARCH - 4;
  if (practice)
    belt.riders = PRACTICE.map(([step, high]) => ({ ...rider(0, step, high), x: (x -= 4.4) + 3 }));
  else
    belt.riders = GROUPS.flatMap(({ shift }, group) => {
      // room between the groups, to read what changes
      x -= group > 0 ? 7 : 0;
      return makeGroup(shift, group).map((r) => ({ ...r, x: (x -= 1.5) }));
    });
  useScan.setState({ stage: 'run', ...fresh(), note: practice ? '' : GROUPS[0].note });
  sound.count(true);
}

function finishRound() {
  const { round, points } = useScan.getState();
  if (round === 0) {
    clear();
    useScan.setState({ stage: 'brief', round: 1, cutoff: GOOD_LINE, note: '' });
    sound.rise();
    return;
  }
  useGame.getState().finishChallenge({ tables: points });
  useScan.setState({ stage: 'end', note: '' });
  sound.deliver(points.you > points.rival);
}

/** A shot on the scale. */
export function setCutoff(step: number) {
  if (useScan.getState().cutoff === step) return;
  useScan.setState({ cutoff: step });
  if (belt.waitFor !== null && step <= belt.waitFor) {
    belt.waitFor = null;
    belt.rest = 2.6;
    useScan.setState({ note: 'That’s it. From now on, everyone who lands right of your line gets a call.' });
  }
  sound.dial(step / (STEPS - 1));
}

/** The first time something happens in the practice, the belt stops and says what it means. */
const MEANS: Record<Verdict, string> = {
  found: 'Gold and right of your line: this person got a call and earns a lot. Plus 5.',
  wasted: 'Blue and right of your line: this person got a call but doesn’t earn a lot. Minus 1.',
  missed:
    'Gold means this person earns a lot. But they are left of your line, so nobody called. Hit a plate left of the gold cube to move your line.',
  fine: 'Blue and left of your line: doesn’t earn a lot and got no call. That’s what you want.',
};

function explain(r: Rider, verdict: Verdict) {
  if (belt.told.has(verdict)) return;
  belt.told.add(verdict);
  belt.rest = 3.6;
  if (verdict === 'missed') belt.waitFor = r.step;
  useScan.setState({ note: MEANS[verdict] });
}

/** The first of a new group stands under the arch. */
function meet(group: number) {
  if (group === useScan.getState().group) return;
  useScan.setState({ group, note: GROUPS[group]!.note });
  sound.rise();
}

/** Still on the scale. Old cubes and those of the group before make room. */
export const lies = (r: Rider) =>
  r.scanned && (useScan.getState().round === 0 || (r.since < STAYS && r.group === useScan.getState().group));

const worth = (r: Rider, line: number) => (r.step < line ? 0 : r.high ? MISS : -1);

function decide(r: Rider) {
  const { cutoff, round, group, points, groups, done } = useScan.getState();
  let { rival } = useScan.getState();
  // the other bank finds the good line, but only after a few people
  const passed = belt.riders.filter((o) => o.group === r.group && o.verdict).length;
  const better = GOOD_LINE + GROUPS[r.group]!.shift;
  if (round > 0 && passed >= LATE && rival !== better) rival = better;

  const call = r.step >= cutoff;
  r.verdict = r.high ? (call ? 'found' : 'missed') : call ? 'wasted' : 'fine';
  if (r.verdict === 'found') {
    spawnBurst({ x: stepX(r.step), y: 1.2, z: STAGE.stacks }, 14, 4, { color: PAINT.sand, size: 0.12 });
    spawnRing(stepX(r.step), STAGE.stacks, 1.4, 0.35);
    sound.good();
  } else if (r.verdict === 'missed') sound.bad();
  else if (r.verdict === 'wasted') sound.tick();
  if (r.verdict !== 'fine') belt.notes.push({ kind: r.verdict, step: r.step, age: 0 });
  if (round === 0) explain(r, r.verdict);

  const add = { you: worth(r, cutoff), rival: round > 0 ? worth(r, rival) : 0 };
  const plus = (p: Points): Points => ({ you: p.you + add.you, rival: p.rival + add.rival });
  useScan.setState({
    rival,
    done: done + 1,
    points: plus(points),
    groups: groups.map((g, i) => (i === (round > 0 ? r.group : group) ? plus(g) : g)),
  });
}

/** Once a frame, in game time. */
export function tickScan(dt: number) {
  const { stage } = useScan.getState();
  if (stage === 'off') return;
  for (const n of belt.notes) n.age += dt;
  while (belt.notes[0] && belt.notes[0].age > 1.2) belt.notes.shift();
  if (stage !== 'run') return;
  belt.rest = Math.max(0, belt.rest - dt);
  const stands = belt.rest > 0 || belt.waitFor !== null;
  let waiting = stands;
  for (const r of belt.riders) {
    if (r.x < EDGE && !stands) r.x += RIDE * dt;
    if (r.verdict || (r.scanned && !stands)) r.since += dt;
    if (!r.scanned && r.x >= ARCH) {
      meet(r.group);
      r.scanned = true;
    } else if (r.scanned && !r.verdict && r.since >= DECIDE) decide(r);
    if (!r.verdict || r.since < DECIDE + 1.4) waiting = true;
  }
  if (!waiting) finishRound();
}
