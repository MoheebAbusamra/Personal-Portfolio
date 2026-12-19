/** A project on show: its model on a round base, the title floating above. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import type { Group } from 'three';
import { COLORS } from './config';
import { isTouch } from './device';
import { FONT_DISPLAY, FONT_MONO } from './fonts';
import { ProjectProp } from './Props';
import type { WorldProject } from './types';
import { Upright } from './Upright';

export function Pedestal({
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
        <Upright>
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
            {open ? `${project.metric.value}  ${isTouch() ? 'come close' : '[E] open'}` : 'locked'}
          </Text>
        </Upright>
      </group>
    </group>
  );
}
