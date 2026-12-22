/**
 * Static layout of the game world. Units are metres, +x right, -z away from
 * the camera. The hub sits at the origin, with a zone to the left, one to the
 * right, and the Robotics Bay straight ahead.
 */
import type { PairId } from '@/data/pairs';

export const COLORS = {
  ground: '#0b1b36',
  panel: '#0e2246',
  cyan: '#5cc8ff',
  ink: '#dcebff',
  muted: '#8ba6cc',
  sand: '#e8d9b5',
} as const;

/** A problem guarding a zone. */
export interface Problem {
  label: string;
}

export interface ZoneConfig {
  id: PairId;
  /** Plain name, readable before the zone opens. */
  name: string;
  /** One word, for the progress row on phones. */
  short: string;
  /** What is inside, in a few words. */
  about: string;
  /** The middle of its hall. */
  position: [x: number, z: number];
  /** Problems the visitor shoots to open the zone. */
  targets: Problem[];
}

export const ZONES: readonly ZoneConfig[] = [
  {
    id: 'tables',
    name: 'Data Science Lab',
    short: 'data',
    about: 'models that learn from tables',
    position: [-48, 0],
    targets: [{ label: 'outlier' }, { label: 'null value' }, { label: 'data leak' }],
  },
  {
    id: 'products',
    name: 'Product Studio',
    short: 'product',
    about: 'full stack products in production',
    position: [48, 0],
    targets: [{ label: 'bug' }, { label: 'race condition' }, { label: 'no-show' }],
  },
  {
    id: 'robots',
    name: 'Robotics Bay',
    short: 'robotics',
    about: 'robots that learn to move',
    position: [0, -38],
    targets: [{ label: 'collision' }, { label: 'nan reward' }, { label: 'overfit' }],
  },
];

export const PLAYER = {
  spawn: [0, 1.2, 3] as [number, number, number],
  /** Looking away from the camera, at the Robotics Bay. */
  spawnYaw: Math.PI,
  speed: 5,
  /** Holding Shift. */
  sprint: 7.6,
  /** The capsule reaches from the ground to the top of the robot's head. */
  radius: 0.72,
  halfHeight: 0.4,
  fireCooldown: 0.13,
  /** Holding the trigger this long charges the strong shot. */
  chargeTime: 0.55,
  range: 45,
  /** Height of the blaster above the ground, where shots start. */
  muzzleHeight: 1.7,
  /** Car form: faster, no blaster. */
  carSpeed: 9,
  carSprint: 13.5,
  /** Turning back into the robot faster than this leaps instead of stopping. */
  leapSpeed: 6,
  /** Seconds to transform either way. */
  transformTime: 1.05,
};

export const CAMERA = {
  /** Robot form: fixed angle from above, so the pointer can aim on the ground. */
  offset: [0, 10.4, 9.4] as [number, number, number],
  follow: 5,
  /** Car form: behind and above the car, turning with it. */
  chase: { distance: 7.8, height: 3.1, lookAhead: 0.3 },
};

/** The edges of the drawing sheet. */
export const SHEET = { minX: -69, maxX: 69, minZ: -61, maxZ: 19 };

/** The physics layer of the floor, so the player can leave it out. */
export const FLOOR_LAYER = 1;
