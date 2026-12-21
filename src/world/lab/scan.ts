/**
 * The scanner challenge. People ride past a scanner that guesses how likely each
 * one is to earn a lot, and the visitor shoots the scale to say from where on
 * somebody gets a call. A call to a high earner makes five points, any other
 * call loses one. The practice round stops the belt to explain what just
 * happened, then sixty people come. The store holds what the panels show,
 * `belt` what moves.
 */
import { create } from 'zustand';
import { crowd, cutoffAt, onTest, outcome, STEPS, stepOf, type Outcome, type Person } from '@/lib/cutoff';
import { leaveChallenge, openChallenge, register } from '../challenge';
import { PAINT, spawnBurst, spawnRing } from '../fx';
import { mode, orders } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { SCAN_PAD, STAGE } from './layout';

export const PEOPLE = 60;
export const HIGH = 5;
/** The practice crowd: where each one lands on the scale, and if they earn a lot. */
const PRACTICE: readonly (readonly [step: number, high: boolean])[] = [
  [13, true],
  [5, false],
  [15, true],
  [14, false],
  [8, false],
  [3, false],
  [12, true],
  [10, false],
  [6, false],
];
/** Too far right on purpose, so the first person shows what the line is for. */
const FIRST_LINE = 17;
/** Height of the belt people stand on. */
export const BELT_TOP = 0.87;
const RIDE = 3.3;
/** Where the arch stands on the belt, from the middle. */
export const ARCH = -3;
const EDGE = 8.6;

export type Verdict = 'found' | 'missed' | 'wasted' | 'fine';

export interface Rider extends Person {
  /** Along the belt, from the middle. */
  x: number;
  verdict: Verdict | null;
  /** Seconds since the scan. */
  since: number;
  step: number;
  /** How many lie below its cube, once it was scanned. */
  height: number;
}

export type ScanStage = 'off' | 'brief' | 'run' | 'end';

interface ScanState {
  stage: ScanStage;
  round: number;
  /** The step of the scale from which on people get a call. */
  cutoff: number;
  scanned: number;
  found: number;
  missed: number;
  wasted: number;
  /** What just happened, in words. Only the practice explains. */
  note: string;
  /** Points of the practice, and the finished round. */
  practice: number;
  result: Outcome | null;
  /** The most that one line, never moved, makes with the same people. */
  best: Outcome | null;
}

const fresh = { scanned: 0, found: 0, missed: 0, wasted: 0, note: '' };
const start = { round: 0, cutoff: FIRST_LINE, ...fresh, practice: 0, result: null, best: null };

export const useScan = create<ScanState>()(() => ({
  stage: 'off',
  ...start,
}));

export const belt = {
  riders: [] as Rider[],
  /** Cubes on each step of the scale. */
  stacks: new Array<number>(STEPS).fill(0),
  /** The last mistakes, for the words that rise above the arch. */
  notes: [] as { kind: Exclude<Verdict, 'fine'>; age: number }[],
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
  belt.stacks.fill(0);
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
  useScan.setState({ stage: 'brief', ...start });
  toStage();
  orders.place = { x: STAGE.x, z: STAGE.scale + 5, yaw: Math.PI, car: false };
}

register('tables', {
  pad: SCAN_PAD,
  title: 'Who gets the call?',
  kicker: 'a practice, then one round',
  line: 'A bank looks for people who earn a lot. You decide who it calls.',
  open,
  leave: () => {
    useScan.setState({ stage: 'off', ...start });
    clear();
  },
});

export const scanAgain = () => {
  leaveChallenge();
  openChallenge('tables');
};

const inPractice = (): Person[] => PRACTICE.map(([step, high]) => ({ score: cutoffAt(step) + 0.12, high }));

export function startRound() {
  clear();
  const { round } = useScan.getState();
  const people = round === 0 ? inPractice() : crowd(PEOPLE, HIGH);
  let x = ARCH - 3.4;
  belt.riders = people.map((p, i) => {
    // slow at first, then closer together
    x -= i < 10 ? 1.7 : 1.02;
    return { ...p, x, verdict: null, since: 0, step: stepOf(p.score), height: 0 };
  });
  useScan.setState({ stage: 'run', ...fresh });
  sound.count(true);
}

/** What one line makes with the people on the belt. */
function withLine(step: number): Outcome {
  const line = cutoffAt(step);
  const high = belt.riders.filter((r) => r.high);
  const missed = high.filter((r) => r.score < line).length;
  const wasted = belt.riders.filter((r) => !r.high && r.score >= line).length;
  return outcome(belt.riders.length, high.length, missed, wasted);
}

function finishRound() {
  const { round, cutoff, missed, wasted } = useScan.getState();
  const result = outcome(belt.riders.length, belt.riders.filter((r) => r.high).length, missed, wasted);
  if (round === 0) {
    clear();
    useScan.setState({ stage: 'brief', round: 1, ...fresh, practice: result.points });
    sound.rise();
    return;
  }
  const best = Array.from({ length: STEPS }, (_, step) => withLine(step)).reduce((a, b) =>
    b.points > a.points ? b : a,
  );
  useGame.getState().finishChallenge({ tables: { cutoff, cost: onTest(cutoffAt(cutoff)).cost } });
  useScan.setState({ stage: 'end', result, best });
  sound.deliver(true);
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

function scan(r: Rider) {
  const { cutoff, round } = useScan.getState();
  const call = r.score >= cutoffAt(cutoff);
  r.verdict = r.high ? (call ? 'found' : 'missed') : call ? 'wasted' : 'fine';
  r.height = belt.stacks[r.step]!++;
  const at = { x: STAGE.x + ARCH, y: 2.2, z: STAGE.belt + 0.4 };
  if (r.verdict === 'found') {
    spawnBurst(at, 16, 5, { color: PAINT.sand, size: 0.13 });
    spawnRing(at.x, STAGE.belt, 2, 0.35);
    sound.good();
  } else if (r.verdict === 'missed') sound.bad();
  else if (r.verdict === 'wasted') sound.tick();
  if (r.verdict !== 'fine') belt.notes.push({ kind: r.verdict, age: 0 });
  if (round === 0) explain(r, r.verdict);
  useScan.setState((s) => ({
    scanned: s.scanned + 1,
    found: s.found + (r.verdict === 'found' ? 1 : 0),
    missed: s.missed + (r.verdict === 'missed' ? 1 : 0),
    wasted: s.wasted + (r.verdict === 'wasted' ? 1 : 0),
  }));
}

/** Once a frame, in game time. */
export function tickScan(dt: number) {
  const { stage } = useScan.getState();
  if (stage === 'off') return;
  for (const n of belt.notes) n.age += dt;
  if (belt.notes[0] && belt.notes[0].age > 1.2) belt.notes.shift();
  if (stage !== 'run') return;
  belt.rest = Math.max(0, belt.rest - dt);
  const stands = belt.rest > 0 || belt.waitFor !== null;
  let waiting = stands;
  for (const r of belt.riders) {
    if (r.x < EDGE && !stands) r.x += RIDE * dt;
    if (r.verdict) r.since += dt;
    else if (r.x >= ARCH) scan(r);
    if (!r.verdict || r.since < 1.4) waiting = true;
  }
  if (!waiting) finishRound();
}
