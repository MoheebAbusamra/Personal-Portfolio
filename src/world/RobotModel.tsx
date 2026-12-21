/**
 * The player robot, built from primitives so it ships with no model download.
 * Drawn like the rest of blueprint mode: navy panels, cyan edges, an orange visor.
 *
 * Origin is at the feet, facing +z. The parent sets position and yaw. This
 * component only animates the limbs from `anim` (speed and recent fire).
 */
import { useRef, type RefObject, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import type { Group } from 'three';
import { COLORS } from './config';

export interface RobotAnim {
  /** Ground speed in m/s. */
  speed: number;
  /** Seconds since the last shot. */
  sinceFire: number;
}

const PANEL = '#13294f';
const JOINT = '#0b1b36';

function Part({
  size,
  position = [0, 0, 0],
  color = PANEL,
  edge = COLORS.cyan,
}: {
  size: [number, number, number];
  position?: [number, number, number];
  color?: string;
  edge?: string;
}) {
  return (
    <mesh position={position} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.35} />
      <Edges color={edge} threshold={20} />
    </mesh>
  );
}

function Joint({ position, children }: { position: [number, number, number]; children?: ReactNode }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.085, 12, 8]} />
      <meshStandardMaterial color={JOINT} roughness={0.4} metalness={0.6} />
      {children}
    </mesh>
  );
}

export function RobotModel({ anim }: { anim: RefObject<RobotAnim> }) {
  const body = useRef<Group>(null);
  const head = useRef<Group>(null);
  const hipL = useRef<Group>(null);
  const hipR = useRef<Group>(null);
  const kneeL = useRef<Group>(null);
  const kneeR = useRef<Group>(null);
  const shoulderL = useRef<Group>(null);
  const shoulderR = useRef<Group>(null);
  const elbowL = useRef<Group>(null);
  const phase = useRef(0);
  const stride = useRef(0);

  useFrame((state, dt) => {
    const { speed, sinceFire } = anim.current;
    // blend the stride in and out so starting and stopping look smooth
    const target = Math.min(speed / 6.5, 1.5);
    stride.current += (target - stride.current) * Math.min(1, dt * 10);
    const s = stride.current;
    phase.current += dt * (4 + speed * 1.15);
    const p = phase.current;
    const swing = Math.sin(p) * 0.75 * s;

    if (hipL.current && hipR.current && kneeL.current && kneeR.current) {
      hipL.current.rotation.x = swing;
      hipR.current.rotation.x = -swing;
      kneeL.current.rotation.x = Math.max(0, -Math.sin(p)) * 1.1 * s;
      kneeR.current.rotation.x = Math.max(0, Math.sin(p)) * 1.1 * s;
    }

    // idle breathing plus a bob on each step
    const t = state.clock.elapsedTime;
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(p)) * 0.06 * s + Math.sin(t * 2) * 0.012;
      body.current.rotation.z = Math.sin(p) * 0.04 * s;
    }
    if (head.current) head.current.rotation.y = Math.sin(t * 0.7) * 0.12 * (1 - Math.min(s, 1));

    // the blaster arm comes up to aim after a shot, then relaxes
    const aim = Math.max(0, 1 - Math.max(0, sinceFire - 0.6) * 2.5);
    if (shoulderR.current) {
      shoulderR.current.rotation.x = -1.45 * aim + swing * 0.6 * (1 - aim);
    }
    if (shoulderL.current && elbowL.current) {
      shoulderL.current.rotation.x = -swing * 0.8;
      elbowL.current.rotation.x = -0.35 - s * 0.3;
    }
  });

  return (
    <group>
      {/* legs */}
      <group ref={hipL} position={[-0.17, 0.92, 0]}>
        <Joint position={[0, 0, 0]} />
        <Part size={[0.16, 0.42, 0.18]} position={[0, -0.23, 0]} />
        <group ref={kneeL} position={[0, -0.46, 0]}>
          <Joint position={[0, 0, 0]} />
          <Part size={[0.14, 0.4, 0.16]} position={[0, -0.22, 0]} />
          <Part size={[0.18, 0.08, 0.3]} position={[0, -0.42, 0.05]} />
        </group>
      </group>
      <group ref={hipR} position={[0.17, 0.92, 0]}>
        <Joint position={[0, 0, 0]} />
        <Part size={[0.16, 0.42, 0.18]} position={[0, -0.23, 0]} />
        <group ref={kneeR} position={[0, -0.46, 0]}>
          <Joint position={[0, 0, 0]} />
          <Part size={[0.14, 0.4, 0.16]} position={[0, -0.22, 0]} />
          <Part size={[0.18, 0.08, 0.3]} position={[0, -0.42, 0.05]} />
        </group>
      </group>

      {/* upper body */}
      <group ref={body}>
        <Part size={[0.46, 0.18, 0.28]} position={[0, 1.0, 0]} />
        <Part size={[0.66, 0.52, 0.38]} position={[0, 1.38, 0]} />
        {/* chest plate with the accent stripe */}
        <Part size={[0.3, 0.08, 0.02]} position={[0, 1.46, 0.2]} color={COLORS.orange} edge={COLORS.orange} />

        <group ref={head} position={[0, 1.78, 0]}>
          <Part size={[0.36, 0.3, 0.34]} position={[0, 0.06, 0]} />
          <mesh position={[0, 0.08, 0.175]}>
            <boxGeometry args={[0.28, 0.08, 0.02]} />
            <meshBasicMaterial color={COLORS.orange} toneMapped={false} />
          </mesh>
          <Part size={[0.03, 0.16, 0.03]} position={[0.12, 0.3, -0.05]} />
        </group>

        {/* left arm */}
        <group ref={shoulderL} position={[-0.42, 1.56, 0]}>
          <Joint position={[0, 0, 0]} />
          <Part size={[0.13, 0.32, 0.14]} position={[0, -0.18, 0]} />
          <group ref={elbowL} position={[0, -0.36, 0]}>
            <Part size={[0.12, 0.3, 0.13]} position={[0, -0.16, 0]} />
          </group>
        </group>

        {/* right arm, holding the blaster */}
        <group ref={shoulderR} position={[0.42, 1.56, 0]}>
          <Joint position={[0, 0, 0]} />
          <Part size={[0.13, 0.32, 0.14]} position={[0, -0.18, 0]} />
          <Part size={[0.12, 0.3, 0.13]} position={[0, -0.5, 0]} />
          {/* blaster points along the forearm, so it aims forward when the arm is raised */}
          <Part size={[0.14, 0.42, 0.16]} position={[0, -0.72, 0.06]} color={JOINT} />
          <mesh position={[0, -0.95, 0.06]}>
            <cylinderGeometry args={[0.04, 0.04, 0.06, 12]} />
            <meshBasicMaterial color={COLORS.orange} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
