/**
 * The player robot, built from primitives so it ships with no model download.
 * Drawn like the rest of blueprint mode: navy panels, cyan edges, an orange visor.
 *
 * It transforms into a four-wheeled car. Every part has a robot pose and a car
 * pose, and `anim.morph` (0 robot, 1 car) blends between them:
 *   legs   fold back into the rear rails
 *   arms   swing forward into the front rails, the blaster becomes a headlight
 *   torso  drops into the cabin, the visor becomes the windscreen
 *   wheels and the chassis grow in from nothing
 *
 * Origin is at the feet, facing +z. The parent sets position and yaw.
 */
import { useRef, type RefObject, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import { MathUtils, type Group } from 'three';
import { COLORS } from './config';

export interface RobotAnim {
  /** Ground speed in m/s. */
  speed: number;
  /** Seconds since the last shot. */
  sinceFire: number;
  /** 0 is the robot, 1 the car. */
  morph: number;
  /** Signed speed along the heading in m/s, so wheels roll backwards in reverse. */
  forward: number;
  /** Front wheel angle in radians, positive turns left. */
  steer: number;
}

const lerp = MathUtils.lerp;
/** Ease the blend so parts start and land softly. */
const ease = (t: number) => t * t * (3 - 2 * t);
const CAR_SCALE = 1.3;
const WHEEL_R = 0.26;
const WHEELS: { at: [number, number, number]; front: boolean }[] = [
  { at: [-0.52, WHEEL_R, 0.72], front: true },
  { at: [0.52, WHEEL_R, 0.72], front: true },
  { at: [-0.52, WHEEL_R, -0.72], front: false },
  { at: [0.52, WHEEL_R, -0.72], front: false },
];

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
  const root = useRef<Group>(null);
  const chassis = useRef<Group>(null);
  const wheels = useRef<Group>(null);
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
  const roll = useRef(0);

  useFrame((state, dt) => {
    const { speed, sinceFire } = anim.current;
    const m = ease(anim.current.morph);
    const walk = 1 - m;
    // blend the stride in and out so starting and stopping look smooth
    const target = Math.min(speed / 6.5, 1.5) * walk;
    stride.current += (target - stride.current) * Math.min(1, dt * 10);
    const s = stride.current;
    phase.current += dt * (4 + speed * 1.15);
    const p = phase.current;
    const swing = Math.sin(p) * 0.75 * s;
    const t = state.clock.elapsedTime;

    if (root.current) root.current.scale.setScalar(lerp(1, CAR_SCALE, m));

    // legs: walk, or fold back flat into the rear of the car
    if (hipL.current && hipR.current && kneeL.current && kneeR.current) {
      for (const [hip, side] of [
        [hipL.current, -1],
        [hipR.current, 1],
      ] as const) {
        hip.position.set(side * lerp(0.17, 0.3, m), lerp(0.92, 0.5, m), lerp(0, -0.05, m));
      }
      hipL.current.rotation.x = lerp(swing, Math.PI / 2, m);
      hipR.current.rotation.x = lerp(-swing, Math.PI / 2, m);
      kneeL.current.rotation.x = Math.max(0, -Math.sin(p)) * 1.1 * s;
      kneeR.current.rotation.x = Math.max(0, Math.sin(p)) * 1.1 * s;
    }

    // torso drops into the cabin, with idle breathing and a step bob as a robot
    if (body.current) {
      const bob = Math.abs(Math.sin(p)) * 0.06 * s + Math.sin(t * 2) * 0.012 * walk;
      body.current.position.set(0, lerp(0, -0.78, m) + bob, lerp(0, 0.05, m));
      body.current.rotation.z = Math.sin(p) * 0.04 * s;
    }
    if (head.current) {
      head.current.position.y = lerp(1.78, 1.6, m);
      head.current.rotation.y = Math.sin(t * 0.7) * 0.12 * (1 - Math.min(s, 1)) * walk;
    }

    // arms: aim and swing as a robot, point straight ahead as the car's front rails
    const aim = Math.max(0, 1 - Math.max(0, sinceFire - 0.6) * 2.5) * walk;
    if (shoulderR.current) {
      shoulderR.current.rotation.x = lerp(-1.45 * aim + swing * 0.6 * (1 - aim), -Math.PI / 2, m);
    }
    if (shoulderL.current && elbowL.current) {
      shoulderL.current.rotation.x = lerp(-swing * 0.8, -Math.PI / 2, m);
      elbowL.current.rotation.x = lerp(-0.35 - s * 0.3, 0, m);
    }

    // chassis and wheels grow in. Wheels roll with the signed speed and the
    // front pair turns with the steering. The chassis leans out of a turn.
    const { forward, steer } = anim.current;
    if (chassis.current) {
      chassis.current.scale.setScalar(Math.max(m, 0.001));
      const lean = -steer * Math.min(Math.abs(forward) / 12, 1) * 0.18 * m;
      chassis.current.rotation.z += (lean - chassis.current.rotation.z) * Math.min(1, dt * 8);
    }
    roll.current += (forward * dt) / WHEEL_R;
    if (wheels.current) {
      wheels.current.children.forEach((w, i) => {
        w.scale.setScalar(Math.max(m, 0.001));
        w.rotation.y = WHEELS[i]?.front ? steer : 0;
        const spin = w.children[0];
        if (spin) spin.rotation.x = roll.current;
      });
    }
  });

  return (
    <group ref={root}>
      {/* car parts, hidden (scale 0) while standing */}
      <group ref={chassis} position={[0, 0.36, 0]}>
        <Part size={[0.9, 0.14, 1.9]} />
        <Part
          size={[0.06, 0.06, 1.7]}
          position={[-0.46, 0.1, 0]}
          color={COLORS.orange}
          edge={COLORS.orange}
        />
        <Part size={[0.06, 0.06, 1.7]} position={[0.46, 0.1, 0]} color={COLORS.orange} edge={COLORS.orange} />
      </group>
      <group ref={wheels}>
        {WHEELS.map((w, i) => (
          <group key={i} position={w.at}>
            {/* steering group (y) holds the rolling group (x) */}
            <group>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.2, 20]} />
                <meshStandardMaterial color="#0a1428" roughness={0.9} />
                <Edges color={COLORS.cyan} threshold={30} />
              </mesh>
              {/* spokes on both faces, so the roll is visible */}
              {[-0.105, 0.105].map((x) =>
                [0, Math.PI / 3, (2 * Math.PI) / 3].map((a) => (
                  <mesh key={`${x}-${a}`} position={[x, 0, 0]} rotation={[a, 0, 0]}>
                    <boxGeometry args={[0.012, WHEEL_R * 1.7, 0.05]} />
                    <meshBasicMaterial color={a === 0 ? COLORS.orange : COLORS.cyan} toneMapped={false} />
                  </mesh>
                )),
              )}
            </group>
          </group>
        ))}
      </group>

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
