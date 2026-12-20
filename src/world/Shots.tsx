/** Shots that fly: the visitor's strong one, and what the problems throw back. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { AdditiveBlending, Vector3, type Group } from 'three';
import { addCombo, bolts, foes, hurtPlayer, shotPassed } from './combat';
import { PAINT, spawnBurst, spawnFlash, spawnRing, spawnScorch } from './fx';
import { kick, player, time } from './play';
import { sound } from './sound';
import type { BodyTag } from './types';
import { Piece } from './models';

const SPLASH = 2.4;
const at = new Vector3();

export function Shots() {
  const { world, rapier } = useRapier();
  const groups = useRef<(Group | null)[]>([]);

  useFrame(() => {
    const dt = time.dt;
    bolts.forEach((b, i) => {
      const g = groups.current[i];
      if (g) g.visible = b.live;
      if (!b.live || !g) return;
      b.age += dt;
      const step = b.speed * dt;
      const ray = new rapier.Ray({ x: b.x, y: b.y, z: b.z }, { x: b.dx, y: 0, z: b.dz });
      const wall = world.castRayAndGetNormal(
        ray,
        step + 0.2,
        true,
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        undefined,
        (c) => (c.parent()?.userData as BodyTag | undefined)?.kind !== 'player',
      );
      if (b.owner === 'player') shotPassed(b.x, b.z, b.dx, b.dz, step);
      b.x += b.dx * step;
      b.z += b.dz * step;
      g.position.set(b.x, b.y, b.z);
      if (b.shard) g.rotation.set(b.age * 9, b.age * 7, 0);
      else g.rotation.set(0, Math.atan2(b.dx, b.dz), 0);

      if (b.owner === 'player') {
        spawnBurst(b, 1, 1, { size: 0.16, life: 0.25, weight: 0 });
        for (const foe of foes) {
          const near = Math.hypot(foe.x - b.x, foe.z - b.z) < foe.radius + 0.45 + step / 2;
          if (!foe.alive || foe.through || !near) continue;
          const from = { fromX: b.x - b.dx * 4, fromZ: b.z - b.dz * 4 };
          if (foe.hit({ kind: 'charged', damage: b.damage, dx: b.dx, dz: b.dz, ...from }) === 'dodged')
            continue;
          land(b);
          addCombo(0.2);
          return;
        }
      } else if (Math.hypot(player.x - b.x, player.z - b.z) < 0.95 && player.y < 1.6) {
        if (hurtPlayer(b.x - b.dx, b.z - b.dz, 5)) {
          land(b);
          return;
        }
      }
      if (wall) {
        at.set(b.x, b.y, b.z);
        spawnScorch(at, wall.normal, b.owner === 'player' ? 1.1 : 0.4);
        land(b);
      } else if (b.age > 2.6) b.live = false;
    });
  });

  return (
    <>
      {bolts.map((_, i) => (
        <group
          key={i}
          ref={(g) => {
            groups.current[i] = g;
          }}
          visible={false}
        >
          <Bolt index={i} />
        </group>
      ))}
    </>
  );
}

function land(b: (typeof bolts)[number]) {
  b.live = false;
  if (b.owner === 'player') {
    spawnFlash(b, 1.5, 0.2);
    spawnRing(b.x, b.z, SPLASH, 0.3);
    spawnBurst(b, 26, 8, { color: PAINT.hot, size: 0.1, life: 0.5 });
    kick(0.3);
    sound.crash();
  } else spawnBurst(b, 8, 4, { color: PAINT.sand, size: 0.12, life: 0.5 });
}

/** Both looks of a shot. Only one shows, decided by what was thrown. */
function Bolt({ index }: { index: number }) {
  const strong = useRef<Group>(null);
  const small = useRef<Group>(null);
  const shard = useRef<Group>(null);
  useFrame(() => {
    const b = bolts[index]!;
    if (!b.live) return;
    if (strong.current) strong.current.visible = b.owner === 'player';
    if (small.current) small.current.visible = b.owner === 'foe' && !b.shard;
    if (shard.current) shard.current.visible = b.shard;
  });
  const glow = { transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false };
  return (
    <>
      <group ref={strong}>
        <mesh scale={[0.34, 0.34, 0.7]}>
          <icosahedronGeometry args={[1, 2]} />
          <meshBasicMaterial color="#e6f6ff" toneMapped={false} />
        </mesh>
        <mesh scale={[0.62, 0.62, 1.3]} position={[0, 0, -0.35]}>
          <icosahedronGeometry args={[1, 2]} />
          <meshBasicMaterial {...glow} color="#5cc8ff" opacity={0.55} />
        </mesh>
      </group>
      <group ref={small}>
        <mesh scale={[0.15, 0.15, 0.42]}>
          <icosahedronGeometry args={[1, 1]} />
          <meshBasicMaterial color="#ffe9b0" toneMapped={false} />
        </mesh>
      </group>
      <group ref={shard}>
        <Piece name="nanShard" />
      </group>
    </>
  );
}
