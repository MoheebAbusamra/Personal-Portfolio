/**
 * The one challenge inside each zone. Whoever runs one registers it here, so
 * the ring on the floor, the card, the E key and Escape work the same for all.
 */
import { create } from 'zustand';
import { resetCombat, setTip } from './combat';
import { mode, orders } from './play';
import { sound } from './sound';
import type { PairId } from '@/data/pairs';

export interface Challenge {
  /** The ring to step on. */
  pad: { x: number; z: number };
  title: string;
  kicker: string;
  line: string;
  open: () => void;
  leave: () => void;
}

export const PAD_RADIUS = 1.9;

interface State {
  /** The zone whose challenge runs. */
  active: PairId | null;
  /** The zone whose ring the visitor stands on. */
  near: PairId | null;
}

export const useChallenge = create<State>()(() => ({ active: null, near: null }));

const known = new Map<PairId, Challenge>();

export function register(zone: PairId, challenge: Challenge) {
  known.set(zone, challenge);
}

export const challengeOf = (zone: PairId | null) => (zone ? known.get(zone) : undefined);

export function setNear(zone: PairId | null) {
  if (useChallenge.getState().near !== zone) useChallenge.setState({ near: zone });
}

export function openChallenge(zone: PairId) {
  const challenge = known.get(zone);
  if (!challenge) return;
  resetCombat();
  setTip('');
  useChallenge.setState({ active: zone, near: null });
  challenge.open();
  sound.rise();
}

/** Back to the ring, free to walk. */
export function leaveChallenge() {
  const challenge = challengeOf(useChallenge.getState().active);
  if (!challenge) return;
  challenge.leave();
  Object.assign(mode, { control: 'free', cargo: false, overhead: null, stage: null });
  orders.place = { ...behindPad(challenge), yaw: Math.PI, car: false };
  useChallenge.setState({ active: null });
}

/** A little south of the ring, where nothing starts by itself. */
export const behindPad = ({ pad }: Challenge) => ({ x: pad.x, z: pad.z + 3 });
