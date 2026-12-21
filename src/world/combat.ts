/**
 * Fighting: who can be hit, the shots in the air, and the combo that powers up
 * the blaster. Nobody dies here. A hit throws you back and costs the combo.
 */
import type { Ray } from 'three';
import { create } from 'zustand';
import { kick, mode, orders, player } from './play';
import { sound } from './sound';

export type HitKind = 'quick' | 'charged' | 'ram' | 'shock';

export interface Hit {
  kind: HitKind;
  damage: number;
  /** The way the hit travels, unit length on the ground. */
  dx: number;
  dz: number;
  /** Where the attacker stands. */
  fromX: number;
  fromZ: number;
}

export interface Foe {
  x: number;
  y: number;
  z: number;
  radius: number;
  alive: boolean;
  /** Fighting, or still waiting for someone to come close. */
  awake: boolean;
  /** Belongs to this fight. */
  group?: string;
  /** Can not be seen, so aiming does not give it away. */
  hidden?: boolean;
  /** Shots fly past it, only bodies and cars meet it. */
  through?: boolean;
  /** Rolls away instead of standing in the way. */
  loose?: boolean;
  /** A shot aimed past it from this close still meets it, in metres. */
  magnet?: number;
  hit: (hit: Hit) => 'hit' | 'blocked' | 'dodged';
  /** A shot passed at this distance. */
  near?: (distance: number) => void;
}

export const foes = new Set<Foe>();

/** Where the last shot was meant to go on the ground, for things that are kicked there. */
export const aimed = { on: false, x: 0, z: 0 };

/** The first foe a shot meets on its way, up to `max` metres. */
export function firstFoe(x: number, z: number, dx: number, dz: number, max: number, width = 0) {
  let foe: Foe | null = null;
  let distance = max;
  for (const f of foes) {
    if (!f.alive || f.through) continue;
    const ox = f.x - x;
    const oz = f.z - z;
    const along = ox * dx + oz * dz;
    const r = f.radius + width;
    const side = Math.abs(ox * dz - oz * dx);
    if (along < -r || side > r) continue;
    const at = Math.max(0, along - Math.sqrt(r * r - side * side));
    if (at < distance) [foe, distance] = [f, at];
  }
  return foe ? { foe, distance } : null;
}

export interface Pick {
  x: number;
  y: number;
  z: number;
  hit: () => void;
}

/** Things chosen with the pointer itself, so whatever stands in front of them does not matter. */
export const pickers = new Set<(ray: Ray) => Pick | null>();

/** Tells everyone who cares how close a shot flew past them. */
export function shotPassed(x: number, z: number, dx: number, dz: number, length: number) {
  for (const f of foes) {
    if (!f.alive || !f.near) continue;
    const along = Math.max(0, Math.min(length, (f.x - x) * dx + (f.z - z) * dz));
    f.near(Math.hypot(x + dx * along - f.x, z + dz * along - f.z));
  }
}

// ---------- shots that fly instead of landing at once ----------

export interface Bolt {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  speed: number;
  /** The visitor's strong shot, or something thrown at them. */
  owner: 'player' | 'foe';
  shard: boolean;
  damage: number;
  age: number;
  live: boolean;
}

export const bolts: Bolt[] = Array.from({ length: 24 }, () => ({
  x: 0,
  y: 0,
  z: 0,
  dx: 0,
  dz: 1,
  speed: 0,
  owner: 'foe',
  shard: false,
  damage: 0,
  age: 0,
  live: false,
}));

export function throwBolt(bolt: Omit<Bolt, 'age' | 'live'>) {
  const free = bolts.find((b) => !b.live);
  if (free) Object.assign(free, bolt, { age: 0, live: true });
}

// ---------- combo ----------

const COMBO_TIME = 4;
const POWER_TIME = 7;

interface Combat {
  combo: number;
  /** How full the power meter is, 0 to 1. Drains while powered. */
  meter: number;
  powered: boolean;
  /** A NaN is loose, so the score means nothing. */
  scrambled: boolean;
  /** One line of help about what is going on. */
  tip: string;
}

export const useCombat = create<Combat>()(() => ({
  combo: 0,
  meter: 0,
  powered: false,
  scrambled: false,
  tip: '',
}));

const live = { rest: 0, meter: 0, tip: 0 };
/** Long enough to read twice. */
const TIP_TIME = 7;

/** Every hit, ram and transform in a row counts. */
export function addCombo(fill: number) {
  // a challenge keeps its own score
  if (mode.stage) return;
  live.rest = COMBO_TIME;
  const { powered, combo } = useCombat.getState();
  if (!powered) live.meter = Math.min(1, live.meter + fill);
  if (!powered && live.meter >= 1) {
    useCombat.setState({ powered: true });
    sound.powerUp();
  }
  useCombat.setState({ combo: combo + 1, meter: live.meter });
}

export function resetCombat() {
  live.rest = 0;
  live.meter = 0;
  useCombat.setState({ combo: 0, meter: 0, powered: false, scrambled: false, tip: '' });
}

export function setTip(tip: string) {
  live.tip = TIP_TIME;
  if (useCombat.getState().tip !== tip) useCombat.setState({ tip });
}

export function tickCombat(dt: number) {
  const s = useCombat.getState();
  if (s.tip) {
    live.tip -= dt;
    if (live.tip <= 0) setTip('');
  }
  if (s.powered) {
    live.meter = Math.max(0, live.meter - dt / POWER_TIME);
    if (live.meter === 0) useCombat.setState({ powered: false, meter: 0 });
  }
  if (live.rest > 0) {
    live.rest -= dt;
    if (live.rest <= 0) {
      if (!s.powered) live.meter = 0;
      useCombat.setState({ combo: 0, meter: live.meter });
    }
  }
  // the bar moves in steps of a few percent, so React has little to do
  if (Math.abs(live.meter - useCombat.getState().meter) > 0.03) useCombat.setState({ meter: live.meter });

  let scrambled = false;
  for (const f of foes) if (f.alive && f.awake && scramblers.has(f)) scrambled = true;
  if (scrambled !== s.scrambled) useCombat.setState({ scrambled });
}

/** Foes that make the score unreadable while they are awake. */
export const scramblers = new Set<Foe>();

/** The visitor gets hit. Returns false while they are safe. */
export function hurtPlayer(fromX: number, fromZ: number, force: number): boolean {
  if (player.safe > 0) return false;
  const dx = player.x - fromX;
  const dz = player.z - fromZ;
  const d = Math.hypot(dx, dz) || 1;
  orders.knock = { x: (dx / d) * force, z: (dz / d) * force };
  player.safe = 1.6;
  player.hurt = 1.2;
  live.rest = 0;
  live.meter = useCombat.getState().powered ? live.meter : 0;
  useCombat.setState({ combo: 0, meter: live.meter });
  kick(0.4);
  sound.hurt();
  return true;
}
