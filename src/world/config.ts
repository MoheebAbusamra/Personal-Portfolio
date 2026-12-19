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

/** A problem guarding a zone. Code bugs look like bugs, the rest like warning signs. */
export interface Problem {
  label: string;
  kind: 'bug' | 'issue';
}

export interface ZoneConfig {
  id: PairId;
  /** Plain name, readable before the zone opens. */
  name: string;
  /** One word, for the progress row on phones. */
  short: string;
  /** What is inside, in a few words. */
  about: string;
  /** Centre of the zone platform on the ground plane. */
  position: [x: number, z: number];
  /** Problems the visitor shoots to open the zone. */
  targets: Problem[];
  /** Wall radius, when the zone needs more room than ZONE_RADIUS. */
  radius?: number;
}

export const ZONE_RADIUS = 8;

export const zoneRadius = (zone: ZoneConfig) => zone.radius ?? ZONE_RADIUS;

export const ZONES: readonly ZoneConfig[] = [
  {
    id: 'tables',
    name: 'Data Science Lab',
    short: 'data',
    about: 'models that learn from tables',
    position: [-31, 1],
    targets: [
      { label: 'outlier', kind: 'issue' },
      { label: 'null value', kind: 'bug' },
      { label: 'data leak', kind: 'bug' },
    ],
  },
  {
    id: 'products',
    name: 'Product Studio',
    short: 'product',
    about: 'full stack products in production',
    position: [34, 1],
    // three displays need more floor than two
    radius: 10.5,
    targets: [
      { label: 'bug', kind: 'bug' },
      { label: 'race condition', kind: 'bug' },
      { label: 'no-show', kind: 'issue' },
    ],
  },
  {
    id: 'robots',
    name: 'Robotics Bay',
    short: 'robotics',
    about: 'robots that learn to move',
    position: [0, -38],
    targets: [
      { label: 'collision', kind: 'issue' },
      { label: 'nan reward', kind: 'bug' },
      { label: 'overfit', kind: 'issue' },
    ],
  },
];

export const PLAYER = {
  spawn: [0, 1.2, 3] as [number, number, number],
  /** Looking away from the camera, at the Robotics Bay. */
  spawnYaw: Math.PI,
  speed: 6.5,
  sprint: 10,
  /** The capsule reaches from the ground to the top of the robot's head. */
  radius: 0.72,
  halfHeight: 0.4,
  fireCooldown: 0.13,
  /** Holding the trigger this long charges the strong shot. */
  chargeTime: 0.55,
  /** A short burst that also slips through attacks. */
  dash: { speed: 24, time: 0.17, cooldown: 0.75 },
  range: 45,
  /** Height of the blaster above the ground, where shots start. */
  muzzleHeight: 1.7,
  /** Car form: faster, no blaster. */
  carSpeed: 12,
  carSprint: 17,
  /** Turning back into the robot faster than this leaps instead of stopping. */
  leapSpeed: 7,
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
export const SHEET = { minX: -44, maxX: 47, minZ: -61, maxZ: 17 };
