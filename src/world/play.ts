/**
 * What the moving things need to know about each other every frame. Plain
 * mutable objects, like input.ts, so nothing here causes a React render.
 */
import { pose } from './save';

/** Reduced motion keeps the camera calm and time at its normal speed. */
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
  /** Seconds in which nothing can hit it: right after a hit, and during a dash. */
  safe: 0,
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

/** Who drives and where the camera is. The race changes these. */
export const mode = {
  /** 'still' while a countdown runs. */
  control: 'free' as 'free' | 'still',
  /** The car carries a crate and may not turn into the robot. */
  cargo: false,
  /** Look down on this part of the floor instead of following the player. */
  overhead: null as Overhead | null,
  /** Where up on the screen points on the floor, in radians. Portrait screens turn the course. */
  screenYaw: 0,
};

/** Game time. Big moments stop or slow it for an instant. */
export const time = { dt: 0, now: 0, stop: 0, slow: 0, slowScale: 1 };

export function tick(rawDt: number) {
  const real = Math.min(rawDt, 1 / 20);
  let scale = 1;
  if (time.stop > 0) {
    time.stop -= real;
    scale = 0.02;
  } else if (time.slow > 0) {
    time.slow -= real;
    scale = time.slowScale;
  }
  time.dt = real * scale;
  time.now += time.dt;
  shake.level = Math.max(0, shake.level - real * 1.9);
}

/** A tiny pause, so a hit feels heavy. */
export function hitStop(seconds: number) {
  if (!calm) time.stop = Math.max(time.stop, seconds);
}

export function slowTime(scale: number, seconds: number) {
  if (calm) return;
  time.slow = seconds;
  time.slowScale = scale;
}

export const shake = { level: 0 };

export function kick(amount: number) {
  if (!calm) shake.level = Math.min(1, shake.level + amount);
}

export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
