/**
 * A project zone: a round platform walled in on all sides but one gate. A sign
 * outside names the zone and its projects, so a visitor knows what is
 * inside before it opens. Three floating "problems" guard the gate. Shoot them
 * all and the gate drops, opening the two project displays inside.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, Text } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import type { Group } from 'three';
import { foes, type Foe } from './combat';
import { COLORS, zoneRadius, type Problem, type ZoneConfig } from './config';
import { PAINT, spawnBurst, spawnRing } from './fx';
import { Pedestal } from './Pedestal';
import { kick } from './play';
import { BugModel, IssueModel } from './Props';
import { sound } from './sound';
import { Upright } from './Upright';
import { Flat, LAYER, ON_FLOOR } from './Floor';
import { FONT_DISPLAY, FONT_MONO } from './fonts';
import { targetId, useGame } from './store';
import type { BodyTag, WorldProject } from './types';

const SIDES = 8;
const WALL_HEIGHT = 1.1;
const WALL_THICKNESS = 0.3;
const STATIC: BodyTag = { kind: 'static' };

/** Angle (around y) from the zone centre toward the hub at the origin. */
export function gateAngle([x, z]: [number, number]) {
  return Math.atan2(-x, -z);
}

/**
 * Where project `index` of `count` stands inside its zone. Two pedestals side
 * by side, three in a shallow arc with the middle one set back. Shared with
 * the player's reach check, so the two never disagree.
 */
export function pedestalSpot(zone: ZoneConfig, index: number, count: number): [number, number] {
  const r = zoneRadius(zone);
  const spread = count > 2 ? r * 0.58 : 5.2;
  const offset = index - (count - 1) / 2;
  const back = count > 2 && offset === 0 ? r * 0.25 : 0;
  return along(zone.position, gateAngle(zone.position), -1.5 - back, offset * spread);
}

/** Ground position at `distance` along `angle`, plus a sideways offset. */
export function along([x, z]: [number, number], angle: number, distance: number, side = 0): [number, number] {
  const fx = Math.sin(angle);
  const fz = Math.cos(angle);
  return [x + fx * distance + fz * side, z + fz * distance - fx * side];
}

export function Zone({
  zone,
  index,
  projects,
}: {
  zone: ZoneConfig;
  index: number;
  projects: WorldProject[];
}) {
  const open = useGame((s) => s.unlocked.has(zone.id));
  const angle = gateAngle(zone.position);
  const [cx, cz] = zone.position;
  const radius = zoneRadius(zone);
  const segment = 2 * radius * Math.sin(Math.PI / SIDES);

  const walls = useMemo(
    () =>
      Array.from({ length: SIDES }, (_, i) => {
        const a = angle + (i * 2 * Math.PI) / SIDES;
        const [wx, wz] = along(zone.position, a, radius * Math.cos(Math.PI / SIDES));
        return { a, x: wx, z: wz, gate: i === 0 };
      }),
    [angle, radius, zone.position],
  );

  const labelAt = along(zone.position, angle, radius + 2.2);

  return (
    <group>
      {/* platform */}
      <Flat layer="area" at={[cx, cz]}>
        <circleGeometry args={[radius, 48]} />
        <meshStandardMaterial color={COLORS.panel} roughness={0.9} {...ON_FLOOR} />
      </Flat>
      <Flat layer="paint" at={[cx, cz]}>
        <ringGeometry args={[radius - 0.08, radius, 64]} />
        <meshBasicMaterial color={COLORS.cyan} {...ON_FLOOR} />
      </Flat>

      {/* sign on the ground in front of the gate. The camera never turns, so text faces it. */}
      <group position={[labelAt[0], 0.05, labelAt[1]]} rotation-x={-Math.PI / 2}>
        <Text
          renderOrder={LAYER.text}
          font={FONT_MONO}
          position={[0, 1.4, 0]}
          fontSize={0.34}
          color={COLORS.muted}
          anchorX="center"
          anchorY="bottom"
        >
          {`ZONE 0${index + 1} / ${zone.about}`}
        </Text>
        <Text
          renderOrder={LAYER.text}
          font={FONT_DISPLAY}
          position={[0, 0.25, 0]}
          fontSize={0.95}
          color={COLORS.ink}
          anchorX="center"
          anchorY="bottom"
          letterSpacing={0.03}
        >
          {zone.name.toUpperCase()}
        </Text>
        <Text
          renderOrder={LAYER.text}
          font={FONT_MONO}
          position={[0, 0.05, 0]}
          fontSize={0.34}
          color={COLORS.cyan}
          anchorX="center"
          anchorY="top"
          textAlign="center"
        >
          {projects.map((p) => p.title).join('   +   ')}
        </Text>
        <Text
          renderOrder={LAYER.text}
          font={FONT_MONO}
          position={[0, -0.55, 0]}
          fontSize={0.32}
          color={open ? COLORS.cyan : COLORS.sand}
          anchorX="center"
          anchorY="top"
        >
          {open ? 'open: walk in' : `locked: shoot the ${zone.targets.length} problems to open`}
        </Text>
      </group>

      {/* walls, with the gate segment facing the hub */}
      {walls.map((w, i) =>
        w.gate && open ? null : (
          <RigidBody
            key={i}
            type="fixed"
            userData={STATIC}
            position={[w.x, WALL_HEIGHT / 2, w.z]}
            rotation={[0, w.a, 0]}
          >
            <CuboidCollider args={[segment / 2, WALL_HEIGHT / 2, WALL_THICKNESS / 2]} />
            <mesh castShadow receiveShadow>
              <boxGeometry args={[segment, WALL_HEIGHT, WALL_THICKNESS]} />
              <meshStandardMaterial
                color={w.gate ? '#1b2433' : COLORS.panel}
                roughness={0.7}
                transparent={w.gate}
                opacity={w.gate ? 0.85 : 1}
              />
              <Edges color={w.gate ? COLORS.sand : COLORS.cyan} />
            </mesh>
          </RigidBody>
        ),
      )}

      {zone.targets.map((problem, i) => {
        const [tx, tz] = along(zone.position, angle, radius + 5.2, (i - 1) * 3.4);
        return <Target key={problem.label} id={targetId(zone.id, i)} problem={problem} position={[tx, tz]} />;
      })}

      {projects.map((project, i) => {
        const [px, pz] = pedestalSpot(zone, i, projects.length);
        return <Pedestal key={project.id} project={project} position={[px, pz]} facing={angle} open={open} />;
      })}
    </group>
  );
}

