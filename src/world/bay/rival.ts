/**
 * The delivery robot in the race. It is a small game robot inspired by the
 * Factory Delivery Fleet project, not the trained model: it knows 24 distances
 * around it and the direction of the delivery point, and nothing else.
 *
 * That is enough for an open floor and for shelves. A long or bent wall between
 * it and the goal is hard for it, because it cannot see that the way out starts
 * by driving away. When it notices that it is getting nowhere, it follows the
 * wall for a while.
 */
import { COURSE, pushOut, rayDistance, type Box } from './course';

export const RAYS = 24;
export const SIGHT = 7;
export const RIVAL_RADIUS = 0.85;

export interface Rival {
  x: number;
  z: number;
  /** Heading, 0 looks toward +z like every model in the game. */
  yaw: number;
  speed: number;
  /** What it senses, one distance per ray, ray 0 straight ahead. */
  distances: Float32Array;
  /** The closest it has been to the goal, and for how long nothing improved. */
  best: number;
  stale: number;
  /** Seconds left of following a wall, and on which side. */
  follow: number;
  side: 1 | -1;
  /** How often it got stuck. Each time it follows the wall for longer. */
  stuck: number;
}

export interface Skill {
  top: number;
  accel: number;
}

/** Round by round, tuned so the times end close to a visitor's. */
export const SKILL: readonly Skill[] = [
  { top: 9.2, accel: 7 },
  { top: 9.6, accel: 12 },
  { top: 9.2, accel: 11 },
];

export function createRival(): Rival {
  return {
    x: COURSE.start,
    z: COURSE.z - COURSE.lane,
    yaw: Math.PI / 2,
    speed: 0,
    distances: new Float32Array(RAYS).fill(SIGHT),
    best: Infinity,
    stale: 0,
    follow: 0,
    side: 1,
    stuck: 0,
  };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function sense(r: Rival, boxes: readonly Box[]) {
  for (let i = 0; i < RAYS; i++) {
    const a = r.yaw + (i / RAYS) * Math.PI * 2;
    r.distances[i] = rayDistance(boxes, r.x, r.z, Math.sin(a), Math.cos(a), SIGHT);
  }
}

/** How far it can drive along a ray before its body touches something, from the neighbouring rays. */
function room(r: Rival, i: number) {
  let clear = r.distances[i]! - RIVAL_RADIUS;
  for (let k = 1; k <= 5; k++) {
    const a = (k / RAYS) * Math.PI * 2;
    for (const n of [i + k, i - k]) {
      const d = r.distances[(n + RAYS) % RAYS]!;
      // a hit this far to the side only matters while the body would brush it
      if (d * Math.sin(a) < RIVAL_RADIUS + 0.15) clear = Math.min(clear, d * Math.cos(a) - 0.2);
    }
  }
  return Math.max(0, clear);
}

/** One step. Returns true once it has delivered. */
export function stepRival(r: Rival, boxes: readonly Box[], skill: Skill, dt: number): boolean {
  sense(r, boxes);
  const gx = COURSE.finish - r.x;
  const gz = COURSE.z - r.z;
  const goal = Math.hypot(gx, gz);
  if (goal < COURSE.reach) return true;
  const toGoal = wrap(Math.atan2(gx, gz) - r.yaw);

  // getting nowhere: pick the side with more room and stay with it for a while
  if (goal < r.best - 0.4) {
    r.best = goal;
    r.stale = 0;
    r.follow = 0;
  } else r.stale += dt;
  if (r.follow > 0) r.follow -= dt;
  else if (r.stale > 1.5) {
    r.stuck += 1;
    r.follow = 1.6 + r.stuck * 1.2;
    r.stale = 0;
    // it keeps going the way it already turned, and tries the other side the next time
    r.side = r.stuck > 2 ? (r.side === 1 ? -1 : 1) : toGoal > 0 ? -1 : 1;
  }

  let turn = 0;
  let clear = 0;
  let score = -Infinity;
  for (let i = 0; i < RAYS; i++) {
    const a = wrap((i / RAYS) * Math.PI * 2);
    const free = Math.min(room(r, i), goal);
    if (free < 0.35) continue;
    // following a wall means wanting to go sideways to the goal
    const wish = r.follow > 0 ? wrap(toGoal + r.side * 1.75) : toGoal;
    const value = Math.cos(a - wish) * 1.7 + Math.min(free, 4) * 0.34 + Math.cos(a) * 0.75;
    if (value > score) [score, turn, clear] = [value, a, free];
  }
  // between two rays it can aim straight at the goal
  if (r.follow <= 0 && Math.abs(turn - toGoal) < Math.PI / RAYS) turn = toGoal;

  r.yaw = wrap(r.yaw + Math.max(-4.2 * dt, Math.min(4.2 * dt, turn)));
  const ahead = Math.max(0, r.distances[0]! - RIVAL_RADIUS);
  const wanted =
    score === -Infinity
      ? 0
      : skill.top * Math.min(1, 0.22 + clear / 4, 0.12 + ahead / 3) * Math.max(0.2, Math.cos(turn));
  r.speed += Math.max(-26 * dt, Math.min(skill.accel * dt, wanted - r.speed));
  if (score === -Infinity) r.yaw = wrap(r.yaw + r.side * 3 * dt);
  const [x, z] = pushOut(
    boxes,
    r.x + Math.sin(r.yaw) * r.speed * dt,
    r.z + Math.cos(r.yaw) * r.speed * dt,
    RIVAL_RADIUS,
  );
  r.x = x;
  r.z = z;
  return false;
}
