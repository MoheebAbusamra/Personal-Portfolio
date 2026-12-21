/**
 * Effect queues. Gameplay code pushes events here, <Effects> drains them each
 * frame into pooled instanced meshes. No allocation per shot.
 */
import { Vector3 } from 'three';

export interface Tracer {
  from: Vector3;
  to: Vector3;
  age: number;
  alive: boolean;
}

export interface Particle {
  position: Vector3;
  velocity: Vector3;
  age: number;
  life: number;
  size: number;
  alive: boolean;
}

export const TRACER_COUNT = 24;
export const PARTICLE_COUNT = 320;
export const TRACER_LIFE = 0.11;

export const tracers: Tracer[] = Array.from({ length: TRACER_COUNT }, () => ({
  from: new Vector3(),
  to: new Vector3(),
  age: 0,
  alive: false,
}));

export const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () => ({
  position: new Vector3(),
  velocity: new Vector3(),
  age: 0,
  life: 1,
  size: 0.1,
  alive: false,
}));

let nextTracer = 0;
let nextParticle = 0;

export function spawnTracer(from: Vector3, to: Vector3) {
  const t = tracers[nextTracer]!;
  nextTracer = (nextTracer + 1) % TRACER_COUNT;
  t.from.copy(from);
  t.to.copy(to);
  t.age = 0;
  t.alive = true;
}

/** A burst of fragments. `count` scales with how big the thing was. */
export function spawnBurst(at: Vector3, count = 18, speed = 6) {
  for (let i = 0; i < count; i++) {
    const p = particles[nextParticle]!;
    nextParticle = (nextParticle + 1) % PARTICLE_COUNT;
    p.position.copy(at);
    // random direction biased upward
    const theta = Math.random() * Math.PI * 2;
    const up = 0.3 + Math.random() * 0.9;
    const s = speed * (0.4 + Math.random() * 0.8);
    p.velocity.set(Math.cos(theta) * s, up * s, Math.sin(theta) * s);
    p.age = 0;
    p.life = 0.6 + Math.random() * 0.6;
    p.size = 0.06 + Math.random() * 0.12;
    p.alive = true;
  }
}
