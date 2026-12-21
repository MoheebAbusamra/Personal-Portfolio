/** Where everything in the Product Studio stands. The hall is east of the hub, its gate looks west. */
import type { Box } from '../bay/course';
import type { Hall } from '../hall';
import type { Place } from '../models';
import type { Yard } from '../problem';

export const HALL: Hall = { minX: 32, maxX: 64, minZ: -14, maxZ: 14, gate: 'west' };

const Q = Math.PI / 2;

export const BARRIERS: readonly Place[] = [
  [28.8, -9.8, -0.06],
  [24.2, -9.6, 0.08],
  [23.6, -3.2, -1.1],
  [29, 11.4, 0.08],
  [24.4, 11.6, -0.06],
  [20.4, 11, 0.2],
];
/** Boxes with metal leaves, in the yard and in the hall. */
export const PLANTS: readonly Place[] = [
  [20.2, -9.2],
  [30.7, -5.7, 0.8],
  [30.7, 5.7, 1.9],
  [34, -12.3, 0.4],
  [34, 12.3, 2.2],
  [62.4, 12.4, 1.2],
];

const YARD_BOXES: readonly Box[] = [
  ...BARRIERS.map(([x, z, yaw = 0]) => ({ x, z, yaw, hx: 1.5, hz: 0.38 })),
  ...PLANTS.slice(0, 3).map(([x, z]) => ({ x, z, yaw: 0, hx: 0.45, hz: 0.45 })),
];

export const YARD: Yard = { minX: 17.6, maxX: 30, minZ: -9.2, maxZ: 10.8, boxes: YARD_BOXES };

/** Where each problem waits, in the order of the zone's targets. */
export const HOMES = [
  [20.4, 5],
  [27.4, -5.8],
  [27.6, 7.4],
] as const;

/** Where the three projects stand. */
export const DISPLAYS: readonly [x: number, z: number][] = [
  [37.6, -7.6],
  [37.6, 7.4],
  [43.6, 9.4],
];

/** The middle of the booking wall. */
export const STAGE = { x: 52, wall: -8.4 };
export const BOOKING_PAD = { x: STAGE.x, z: 1.6 };

export const DESKS: readonly Place[] = [
  [50.6, 9.8, Math.PI],
  [54.4, 9.8, Math.PI],
  [58.2, 9.8, Math.PI],
];
export const CHAIRS: readonly Place[] = [
  [50.4, 8.5, 0.2],
  [54.6, 8.4, -0.3],
  [58, 8.5, 0.1],
];
export const PHONES: readonly Place[] = [
  [62.9, -5, -Q],
  [62.9, -2.6, -Q],
  [62.9, 2.6, -Q],
];
export const BOARDS: readonly Place[] = [
  [62.6, 7, -Q + 0.15],
  [38.4, -12.9, 0.06],
];
export const SOFAS: readonly Place[] = [[42.6, -12.8]];
export const LAMPS: readonly Place[] = [
  [31.2, -11, -0.5],
  [17.2, -8, 0.9],
  [17.2, 9.6, 2.2],
  [62.8, -9.4, -Q],
  [62.8, 0, -Q],
  [47, 12.9, Math.PI],
  [56.3, 12.9, Math.PI],
];
/** The two other students send their requests from here, red in the west and blue in the east. */
export const KIOSKS: readonly Place[] = [
  [STAGE.x - 9.2, -3.6, 0.9],
  [STAGE.x + 9.2, -3.6, -0.9],
];
