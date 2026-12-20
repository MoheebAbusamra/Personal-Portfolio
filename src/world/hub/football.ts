/**
 * The football. It lies in the hub from the start and moves to its own pitch
 * once the world is finished, where a keeper guards the west goal.
 */
import { setTip, type Foe } from '../combat';
import { explode, PAINT, spawnBurst, spawnRing } from '../fx';
import { kick, player } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { PITCH } from './layout';

export const RADIUS = 0.55;
export const HOME = { x: 3, z: -1.7 };
/** The goal line of the keeper, and how far it gets from the middle. */
export const KEEPER = { x: PITCH.x - PITCH.halfX + 0.75, reach: 2.5, pace: 3.3 };

interface Vector {
  x: number;
  y: number;
  z: number;
}

export const ball = {
  x: HOME.x,
  y: RADIUS,
  z: HOME.z,
  goals: 0,
  /** Speeds to add, collected until the physics takes them. */
  push: null as Vector | null,
  /** Seconds until it is put back on its spot. */
  reset: 0,
  touched: 0,
};

export const keeper = { z: PITCH.z, lean: 0 };

/** For shots: they push the ball. */
export const target: Foe = {
  ...{ x: HOME.x, y: RADIUS, z: HOME.z, radius: RADIUS + 0.15 },
  alive: true,
  awake: false,
  loose: true,
  hit: ({ kind, dx, dz }) => {
    const speed = kind === 'quick' ? 6 : kind === 'charged' ? 17 : 12;
    ball.push = { x: dx * speed, y: kind === 'quick' ? 1 : 3.4, z: dz * speed };
    sound.kick(kind === 'quick' ? 0.2 : 1);
    return 'hit';
  },
};

/** The robot and the car kick it by running into it. Returns the new speed, if they do. */
export function kicked(velocity: Vector, dt: number): Vector | null {
  ball.touched -= dt;
  const dx = ball.x - player.x;
  const dz = ball.z - player.z;
  const d = Math.hypot(dx, dz) || 1;
  if (d > RADIUS + (player.car ? 1.15 : 0.75) || player.y > 1.2) return null;
  const nx = dx / d;
  const nz = dz / d;
  // how fast the player comes at the ball, and how fast it already leaves
  const at = player.vx * nx + player.vz * nz;
  const away = velocity.x * nx + velocity.z * nz;
  const want = Math.max(1.5, at * 1.35);
  if (away >= want) return null;
  if (ball.touched <= 0 && at > 2) {
    sound.kick(Math.min(1, at / 12));
    ball.touched = 0.25;
  }
  const add = want - away;
  return { x: velocity.x + nx * add, y: velocity.y + Math.max(0, at - 3) * 0.22, z: velocity.z + nz * add };
}

/** Inside one of the two goals: the keeper's in the west, or the other one. */
export function goalAt({ x, y, z }: Vector): 'west' | 'east' | null {
  if (Math.abs(z - PITCH.z) > PITCH.goal || y > PITCH.height) return null;
  if (x < PITCH.x - PITCH.halfX - RADIUS * 0.6) return 'west';
  if (x > PITCH.x + PITCH.halfX + RADIUS * 0.6) return 'east';
  return null;
}

export function scored(side: 'west' | 'east') {
  ball.reset = 1.9;
  if (side === 'east') {
    setTip('Own goal. The keeper stands at the other end.');
    sound.bad();
    return;
  }
  ball.goals += 1;
  setTip(
    ball.goals === 1 ? 'Goal! The ball is back in the middle for another one.' : `Goal number ${ball.goals}!`,
  );
  explode({ x: ball.x, y: 1.2, z: ball.z }, 0.8);
  spawnRing(ball.x, ball.z, 7, 0.8);
  spawnBurst({ x: ball.x + 1, y: 2, z: ball.z }, 60, 9, { color: PAINT.sand, size: 0.16, lift: 1.2 });
  kick(0.5);
  sound.deliver(true);
}

/** The keeper follows the ball, a little slower than a good shot. */
export function tickKeeper(dt: number) {
  const near = ball.x < PITCH.x + 6 && ball.x > PITCH.x - PITCH.halfX;
  const goal = near ? Math.max(-KEEPER.reach, Math.min(KEEPER.reach, ball.z - PITCH.z)) : 0;
  const gap = PITCH.z + goal - keeper.z;
  const step = Math.sign(gap) * Math.min(Math.abs(gap), KEEPER.pace * dt);
  keeper.z += step;
  keeper.lean += ((step / Math.max(dt, 0.001)) * 0.05 - keeper.lean) * Math.min(1, dt * 8);
}

/** Lines the ball may not cross, except into a goal. Before the end the whole sheet is open. */
export const onPitch = () => useGame.getState().finished;
