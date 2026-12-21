import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { COLORS } from './config';
import { PARTICLE_COUNT, TRACER_COUNT, TRACER_LIFE, particles, tracers } from './fx';

const dummy = new Object3D();
const zero = new Matrix4().makeScale(0, 0, 0);
const dir = new Vector3();
const forward = new Vector3(0, 0, 1);
const q = new Quaternion();
const GRAVITY = 14;

/** Bolt tracers and debris, each one draw call. */
export function Effects() {
  const tracerMesh = useRef<InstancedMesh>(null);
  const particleMesh = useRef<InstancedMesh>(null);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const tm = tracerMesh.current;
    const pm = particleMesh.current;
    if (!tm || !pm) return;

    tracers.forEach((t, i) => {
      if (!t.alive) {
        tm.setMatrixAt(i, zero);
        return;
      }
      t.age += dt;
      if (t.age > TRACER_LIFE) {
        t.alive = false;
        tm.setMatrixAt(i, zero);
        return;
      }
      const k = t.age / TRACER_LIFE;
      dir.subVectors(t.to, t.from);
      const length = dir.length();
      dir.normalize();
      // the bolt is a short streak that travels from muzzle to impact
      const streak = Math.min(2.4, length);
      dummy.position.copy(t.from).addScaledVector(dir, Math.max(streak / 2, length * k));
      q.setFromUnitVectors(forward, dir);
      dummy.quaternion.copy(q);
      dummy.scale.set(1, 1, streak);
      dummy.updateMatrix();
      tm.setMatrixAt(i, dummy.matrix);
    });
    tm.instanceMatrix.needsUpdate = true;

    particles.forEach((p, i) => {
      if (!p.alive) {
        pm.setMatrixAt(i, zero);
        return;
      }
      p.age += dt;
      if (p.age > p.life) {
        p.alive = false;
        pm.setMatrixAt(i, zero);
        return;
      }
      p.velocity.y -= GRAVITY * dt;
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < 0.05) {
        p.position.y = 0.05;
        p.velocity.y *= -0.35;
        p.velocity.x *= 0.7;
        p.velocity.z *= 0.7;
      }
      const s = p.size * (1 - p.age / p.life);
      dummy.position.copy(p.position);
      dummy.rotation.set(p.age * 9, p.age * 7, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pm.setMatrixAt(i, dummy.matrix);
    });
    pm.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={tracerMesh} args={[undefined, undefined, TRACER_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.07, 0.07, 1]} />
        <meshBasicMaterial color={COLORS.orange} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={particleMesh} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={COLORS.cyan} toneMapped={false} />
      </instancedMesh>
    </>
  );
}
