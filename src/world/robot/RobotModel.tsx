/**
 * The player: a heavy robot in sand armour that folds into its own off-road car.
 * The grille is its chest, the front arches its shoulders, the cab its back and
 * the shins the rear bed. Made in tools/robot, posed here.
 *
 * Standing, a small skeleton walks, aims and recoils. Its feet decide the height
 * of the hips, so the lower foot always stands on the ground. As a car, the
 * wheels roll and steer, and the body leans, squats and dives over them.
 *
 * Origin is on the ground, facing +z. The parent sets position and yaw.
 */
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AdditiveBlending,
  MathUtils,
  type BufferGeometry,
  type Group,
  type Mesh,
  type Object3D,
} from 'three';
import { createRobotMaterial } from './material';
import { createRig, placePart, smooth, solveJoints, type Part } from './rig';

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

const MODEL = '/models/robot.glb';
const WHEEL_RADIUS = 0.26;

const { lerp, clamp, damp } = MathUtils;

const isWheel = (part: Part) => part.mesh === 'wheel';

export function RobotModel({ anim }: { anim: RefObject<RobotAnim> }) {
  const gl = useThree((state) => state.gl);
  const { nodes } = useGLTF(MODEL, false, true);
  const rig = useMemo(createRig, []);
  const paint = useMemo(() => createRobotMaterial(gl), [gl]);
  useEffect(() => paint.dispose, [paint]);

  const body = useRef<Group>(null);
  const flash = useRef<Group>(null);
  const targets = useRef(new Map<string, Object3D>());
  const spins = useRef(new Map<string, Object3D>());
  const rest = useMemo(() => {
    solveJoints(rig.order, 0);
    return Math.min(rig.joints.ankleL.world.elements[13]!, rig.joints.ankleR.world.elements[13]!);
  }, [rig]);
  const state = useRef({
    phase: 0,
    stride: 0,
    aim: 0,
    roll: 0,
    speed: 0,
    squat: 0,
    lean: 0,
    settle: 9,
    morph: 0,
  });

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const { speed, sinceFire, morph, forward, steer } = anim.current;
    const s = state.current;
    const j = rig.joints;
    const t = clock.elapsedTime;
    const standing = 1 - smooth(morph);

    // ---- walk ----
    s.stride = damp(s.stride, Math.min(speed / 6.5, 1.25) * standing, 10, dt);
    s.phase += dt * (2 + speed * 1.7);
    const k = s.stride;
    const sin = Math.sin(s.phase);
    const cos = Math.cos(s.phase);
    s.aim = damp(s.aim, sinceFire < 1.1 && morph < 0.02 ? 1 : 0, sinceFire < 1.1 ? 26 : 7, dt);
    const steady = 1 - s.aim * 0.85;
    const kick = Math.exp(-sinceFire * 16) * s.aim;

    for (const [hip, knee, ankle, side] of [
      [j.hipL, j.kneeL, j.ankleL, 1],
      [j.hipR, j.kneeR, j.ankleR, -1],
    ] as const) {
      const swing = -side * sin * 0.62 * k - 0.1 * k;
      const bend = Math.max(0, side * cos) * 0.95 * k + 0.12 * k;
      hip.turn.x = swing;
      knee.turn.x = bend;
      ankle.turn.x = -(swing + bend) * 0.75;
    }
    const breathe = Math.sin(t * 1.7);
    j.hips.turn.set(0, -sin * 0.12 * k, cos * 0.035 * k);
    j.spine.turn.set(0.13 * k - kick * 0.05, sin * 0.1 * k * steady, 0);
    j.chest.turn.set(0.05 * k * steady + breathe * 0.008, sin * 0.16 * k * steady, -cos * 0.05 * k * steady);
    j.chest.shift.y = breathe * 0.008 * (1 - k);
    j.neck.turn.set(-0.1 * k, Math.sin(t * 0.6) * 0.22 * (1 - Math.min(1, k * 2)) * steady, 0);
    j.shoulderL.turn.set(sin * 0.55 * k + breathe * 0.012, 0, 0.05 * k);
    j.shoulderR.turn.set(-sin * 0.55 * k - breathe * 0.012, 0, -0.05 * k);
    j.elbowL.turn.x = -0.35 * k - Math.max(0, -sin) * 0.3 * k;
    j.elbowR.turn.x = -0.35 * k - Math.max(0, sin) * 0.3 * k;
    solveJoints(rig.order, smooth(s.aim));
    // stand on the lower foot
    const drop = rest - Math.min(j.ankleL.world.elements[13]!, j.ankleR.world.elements[13]!);

    // ---- parts ----
    s.roll += (forward * dt) / WHEEL_RADIUS;
    for (const part of rig.parts) {
      const target = targets.current.get(part.name);
      if (!target) continue;
      placePart(part, target, morph, drop);
      const spin = spins.current.get(part.name);
      if (spin) {
        // left wheels are the right one turned round, so they roll the other way
        spin.rotation.x = part.name.endsWith('L') ? -s.roll : s.roll;
        spin.rotation.y = part.name.startsWith('wheelF') ? steer * morph : 0;
      }
    }

    // ---- recoil and flash ----
    const cannon = targets.current.get('cannon');
    if (cannon && morph < 0.02) cannon.translateY(kick * 0.16);
    if (flash.current) {
      const on = sinceFire < 0.06 && morph < 0.02;
      flash.current.visible = on;
      if (on) flash.current.scale.set(1, 0.7 + Math.random() * 0.8, 1);
    }

    // ---- car body over its wheels, and the thud when the fold lands ----
    if (s.morph !== morph && (morph === 0 || morph === 1)) s.settle = 0;
    s.morph = morph;
    s.settle += dt;
    const accel = dt > 0 ? (forward - s.speed) / dt : 0;
    s.speed = forward;
    s.squat = damp(s.squat, clamp(accel / 30, -1, 1) * morph, 7, dt);
    s.lean = damp(s.lean, steer * clamp(forward / 12, -1, 1) * morph, 7, dt);
    if (body.current) {
      const thud = Math.exp(-s.settle * 7) * Math.cos(s.settle * 22);
      const bump = Math.sin(s.roll * 1.7) * 0.008 * Math.min(1, Math.abs(forward) / 8) * morph;
      body.current.position.y = bump - thud * lerp(0.05, 0.07, morph);
      body.current.rotation.set(-s.squat * 0.075, 0, s.lean * 0.22);
    }
  });

  const draw = (part: Part) => {
    const source = nodes[part.mesh] as Mesh | undefined;
    if (!source) return null;
    // the loader keeps each mesh's unpacking transform on its node
    const mesh = (
      <mesh
        geometry={source.geometry as BufferGeometry}
        material={paint.material}
        position={source.position}
        quaternion={source.quaternion}
        scale={source.scale}
        castShadow
        receiveShadow
      />
    );
    const keep = (map: Map<string, Object3D>) => (o: Object3D | null) => {
      if (o) map.set(part.name, o);
      else map.delete(part.name);
    };
    return (
      <group key={part.name} ref={keep(targets.current)}>
        {isWheel(part) ? (
          <group ref={keep(spins.current)} rotation-order="YXZ">
            {mesh}
          </group>
        ) : (
          mesh
        )}
        {part.name === 'cannon' && (
          <group ref={flash} position={[0, -0.45, 0.27]} visible={false}>
            {/* two flames, one per barrel */}
            {[-0.058, 0.058].map((x) => (
              <mesh key={x} position={[x, -0.13, 0]} rotation-x={Math.PI}>
                <coneGeometry args={[0.055, 0.3, 7]} />
                <meshBasicMaterial
                  color="#d9f3ff"
                  transparent
                  opacity={0.9}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>
        )}
      </group>
    );
  };

  return (
    <group>
      <group ref={body}>{rig.parts.filter((p) => !isWheel(p)).map(draw)}</group>
      {rig.parts.filter(isWheel).map(draw)}
    </group>
  );
}

useGLTF.preload(MODEL, false, true);