/** A problem that only waits. One hit solves it. */
function Target({ id, problem, position }: { id: string; problem: Problem; position: [number, number] }) {
  const destroyed = useGame((s) => s.destroyed.has(id));
  const spinner = useRef<Group>(null);
  const seed = useMemo(() => Math.random() * 10, []);
  const [x, z] = position;

  useEffect(() => {
    if (destroyed) return;
    const foe: Foe = {
      x,
      z,
      y: 1.45,
      radius: 0.8,
      alive: true,
      awake: false,
      hit: () => {
        foe.alive = false;
        spawnBurst(foe, 34, 8, { color: PAINT.sand, size: 0.18 });
        spawnRing(x, z, 2.6, 0.4);
        sound.explode();
        kick(0.35);
        useGame.getState().hitTarget(id);
        return 'hit';
      },
    };
    foes.add(foe);
    return () => {
      foes.delete(foe);
    };
  }, [destroyed, id, x, z]);

  useFrame((state) => {
    const g = spinner.current;
    if (!g) return;
    const t = state.clock.elapsedTime + seed;
    if (problem.kind === 'bug') {
      // bugs scuttle in a small circle
      g.rotation.y = t * 1.2;
      g.position.set(Math.sin(t * 1.2) * 0.25, Math.sin(t * 6) * 0.04, Math.cos(t * 1.2) * 0.25);
    } else {
      // warning signs swing like they hang on a hook
      g.rotation.y = Math.sin(t * 0.9) * 0.6;
      g.position.y = Math.sin(t * 1.6) * 0.12;
    }
  });

  if (destroyed) return null;

  return (
    <group position={[x, 1.45, z]}>
      <group ref={spinner}>{problem.kind === 'bug' ? <BugModel /> : <IssueModel />}</group>
      {/* labels turn to the camera, so they read right from the car's chase view too */}
      <Upright position={[0, 1.2, 0]}>
        <Text
          font={FONT_MONO}
          fontSize={0.36}
          color={problem.kind === 'bug' ? '#ff6b5e' : '#facc15'}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.03}
          outlineColor={COLORS.ground}
        >
          {problem.kind === 'bug' ? `bug: ${problem.label}` : problem.label}
        </Text>
      </Upright>
    </group>
  );
}
