/** Where everything in the Robotics Bay stands. The hall is north of the hub, its gate faces the visitor. */
import type { Box } from './course';
import type { Hall } from '../hall';
import type { Place } from '../models';
import type { Yard } from '../problem';

export const HALL: Hall = { minX: -24, maxX: 24, minZ: -56, maxZ: -20, gate: 'south' };

const Q = Math.PI / 2;

/** Loose barriers in and around the yard, for cover and for something to crash into. */
export const YARD_BARRIERS: readonly Place[] = [
  [-14.6, -7, Q],
  [-14.6, -12, Q],
  [-14.6, -17, Q],
  [14.6, -7, Q],
  [14.6, -12, Q],
  [14.6, -17, Q],
  [-5.6, -8.2, 0.5],
  [6.2, -8, -0.4],
  [-3.4, -15.6, -0.15],
  [4.6, -14.6, 0.35],
  // behind the hub, so a charge that misses the visitor still ends somewhere
  [-3.1, 9.4, 0.06],
  [0, 9.6],
  [3.1, 9.4, -0.06],
];

/** They make way for the chessboard and for the roads to both corners once everything is built. */
export const YARD_BARRIERS_LEFT = YARD_BARRIERS.filter(([x, z]) => z < 5 && !(Math.abs(x) > 14 && z === -12));

/** Rising away from the visitor, for the car. */
export const RAMPS: readonly Place[] = [
  [-10.4, -7.5, Math.PI],
  [10.6, -8.5, Math.PI],
];

const YARD_BOXES: readonly Box[] = [
  ...YARD_BARRIERS.map(([x, z, yaw = 0]) => ({ x, z, yaw, hx: 1.5, hz: 0.38 })),
  ...RAMPS.map(([x, z, yaw = 0]) => ({ x, z, yaw, hx: 1.5, hz: 2 })),
];

/** The floor in front of the gate, where the three problems wait. They do not leave it. */
export const YARD: Yard = { minX: -13, maxX: 13, minZ: -18.4, maxZ: 0, boxes: YARD_BOXES };

/** Where each problem waits, in the order of the zone's targets. */
export const HOMES: readonly [x: number, z: number][] = [
  [0, -10.5],
  [-8.5, -14.5],
  [8.8, -15.4],
];

/** Where the two projects stand, just inside the gate. */
export const DISPLAYS: readonly [x: number, z: number][] = [
  [-8, -24.4],
  [8, -24.4],
];

/** Step on it to race. */
export const RACE_PAD = { x: 0, z: -25.4 };

/** The strip behind the course where the arms work. */
export const BELT_Z = -53.6;
