/**
 * A project zone: a round platform walled in on all sides but one gate. A sign
 * outside names the zone and its projects, so a visitor knows what is
 * inside before it opens. Three floating "problems" guard the gate. Shoot them
 * all and the gate drops, opening the two project displays inside.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Edges, Text } from '@react-three/drei';
import { BallCollider, CuboidCollider, RigidBody } from '@react-three/rapier';
import type { Group } from 'three';
import { COLORS, ZONE_RADIUS, type Problem, type ZoneConfig } from './config';
import { BugModel, IssueModel, ProjectProp } from './Props';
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

  const labelAt = along(zone.position, angle, ZONE_RADIUS + 2.2);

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

      {/* sign on the ground in front of the gate. The camera never turns, so text faces it. */}
      <group position={[labelAt[0], 0.05, labelAt[1]]} rotation-x={-Math.PI / 2}>
        <Text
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
          font={FONT_MONO}
          position={[0, -0.55, 0]}
          fontSize={0.32}
          color={open ? COLORS.cyan : COLORS.orange}
          anchorX="center"
          anchorY="top"
        >
          {open ? 'open: walk in' : `locked: shoot the ${zone.targets.length} problems to open`}
        </Text>
      </group>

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

      {zone.targets.map((problem, i) => {
        const [tx, tz] = along(zone.position, angle, ZONE_RADIUS + 5.2, (i - 1) * 3.4);
        return <Target key={problem.label} id={targetId(zone.id, i)} problem={problem} position={[tx, tz]} />;
      })}

      {projects.map((project, i) => {
        // two pedestals side by side, three in a shallow arc with the middle one set back
        const spread = projects.length > 2 ? 4.4 : 5.2;
        const offset = i - (projects.length - 1) / 2;
        const back = projects.length > 2 && offset === 0 ? 1.8 : 0;
        const [px, pz] = along(zone.position, angle, -1.5 - back, offset * spread);
        return <Pedestal key={project.id} project={project} position={[px, pz]} facing={angle} open={open} />;
      })}
    </group>
  );
}

function Target({ id, problem, position }: { id: string; problem: Problem; position: [number, number] }) {
  const destroyed = useGame((s) => s.destroyed.has(id));
  const spinner = useRef<Group>(null);
  const tag = useMemo<BodyTag>(() => ({ kind: 'target', id }), [id]);
  const seed = useMemo(() => Math.random() * 10, []);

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
    <RigidBody type="fixed" colliders={false} position={[position[0], 1.45, position[1]]} userData={tag}>
      <BallCollider args={[0.8]} />
      <group ref={spinner}>{problem.kind === 'bug' ? <BugModel /> : <IssueModel />}</group>
      {/* labels turn to the camera, so they read right from the car's chase view too */}
      <Billboard position={[0, 1.2, 0]} lockX lockZ>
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
      </Billboard>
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
    if (glow.current) glow.current.position.y = 3.3 + Math.sin(state.clock.elapsedTime * 1.5) * 0.08;
  });

  return (
    <group position={[position[0], 0, position[1]]}>
      <RigidBody type="fixed" colliders={false} rotation={[0, facing, 0]}>
        <CuboidCollider args={[0.95, 1, 0.95]} position={[0, 1, 0]} />
        {/* base disc with the project's colour as its rim */}
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[1.25, 1.35, 0.16, 32]} />
          <meshStandardMaterial color={COLORS.panel} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.17, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[1.12, 1.25, 48]} />
          <meshBasicMaterial color={open ? project.accent : COLORS.muted} toneMapped={false} />
        </mesh>
        <group position={[0, 0.16, 0]}>
          <ProjectProp id={project.id} />
        </group>
      </RigidBody>

      <group ref={glow}>
        <Billboard lockX lockZ>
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
        </Billboard>
      </group>
    </group>
  );
}
