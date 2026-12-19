import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  Object3D,
  Quaternion,
  Vector3,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';
import { COLORS } from './config';
import { LAYER } from './Floor';
import { FLASH_COUNT, flashes, marks, particles, RING_COUNT, rings, TRACER_LIFE, tracers } from './fx';
import { time } from './play';

const dummy = new Object3D();
const dir = new Vector3();
const FORWARD = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const spin = new Quaternion();
const WHITE = new Color('#ffffff');
const GRAVITY = 14;

const list = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Shots, debris, marks, rings and flashes, each kind one draw call or a small pool. */
export function Effects() {
  const tracerMesh = useRef<InstancedMesh>(null);
  const particleMesh = useRef<InstancedMesh>(null);
  const markMesh = useRef<InstancedMesh>(null);
  const ringMeshes = useRef<(Mesh | null)[]>([]);
  const flashMeshes = useRef<(Mesh | null)[]>([]);
  const particleColors = useMemo(
    () => new InstancedBufferAttribute(new Float32Array(particles.items.length * 3), 3),
    [],
  );
  const markColor = useMemo(() => new Color('#050b18'), []);

  useFrame(() => {
    const dt = time.dt;
    const tm = tracerMesh.current;
    const pm = particleMesh.current;
    const mm = markMesh.current;
    if (!tm || !pm || !mm) return;

    const hide = (mesh: InstancedMesh, i: number) => {
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    };

    tracers.items.forEach((t, i) => {
      if (t.age > TRACER_LIFE) return hide(tm, i);
      t.age += dt;
      const k = Math.min(1, t.age / TRACER_LIFE);
      dir.subVectors(t.to, t.from);
      const length = dir.length();
      dir.normalize();
      // the bolt is a short streak that travels from muzzle to impact
      const streak = Math.min(2.4, length);
      dummy.position.copy(t.from).addScaledVector(dir, Math.max(streak / 2, length * k - streak / 2));
      dummy.quaternion.setFromUnitVectors(FORWARD, dir);
      dummy.scale.set(t.width, t.width, streak);
      dummy.updateMatrix();
      tm.setMatrixAt(i, dummy.matrix);
    });
    tm.instanceMatrix.needsUpdate = true;

    particles.items.forEach((p, i) => {
      if (p.age > p.life) return hide(pm, i);
      p.age += dt;
      p.velocity.y -= GRAVITY * p.weight * dt;
      if (p.weight < 1) p.velocity.multiplyScalar(Math.max(0, 1 - dt * 3));
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < 0.05) {
        p.position.y = 0.05;
        p.velocity.y *= -0.35;
        p.velocity.x *= 0.7;
        p.velocity.z *= 0.7;
      }
      dummy.position.copy(p.position);
      dummy.rotation.set(p.age * 9, p.age * 7, 0);
      dummy.scale.setScalar(Math.max(0, p.size * (1 - (p.age / p.life) ** 2)));
      dummy.updateMatrix();
      pm.setMatrixAt(i, dummy.matrix);
      pm.setColorAt(i, p.color);
    });
    pm.instanceMatrix.needsUpdate = true;
    if (pm.instanceColor) pm.instanceColor.needsUpdate = true;

    marks.items.forEach((m, i) => {
      if (m.age > m.life) return hide(mm, i);
      m.age += dt;
      // they shrink away at the end of their time
      const fade = Math.min(1, (m.life - m.age) / 1.2);
      dummy.position.copy(m.position);
      dummy.quaternion.setFromUnitVectors(UP, m.normal);
      dummy.quaternion.multiply(spin.setFromAxisAngle(UP, m.yaw));
      dummy.scale.set(m.width * Math.max(0, fade), 1, m.length);
      dummy.updateMatrix();
      mm.setMatrixAt(i, dummy.matrix);
    });
    mm.instanceMatrix.needsUpdate = true;

    rings.items.forEach((r, i) => {
      const mesh = ringMeshes.current[i];
      if (!mesh) return;
      mesh.visible = r.age <= r.life;
      if (!mesh.visible) return;
      r.age += dt;
      const k = Math.min(1, r.age / r.life);
      mesh.position.set(r.x, 0.09, r.z);
      mesh.scale.setScalar(r.radius * (1 - (1 - k) ** 3));
      (mesh.material as MeshBasicMaterial).opacity = (1 - k) * 0.9;
    });

    flashes.items.forEach((f, i) => {
      const mesh = flashMeshes.current[i];
      if (!mesh) return;
      mesh.visible = f.age <= f.life;
      if (!mesh.visible) return;
      f.age += dt;
      const k = Math.min(1, f.age / f.life);
      mesh.position.copy(f.position);
      mesh.scale.setScalar(f.radius * (0.35 + 0.65 * k));
      (mesh.material as MeshBasicMaterial).opacity = (1 - k) * 0.85;
    });
  });

  const glow = { transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false };

  return (
    <>
      <instancedMesh
        ref={tracerMesh}
        args={[undefined, undefined, tracers.items.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[0.07, 0.07, 1]} />
        <meshBasicMaterial color="#d9f3ff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh
        ref={particleMesh}
        // there from the start, a later one would mean a new shader in the middle of a fight
        instanceColor={particleColors}
        args={[undefined, undefined, particles.items.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={WHITE} toneMapped={false} />
      </instancedMesh>
      <instancedMesh
        ref={markMesh}
        args={[undefined, undefined, marks.items.length]}
        frustumCulled={false}
        renderOrder={LAYER.marks}
      >
        <boxGeometry args={[1, 0.004, 1]} />
        <meshBasicMaterial color={markColor} transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
      {list(RING_COUNT).map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            ringMeshes.current[i] = m;
          }}
          rotation-x={-Math.PI / 2}
          renderOrder={LAYER.signal}
          visible={false}
        >
          <ringGeometry args={[0.86, 1, 48]} />
          <meshBasicMaterial {...glow} color={COLORS.cyan} />
        </mesh>
      ))}
      {list(FLASH_COUNT).map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            flashMeshes.current[i] = m;
          }}
          visible={false}
        >
          <icosahedronGeometry args={[1, 2]} />
          <meshBasicMaterial {...glow} color="#bfe9ff" />
        </mesh>
      ))}
    </>
  );
}
