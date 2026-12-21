/**
 * What the moving things need to know about each other every frame. Plain
 * mutable objects, like input.ts, so nothing here causes a React render.
 */
import { pose } from './save';

/** Reduced motion keeps the camera calm. */
export const calm =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The player, as others see them. Written by <Player>. */
export const player = {
  x: pose.x,
  /** Height of the feet. */
  y: 0,
  z: pose.z,
  yaw: pose.yaw,
  /** Velocity on the ground in m/s. */
  vx: 0,
  vz: 0,
  car: false,
  /** 0 is the robot, 1 the car, and in between while it folds. */
  morph: 0,
  /** How far the strong shot is charged, 0 to 1. */
  charge: 0,
  /** Seconds in which nothing can hit it: right after a hit, and during a leap. */
  safe: 0,
  /** Was just hit, so it blinks. */
  hurt: 0,
};

/** Things others ask of the player. <Player> reads them once a frame. */
export const orders = {
  /** Thrown back, in m/s. */
  knock: null as { x: number; z: number } | null,
  /** Put somewhere else at once. */
  place: null as { x: number; z: number; yaw: number; car: boolean } | null,
  /** Lost speed from driving into something, 0 to 1. */
  slow: 0,
};

export interface Overhead {
  x: number;
  z: number;
  width: number;
  depth: number;
  /** The part of the screen's height kept free at the bottom, for a panel. */
  room: number;
}

/** Where a challenge is played: the robot stays inside and the camera keeps all of it in view. */
export interface Stage {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** What the camera looks at, from the usual angle. */
  x: number;
  z: number;
  /** The width that has to fit on the screen. */
  width: number;
  /** The height of what there is to shoot at, so the pointer means that and not the air above it. */
  aim: number;
}

/** Who drives and where the camera is. The race changes these. */
export const mode = {
  /** 'still' while a countdown runs. */
  control: 'free' as 'free' | 'still',
  /** The car carries a crate and may not turn into the robot. */
  cargo: false,
  /** Look down on this part of the floor instead of following the player. */
  overhead: null as Overhead | null,
  /** Stay a robot and stay in here. */
  stage: null as Stage | null,
  /** Away from the player to the view of the whole sheet, 0 to 1. See ending.ts. */
  fly: { k: 0 },
  /** Stands further back for a moment, to see a zone being built. */
  wide: false,
  /** Looks this far to the east of the robot, so a goal in the west comes into view when it is negative. */
  side: 0,
  /** Where up on the screen points on the floor, in radians. Portrait screens turn the course. */
  screenYaw: 0,
};

/** Game time. Everything that moves uses `dt`, so nothing drifts apart. */
export const time = { dt: 1 / 60, now: 0 };

const pace = { usual: 1 / 60, owed: 0 };

/**
 * Browsers report frame times that jump by a few milliseconds even while the
 * screen refreshes evenly, and moving by those makes everything tremble. So
 * the game moves by the usual frame time and slowly makes up the difference.
 * A frame that really was late counts in full.
 */
export function tick(rawDt: number) {
  const raw = Math.min(rawDt, 1 / 20);
  if (raw > pace.usual * 1.7 || raw < pace.usual * 0.4) {
    time.dt = raw;
    pace.owed = 0;
  } else {
    pace.owed += raw - pace.usual;
    const back = pace.owed * 0.08;
    time.dt = pace.usual + back;
    pace.owed -= back;
  }
  pace.usual += (raw - pace.usual) * 0.04;
  time.now += time.dt;
  shake.level = Math.max(0, shake.level - time.dt * 2.4);
}

export const shake = { level: 0 };

export function kick(amount: number) {
  if (!calm) shake.level = Math.min(1, shake.level + amount);
}

export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
