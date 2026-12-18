/**
 * Effect queues. Gameplay code pushes events here, <Effects> drains them each
 * frame into pooled instanced meshes. No allocation per shot.
 */
import { Color, Vector3 } from 'three';
import { COLORS } from './config';

const pool = <T>(count: number, make: () => T) => {
  const items = Array.from({ length: count }, make);
  let next = 0;
  return {
    items,
    take: () => {
      const item = items[next]!;
      next = (next + 1) % count;
      return item;
    },
  };
};

export const PAINT = {
  spark: new Color(COLORS.cyan),
  hot: new Color('#e6f6ff'),
  sand: new Color(COLORS.sand),
  navy: new Color('#2c4f96'),
  steel: new Color('#8d9aab'),
} as const;

const vectors = () => ({ from: new Vector3(), to: new Vector3() });

export const TRACER_LIFE = 0.11;
export const tracers = pool(32, () => ({ ...vectors(), age: 9, width: 1 }));

export const particles = pool(420, () => ({
  position: new Vector3(),
  velocity: new Vector3(),
  color: new Color(),
  age: 9,
  life: 1,
  size: 0.1,
  /** 1 falls like a piece of metal, 0 hangs in the air. */
  weight: 1,
}));

/** Rings on the floor: shockwaves, landings, a warning before an attack. */
export const RING_COUNT = 8;
export const rings = pool(RING_COUNT, () => ({ x: 0, z: 0, age: 9, life: 1, radius: 1 }));

/** A ball of light where something breaks. */
export const FLASH_COUNT = 6;
export const flashes = pool(FLASH_COUNT, () => ({ position: new Vector3(), age: 9, life: 1, radius: 1 }));

/** Marks that stay for a while: scorches on walls and tyre tracks on the floor. */
export const marks = pool(260, () => ({
  position: new Vector3(),
  /** The way the surface faces. */
  normal: new Vector3(0, 1, 0),
  yaw: 0,
  width: 0,
  length: 0,
  age: 99,
  life: 1,
}));

export function spawnTracer(from: Vector3, to: Vector3, width = 1) {
  const t = tracers.take();
  t.from.copy(from);
  t.to.copy(to);
  t.age = 0;
  t.width = width;
}

interface Burst {
  color?: Color;
  size?: number;
  /** 0 flies in all directions, 1 straight up. */
  lift?: number;
  life?: number;
  weight?: number;
}

/** A burst of fragments. `count` scales with how big the thing was. */
export function spawnBurst(
  at: { x: number; y: number; z: number },
  count = 18,
  speed = 6,
  { color = PAINT.spark, size = 0.12, lift = 0.75, life = 0.9, weight = 1 }: Burst = {},
) {
  for (let i = 0; i < count; i++) {
    const p = particles.take();
    p.position.set(at.x, at.y, at.z);
    const theta = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    p.velocity.set(Math.cos(theta) * s, lift * (0.4 + Math.random() * 1.2) * s, Math.sin(theta) * s);
    p.color.copy(color);
    p.age = 0;
    p.life = life * (0.6 + Math.random() * 0.7);
    p.size = size * (0.5 + Math.random());
    p.weight = weight;
  }
}

export function spawnRing(x: number, z: number, radius: number, life = 0.45) {
  Object.assign(rings.take(), { x, z, radius, life, age: 0 });
}

export function spawnFlash(at: { x: number; y: number; z: number }, radius: number, life = 0.18) {
  const f = flashes.take();
  f.position.set(at.x, at.y, at.z);
  Object.assign(f, { radius, life, age: 0 });
}

export function spawnScorch(at: Vector3, normal: { x: number; y: number; z: number }, size: number) {
  const m = marks.take();
  m.normal.set(normal.x, normal.y, normal.z);
  m.position.copy(at).addScaledVector(m.normal, 0.015);
  Object.assign(m, { yaw: Math.random() * 6, width: size, length: size, age: 0, life: 9 });
}

export function spawnTrack(x: number, z: number, yaw: number, length: number) {
  const m = marks.take();
  m.normal.set(0, 1, 0);
  m.position.set(x, 0.045, z);
  Object.assign(m, { yaw, width: 0.2, length, age: 0, life: 5 });
}

/** Something big breaks apart. */
export function explode(at: { x: number; y: number; z: number }, size = 1) {
  spawnFlash(at, 2.1 * size, 0.22);
  spawnRing(at.x, at.z, 4.2 * size, 0.5);
  spawnBurst(at, Math.round(34 * size), 9, { color: PAINT.sand, size: 0.26 });
  spawnBurst(at, Math.round(20 * size), 8, { color: PAINT.navy, size: 0.3 });
  spawnBurst(at, Math.round(16 * size), 6, { color: PAINT.steel, size: 0.22 });
  spawnBurst(at, Math.round(40 * size), 12, { color: PAINT.hot, size: 0.09, life: 0.6 });
}
