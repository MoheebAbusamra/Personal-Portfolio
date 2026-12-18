/**
 * The player: a kinematic capsule moved by Rapier's character controller,
 * a follow camera, aiming at the pointer on the ground, and hitscan shooting.
 * Q transforms the robot into a faster car that cannot shoot. The car drives
 * like one: W and S for throttle and brake, A and D to steer, and a chase
 * camera behind it that the mouse swings around.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier';
import type { Collider, KinematicCharacterController } from '@dimforge/rapier3d-compat';
import { Group, MathUtils, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { CAMERA, PLAYER } from './config';
import { input } from './input';
import { pose } from './save';
import { spawnBurst, spawnTracer } from './fx';
import { useGame } from './store';
import { RobotModel, type RobotAnim } from './robot/RobotModel';
import type { BodyTag } from './types';

export interface Interactable {
  id: string;
  position: Vector3;
  /** Only reachable once its zone is open. */
  enabled: () => boolean;
}

const GRAVITY = 24;
const TURN_RATE = 14;
/** Car handling. */
const CAR = {
  accel: 16,
  brake: 30,
  drag: 1.6,
  reverse: 6,
  /** Front wheel lock in radians. */
  maxSteer: 0.55,
  wheelbase: 1.9,
  /** Mouse swings the chase camera this far around the car, in radians. */
  look: 1.1,
};
const REACH = 3.4;
/** The end of the barrels while aiming, from the feet. The cannon is on the right arm. */
const MUZZLE = new Vector3(-0.7, PLAYER.muzzleHeight, 1.1);
/** From the feet to the middle of the capsule. */
const CENTRE = PLAYER.halfHeight + PLAYER.radius;

// scratch objects, reused every frame
const move = new Vector3();
const aimPoint = new Vector3();
const aimDir = new Vector3();
const muzzle = new Vector3();
const hitPoint = new Vector3();
const camTarget = new Vector3();
const lookAt = new Vector3();
const ndc = new Vector2();
const raycaster = new Raycaster();
const aimPlane = new Plane(new Vector3(0, 1, 0), -PLAYER.muzzleHeight);
const lerp = MathUtils.lerp;
const ease = (t: number) => t * t * (3 - 2 * t);

