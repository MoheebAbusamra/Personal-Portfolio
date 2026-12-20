/**
 * The scanner challenge. Sixty people ride past a scanner that gives each one a
 * score, and the visitor shoots the scale to say from which score on somebody
 * gets a call. Round one counts right decisions, round two counts what the
 * mistakes cost. The store holds what the panels show, `belt` what moves.
 */
import { create } from 'zustand';
import { crowd, cutoffAt, onTest, outcome, STEPS, stepOf, type Outcome, type Person } from '@/lib/cutoff';
import { leaveChallenge, openChallenge, register } from '../challenge';
import { PAINT, spawnBurst, spawnRing } from '../fx';
import { mode, orders } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { SCAN_PAD, STAGE } from './layout';

export const ROUNDS = 2;
export const PEOPLE = 60;
export const HIGH = 5;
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

export type ScanStage = 'off' | 'brief' | 'run' | 'result' | 'end';

interface ScanState {
  stage: ScanStage;
  round: number;
  /** The step of the scale from which on people get a call. */
  cutoff: number;
  scanned: number;
  found: number;
  missed: number;
  wasted: number;
  results: { outcome: Outcome; cutoff: number }[];
}

const fresh = { scanned: 0, found: 0, missed: 0, wasted: 0 };

export const useScan = create<ScanState>()(() => ({
  stage: 'off',
  round: 0,
  cutoff: 8,
  ...fresh,
  results: [],
}));

export const belt = {
  riders: [] as Rider[],
  /** Cubes on each step of the scale. */
  stacks: new Array<number>(STEPS).fill(0),
  /** The last mistakes, for the words that rise above the arch. */
  notes: [] as { kind: 'missed' | 'wasted'; age: number }[],
  rest: 0,
};

/** Portrait screens get a narrower scale. */
export const size = { k: 1 };
export const stepX = (step: number) => STAGE.x + (step - (STEPS - 1) / 2) * 0.7 * size.k;

function clear() {
  belt.riders = [];
  belt.stacks.fill(0);
  belt.notes = [];
  belt.rest = 0;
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
  useScan.setState({ stage: 'brief', round: 0, cutoff: 8, ...fresh, results: [] });
  toStage();
  orders.place = { x: STAGE.x, z: STAGE.scale + 5, yaw: Math.PI, car: false };
}

register('tables', {
  pad: SCAN_PAD,
  title: 'Set the cutoff',
  kicker: 'two short rounds',
  line: 'Sixty people, five high earners. Decide who gets a call.',
  open,
  leave: () => {
    useScan.setState({ stage: 'off', round: 0, ...fresh, results: [] });
    clear();
  },
});

export const scanAgain = () => {
  leaveChallenge();
  openChallenge('tables');
};

export function startRound() {
  clear();
  let x = ARCH - 5;
  belt.riders = crowd(PEOPLE, HIGH).map((p, i) => {
    // slow at first, then closer together
    x -= i < 10 ? 1.5 : 1.02;
    return { ...p, x, verdict: null, since: 0, step: stepOf(p.score), height: 0 };
  });
  useScan.setState({ stage: 'run', ...fresh });
  sound.count(true);
}

export function nextRound() {
  const { round, results } = useScan.getState();
  clear();
  if (round + 1 >= ROUNDS) {
    const cutoff = results[round]?.cutoff ?? 0;
    useGame.getState().finishChallenge({ tables: { cutoff, cost: onTest(cutoffAt(cutoff)).cost } });
    useScan.setState({ stage: 'end' });
    return;
  }
  useScan.setState({ stage: 'brief', round: round + 1, ...fresh });
  sound.rise();
}

/** A shot on the scale. */
export function setCutoff(step: number) {
  if (useScan.getState().cutoff === step) return;
  useScan.setState({ cutoff: step });
  sound.dial(step / (STEPS - 1));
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
  } else if (r.verdict === 'missed') {
    sound.bad();
    belt.notes.push({ kind: 'missed', age: 0 });
  } else if (r.verdict === 'wasted') {
    sound.tick();
    if (round > 0) belt.notes.push({ kind: 'wasted', age: 0 });
  }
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
  let waiting = false;
  for (const r of belt.riders) {
    if (r.x < EDGE) r.x += RIDE * dt;
    if (r.verdict) r.since += dt;
    else if (r.x >= ARCH) scan(r);
    if (!r.verdict || r.since < 1.4) waiting = true;
  }
  if (waiting) return;
  const s = useScan.getState();
  const result = { outcome: outcome(PEOPLE, HIGH, s.missed, s.wasted), cutoff: s.cutoff };
  useScan.setState({ stage: 'result', results: [...s.results.slice(0, s.round), result] });
  sound.deliver(true);
}
