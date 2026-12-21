/**
 * Static layout of the game world. Units are metres, +x right, -z away from
 * the camera. The hub sits at the origin, the three zones around it.
 */
import type { PairId } from '@/data/pairs';

export const COLORS = {
  ground: '#0b1b36',
  panel: '#0e2246',
  cyan: '#5cc8ff',
  ink: '#dcebff',
  muted: '#8ba6cc',
  orange: '#ff7a45',
} as const;

export interface ZoneConfig {
  id: PairId;
  name: string;
  /** Centre of the zone platform on the ground plane. */
  position: [x: number, z: number];
  /** Problems the visitor shoots to open the zone. */
  targets: string[];
}

export const ZONE_RADIUS = 8;

export const ZONES: readonly ZoneConfig[] = [
  {
    id: 'tables',
    name: 'Observatory',
    position: [-21, -16],
    targets: ['outlier', 'null value', 'data leak'],
  },
  {
    id: 'products',
    name: 'Workshop',
    position: [21, -16],
    targets: ['bug', 'race condition', 'merge conflict'],
  },
  {
    id: 'robots',
    name: 'Robotics Bay',
    position: [0, 24],
    targets: ['collision', 'nan reward', 'overfit'],
  },
];

export const PLAYER = {
  spawn: [0, 1.2, 4] as [number, number, number],
  speed: 6.5,
  sprint: 10,
  radius: 0.45,
  halfHeight: 0.5,
  fireCooldown: 0.16,
  range: 45,
  /** Height of the blaster above the ground, where shots start. */
  muzzleHeight: 1.45,
};

export const CAMERA = {
  offset: [0, 12, 10.5] as [number, number, number],
  follow: 5,
};
