/**
 * A project zone: a round platform walled in on all sides but one gate. Three
 * floating "problems" guard the gate. Shoot them all and the gate drops,
 * opening the two project pedestals inside.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, Text } from '@react-three/drei';
import { BallCollider, CuboidCollider, RigidBody } from '@react-three/rapier';
import type { Group } from 'three';
import { COLORS, ZONE_RADIUS, type ZoneConfig } from './config';
import { FONT_DISPLAY, FONT_MONO } from './fonts';
import { targetId, useGame } from './store';
import type { BodyTag, WorldProject } from './types';

const SIDES = 8;
const WALL_HEIGHT = 1.1;
const WALL_THICKNESS = 0.3;
const SEGMENT = 2 * ZONE_RADIUS * Math.sin(Math.PI / SIDES);

/** Angle (around y) from the zone centre toward the hub at the origin. */
export function gateAngle([x, z]: [number, number]) {
  return Math.atan2(-x, -z);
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

  const walls = useMemo(
    () =>
      Array.from({ length: SIDES }, (_, i) => {
        const a = angle + (i * 2 * Math.PI) / SIDES;
        const [wx, wz] = along(zone.position, a, ZONE_RADIUS * Math.cos(Math.PI / SIDES));
        return { a, x: wx, z: wz, gate: i === 0 };
      }),
    [angle, zone.position],
  );

  const labelAt = along(zone.position, angle, ZONE_RADIUS + 1.8);

  return (
    <group>
      {/* platform */}
      <mesh position={[cx, 0.02, cz]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[ZONE_RADIUS, 48]} />
        <meshStandardMaterial color={COLORS.panel} roughness={0.9} />
      </mesh>
      <mesh position={[cx, 0.03, cz]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[ZONE_RADIUS - 0.08, ZONE_RADIUS, 64]} />
        <meshBasicMaterial color={COLORS.cyan} />
      </mesh>

      {/* zone label on the ground in front of the gate. The camera never turns, so text faces it. */}
      <Text
        font={FONT_DISPLAY}
        position={[labelAt[0], 0.05, labelAt[1]]}
        rotation-x={-Math.PI / 2}
        fontSize={0.9}
        color={COLORS.ink}
        anchorX="center"
        anchorY="bottom"
        letterSpacing={0.04}
      >
        {`ZONE 0${index + 1}  ${zone.name.toUpperCase()}`}
      </Text>
      <Text
        font={FONT_MONO}
        position={[labelAt[0], 0.05, labelAt[1] + 0.25]}
        rotation-x={-Math.PI / 2}
        fontSize={0.38}
        color={open ? COLORS.cyan : COLORS.orange}
        anchorX="center"
        anchorY="top"
      >
        {open ? 'status: open' : `status: locked, clear ${zone.targets.length} problems`}
      </Text>

      {/* walls, with the gate segment facing the hub */}
      {walls.map((w, i) =>
        w.gate && open ? null : (
          <RigidBody key={i} type="fixed" position={[w.x, WALL_HEIGHT / 2, w.z]} rotation={[0, w.a, 0]}>
            <CuboidCollider args={[SEGMENT / 2, WALL_HEIGHT / 2, WALL_THICKNESS / 2]} />
            <mesh>
              <boxGeometry args={[SEGMENT, WALL_HEIGHT, WALL_THICKNESS]} />
              <meshStandardMaterial
                color={w.gate ? '#2a1a1a' : COLORS.panel}
                roughness={0.7}
                transparent={w.gate}
                opacity={w.gate ? 0.85 : 1}
              />
              <Edges color={w.gate ? COLORS.orange : COLORS.cyan} />
            </mesh>
          </RigidBody>
        ),
      )}

      {zone.targets.map((label, i) => {
        const [tx, tz] = along(zone.position, angle, ZONE_RADIUS + 4.5, (i - 1) * 3.2);
        return <Target key={label} id={targetId(zone.id, i)} label={label} position={[tx, tz]} />;
      })}

      {projects.map((project, i) => {
        const [px, pz] = along(zone.position, angle, -1.5, (i === 0 ? -1 : 1) * 2.6);
        return <Pedestal key={project.id} project={project} position={[px, pz]} facing={angle} open={open} />;
      })}
    </group>
  );
}

function Target({ id, label, position }: { id: string; label: string; position: [number, number] }) {
  const destroyed = useGame((s) => s.destroyed.has(id));
  const spinner = useRef<Group>(null);
  const tag = useMemo<BodyTag>(() => ({ kind: 'target', id }), [id]);
  const seed = useMemo(() => Math.random() * 10, []);

  useFrame((state) => {
    const g = spinner.current;
    if (!g) return;
    const t = state.clock.elapsedTime + seed;
    g.rotation.y = t * 1.4;
    g.rotation.x = Math.sin(t * 0.8) * 0.3;
    g.position.y = Math.sin(t * 1.6) * 0.15;
  });

  if (destroyed) return null;

  return (
    <RigidBody type="fixed" colliders={false} position={[position[0], 1.45, position[1]]} userData={tag}>
      <BallCollider args={[0.75]} />
      <group ref={spinner}>
        <mesh>
          <octahedronGeometry args={[0.6, 0]} />
          <meshStandardMaterial color="#3a1608" emissive={COLORS.orange} emissiveIntensity={0.35} />
          <Edges color={COLORS.orange} />
        </mesh>
      </group>
      <Text
        font={FONT_MONO}
        position={[0, 1.25, 0]}
        fontSize={0.36}
        color={COLORS.orange}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor={COLORS.ground}
      >
        {label}
      </Text>
    </RigidBody>
  );
}

function Pedestal({
  project,
  position,
  facing,
  open,
}: {
  project: WorldProject;
  position: [number, number];
  facing: number;
  open: boolean;
}) {
  const glow = useRef<Group>(null);
  useFrame((state) => {
    if (glow.current) glow.current.position.y = 3.2 + Math.sin(state.clock.elapsedTime * 1.5) * 0.08;
  });

  return (
    <group position={[position[0], 0, position[1]]}>
      <RigidBody type="fixed" colliders={false} rotation={[0, facing, 0]}>
        <CuboidCollider args={[0.7, 1.1, 0.2]} position={[0, 1.1, 0]} />
        <mesh position={[0, 1.1, 0]}>
          <boxGeometry args={[1.4, 2.2, 0.4]} />
          <meshStandardMaterial color={COLORS.panel} roughness={0.6} metalness={0.2} />
          <Edges color={open ? COLORS.cyan : COLORS.muted} />
        </mesh>
        {/* accent stripe, lit once the zone opens */}
        <mesh position={[0, 2.1, 0.21]}>
          <boxGeometry args={[1.1, 0.06, 0.01]} />
          <meshBasicMaterial color={open ? project.accent : COLORS.muted} toneMapped={false} />
        </mesh>
      </RigidBody>

      <group ref={glow}>
        <Text
          font={FONT_DISPLAY}
          fontSize={0.42}
          maxWidth={3.4}
          textAlign="center"
          anchorX="center"
          anchorY="bottom"
          color={open ? COLORS.ink : COLORS.muted}
          outlineWidth={0.02}
          outlineColor={COLORS.ground}
        >
          {project.title.toUpperCase()}
        </Text>
        <Text
          font={FONT_MONO}
          position={[0, -0.3, 0]}
          fontSize={0.26}
          anchorX="center"
          anchorY="top"
          color={open ? COLORS.cyan : COLORS.muted}
          outlineWidth={0.015}
          outlineColor={COLORS.ground}
        >
          {open ? `${project.metric.value}  [E] open` : 'locked'}
        </Text>
      </group>
    </group>
  );
}