export function Player({ interactables }: { interactables: Interactable[] }) {
  const { world, rapier } = useRapier();
  const camera = useThree((s) => s.camera);
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<Collider>(null);
  const model = useRef<Group>(null);
  const controller = useRef<KinematicCharacterController | null>(null);
  const anim = useRef<RobotAnim>({ speed: 0, sinceFire: 10, morph: 0, forward: 0, steer: 0 });
  const state = useRef({
    vy: 0,
    yaw: pose.yaw,
    cooldown: 0,
    car: false,
    v: 0,
    camYaw: pose.yaw + Math.PI,
    chase: 0,
  });
  const respawns = useGame((s) => s.respawns);
  // a saved game starts where it was left
  const start = useMemo<[number, number, number]>(() => [pose.x, PLAYER.spawn[1], pose.z], []);
  const playing = useGame((s) => s.phase === 'playing');

  const tag = useMemo<BodyTag>(() => ({ kind: 'player' }), []);

  useEffect(() => {
    const c = world.createCharacterController(0.05);
    c.enableSnapToGround(0.4);
    c.enableAutostep(0.35, 0.2, true);
    c.setApplyImpulsesToDynamicBodies(true);
    c.setSlideEnabled(true);
    controller.current = c;
    return () => {
      world.removeCharacterController(c);
      controller.current = null;
    };
  }, [world]);

  // starting over puts the robot back on the spawn pad
  useEffect(() => {
    if (respawns === 0) return;
    const [x, y, z] = PLAYER.spawn;
    body.current?.setTranslation({ x, y, z }, true);
    Object.assign(state.current, { vy: 0, yaw: 0, car: false, v: 0 });
  }, [respawns]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const rb = body.current;
    const col = collider.current;
    const ctrl = controller.current;
    if (!rb || !col || !ctrl) return;
    const s = state.current;
    const pos = rb.translation();

    // ---- transform ----
    if (input.transformQueued) {
      input.transformQueued = false;
      if (playing) {
        s.car = !s.car;
        useGame.getState().setForm(s.car ? 'car' : 'robot');
      }
    }
    const a = anim.current;
    const step = dt / PLAYER.transformTime;
    a.morph = s.car ? Math.min(1, a.morph + step) : Math.max(0, a.morph - step);
    const morphing = a.morph > 0.02 && a.morph < 0.98;
    const isCar = a.morph >= 0.98;

    // ---- movement ----
    const throttle = playing ? -input.move.z : 0;
    const steerIn = playing ? -input.move.x : 0;
    if (isCar) {
      // a simple bicycle model: speed along the heading, yaw from the steering angle
      const top = input.sprint ? PLAYER.carSprint : PLAYER.carSpeed;
      if (throttle > 0) s.v += (s.v < 0 ? CAR.brake : CAR.accel) * throttle * dt;
      else if (throttle < 0) s.v += (s.v > 0 ? CAR.brake : CAR.accel) * throttle * dt;
      s.v -= s.v * CAR.drag * dt * (throttle === 0 ? 1 : 0.25);
      s.v = Math.min(top, Math.max(-CAR.reverse, s.v));
      if (throttle === 0 && Math.abs(s.v) < 0.05) s.v = 0;
      a.steer += (steerIn * CAR.maxSteer - a.steer) * Math.min(1, dt * 8);
      s.yaw += (s.v / CAR.wheelbase) * Math.tan(a.steer) * dt;
      move.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)).multiplyScalar(s.v * dt);
    } else {
      s.v *= Math.max(0, 1 - dt * 6);
      a.steer *= Math.max(0, 1 - dt * 8);
      move.set(playing ? input.move.x : 0, 0, playing ? input.move.z : 0);
      if (move.lengthSq() > 1) move.normalize();
      move.multiplyScalar((input.sprint ? PLAYER.sprint : PLAYER.speed) * dt * (morphing ? 0.3 : 1));
      // while the parts fold, the car coasts out of its speed
      move.x += Math.sin(s.yaw) * s.v * dt;
      move.z += Math.cos(s.yaw) * s.v * dt;
    }
    s.vy -= GRAVITY * dt;
    move.y = s.vy * dt;

    ctrl.computeColliderMovement(col, move, rapier.QueryFilterFlags.EXCLUDE_SENSORS);
    const done = ctrl.computedMovement();
    if (ctrl.computedGrounded()) s.vy = 0;
    const next = { x: pos.x + done.x, y: pos.y + done.y, z: pos.z + done.z };
    if (next.y < -20) Object.assign(next, { x: PLAYER.spawn[0], y: PLAYER.spawn[1], z: PLAYER.spawn[2] });
    rb.setNextKinematicTranslation(next);
    pose.x = next.x;
    pose.z = next.z;
    pose.yaw = s.yaw;
    const ground = Math.hypot(done.x, done.z) / dt;
    a.speed = ground;
    // a wall stops the car instead of letting the wheels spin on
    if (isCar && Math.abs(s.v) > ground + 1) s.v = Math.sign(s.v) * ground;
    a.forward = isCar ? s.v : ground;

    // ---- aim: the pointer on the muzzle-height plane, else the walking direction.
    // The car's heading comes from its steering above. ----
    let hasAim = false;
    if (input.pointer.active && a.morph < 0.02) {
      ndc.set(input.pointer.x, input.pointer.y);
      raycaster.setFromCamera(ndc, camera);
      hasAim = raycaster.ray.intersectPlane(aimPlane, aimPoint) !== null;
    }
    if (hasAim) {
      aimDir.set(aimPoint.x - next.x, 0, aimPoint.z - next.z);
    } else if (Math.abs(done.x) + Math.abs(done.z) > 1e-4) {
      aimDir.set(done.x, 0, done.z);
    } else {
      aimDir.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    }
    if (!isCar && aimDir.lengthSq() > 0.04) {
      const targetYaw = Math.atan2(aimDir.x, aimDir.z);
      let delta = targetYaw - s.yaw;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      s.yaw += delta * Math.min(1, dt * TURN_RATE);
    }
    if (model.current) model.current.rotation.y = s.yaw;

    // ---- shooting (hitscan through Rapier) ----
    s.cooldown -= dt;
    anim.current.sinceFire += dt;
    // the blaster only works in robot form
    const canFire = playing && a.morph < 0.02;
    if (!canFire) input.fireQueued = false;
    if (canFire && (input.firing || input.fireQueued) && s.cooldown <= 0) {
      input.fireQueued = false;
      s.cooldown = PLAYER.fireCooldown;
      anim.current.sinceFire = 0;
      fire(next, s.yaw, hasAim);
    }

    // ---- nearest project pedestal in reach ----
    let near: string | null = null;
    let best = REACH;
    for (const item of interactables) {
      if (!item.enabled()) continue;
      const d = Math.hypot(item.position.x - next.x, item.position.z - next.z);
      if (d < best) [best, near] = [d, item.id];
    }
    useGame.getState().setNearProject(near);

    // ---- camera: top down over the robot, a chase camera behind the car ----
    s.chase += ((s.car ? 1 : 0) - s.chase) * Math.min(1, dt * 2.5);
    const look = input.pointer.active ? input.pointer.x * CAR.look : 0;
    let dYaw = s.yaw + Math.PI + look - s.camYaw;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    s.camYaw += dYaw * Math.min(1, dt * 4);
    const c = ease(s.chase);
    const back = CAMERA.chase.distance;
    camTarget.set(
      next.x + lerp(CAMERA.offset[0], Math.sin(s.camYaw) * back, c),
      next.y + lerp(CAMERA.offset[1], CAMERA.chase.height, c),
      next.z + lerp(CAMERA.offset[2], Math.cos(s.camYaw) * back, c),
    );
    camera.position.lerp(camTarget, 1 - Math.exp(-CAMERA.follow * (1 + c) * dt));
    const ahead = CAMERA.chase.lookAhead * c;
    lookAt.set(next.x + Math.sin(s.yaw) * ahead, next.y + 0.6 - c * 0.7, next.z + Math.cos(s.yaw) * ahead);
    camera.lookAt(lookAt);
  });

  function fire(from: { x: number; y: number; z: number }, yaw: number, aimed: boolean) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    // muzzle offset rotated by yaw (feet origin)
    muzzle.set(
      from.x + MUZZLE.x * cos + MUZZLE.z * sin,
      from.y - CENTRE + MUZZLE.y,
      from.z - MUZZLE.x * sin + MUZZLE.z * cos,
    );
    aimDir.set(sin, 0, cos);
    // the barrels sit beside the body, so shots turn in to meet the pointer
    if (aimed && Math.hypot(aimPoint.x - from.x, aimPoint.z - from.z) > 2.5) {
      aimDir.set(aimPoint.x - muzzle.x, 0, aimPoint.z - muzzle.z).normalize();
    }

    const ray = new rapier.Ray(muzzle, aimDir);
    const hit = world.castRay(
      ray,
      PLAYER.range,
      true,
      rapier.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      collider.current ?? undefined,
    );
    const distance = hit ? hit.timeOfImpact : PLAYER.range;
    hitPoint.copy(muzzle).addScaledVector(aimDir, distance);
    spawnTracer(muzzle, hitPoint);

    const game = useGame.getState();
    game.shoot();
    if (!hit) return;

    const target = hit.collider.parent()?.userData as BodyTag | undefined;
    if (target?.kind === 'target') {
      spawnBurst(hitPoint, 34, 8);
      game.hitTarget(target.id);
    } else {
      spawnBurst(hitPoint, 5, 3);
    }
  }

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={start}
      enabledRotations={[false, false, false]}
      userData={tag}
    >
      <CapsuleCollider ref={collider} args={[PLAYER.halfHeight, PLAYER.radius]} />
      <group ref={model} position={[0, -CENTRE, 0]}>
        <RobotModel anim={anim} />
      </group>
    </RigidBody>
  );
}
