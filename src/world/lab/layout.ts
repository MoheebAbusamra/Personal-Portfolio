/** Where everything in the Data Science Lab stands. The hall is west of the hub, its gate looks east. */
import type { Box } from '../bay/course';
import type { Hall } from '../hall';
import type { Place } from '../models';
import type { Yard } from '../problem';

export const HALL: Hall = { minX: -64, maxX: -32, minZ: -14, maxZ: 14, gate: 'east' };

const Q = Math.PI / 2;

export const BARRIERS: readonly Place[] = [
  [-29, -9.6, 0.08],
  [-24.4, -9.8, -0.05],
  [-23.4, 3.4, 1.1],
  [-28.6, 11.4, -0.06],
  [-24, 11.6, 0.1],
  [-20.2, 11, -0.2],
];
export const DRUMS: readonly Place[] = [
  [-20.6, -9.4],
  [-19.7, -8.8, 0.6],
  [-30.7, -5.6, 0.4],
  [-30.6, 11.8],
  [-34, -12.4],
  [-35, -12.6, 0.8],
  [-34.2, 12.4],
];

const YARD_BOXES: readonly Box[] = [
  ...BARRIERS.map(([x, z, yaw = 0]) => ({ x, z, yaw, hx: 1.5, hz: 0.38 })),
  ...DRUMS.slice(0, 4).map(([x, z]) => ({ x, z, yaw: 0, hx: 0.4, hz: 0.4 })),
];

export const YARD: Yard = { minX: -30, maxX: -17.6, minZ: -9.2, maxZ: 10.8, boxes: YARD_BOXES };

/** Where each problem waits, in the order of the zone's targets. */
export const HOMES = [
  [-28, -6.2],
  [-20, -4.4],
  [-27.6, 7.6],
] as const;

/** Where the two projects stand, on both sides of the gate. */
export const DISPLAYS: readonly [x: number, z: number][] = [
  [-37.6, -7.6],
  [-37.6, 7.4],
];

/** The middle of the scanner challenge. */
export const STAGE = { x: -51, belt: -10.6, stacks: -7.9, scale: -6.2 };
export const SCAN_PAD = { x: STAGE.x, z: 1.6 };

export const RACKS: readonly Place[] = [
  ...[-6.6, -5.2, -3.8].map((z): Place => [-62.9, z, Q]),
  ...[3.8, 5.2, 6.6, 8, 9.4].map((z): Place => [-62.9, z, Q]),
];
export const BENCHES: readonly Place[] = [
  [-57.2, 9.6, Math.PI],
  [-51, 10.4, Math.PI],
  [-44.8, 9.6, Math.PI],
];
export const LAMPS: readonly Place[] = [
  [-31.2, -11, 0.5],
  [-17.2, -8, -0.9],
  [-17.2, 9.6, -2.2],
  [-62.8, -9, Q],
  [-62.8, 1.2, Q],
  [-41.4, 12.9, Math.PI],
  [-54.2, 12.9, Math.PI],
];
export const SCREENS: readonly Place[] = [
  [-57.6, -13.1],
  [-51, -13.1],
  [-44.4, -13.1],
];
export const BELTS: readonly Place[] = [-6, 0, 6].map((x): Place => [STAGE.x + x, STAGE.belt]);
