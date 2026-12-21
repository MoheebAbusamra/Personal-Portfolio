/**
 * The player: a kinematic capsule moved by Rapier's character controller,
 * a follow camera, aiming at the pointer on the ground, and hitscan shooting.
 * Q transforms the robot into a faster car that steers where it drives and
 * cannot shoot.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier';
import type { Collider, KinematicCharacterController } from '@dimforge/rapier3d-compat';
import { Group, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { CAMERA, PLAYER } from './config';
import { input } from './input';
import { spawnBurst, spawnTracer } from './fx';
import { useGame } from './store';
import { RobotModel, type RobotAnim } from './RobotModel';
import type { BodyTag } from './types';

export interface Interactable {
  id: string;
  position: Vector3;
  /** Only reachable once its zone is open. */
  enabled: () => boolean;
}

const GRAVITY = 24;
const TURN_RATE = 14;
const CAR_TURN_RATE = 7;
const REACH = 3.4;
const MUZZLE = new Vector3(0.42, PLAYER.muzzleHeight, 1.0);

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

export function Player({ interactables }: { interactables: Interactable[] }) {
  const { world, rapier } = useRapier();
  const camera = useThree((s) => s.camera);
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<Collider>(null);
  const model = useRef<Group>(null);
  const controller = useRef<KinematicCharacterController | null>(null);
  const anim = useRef<RobotAnim>({ speed: 0, sinceFire: 10, morph: 0 });
  const state = useRef({ vy: 0, yaw: 0, cooldown: 0, car: false });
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

    // ---- movement (slowed while the parts move) ----
    move.set(playing ? input.move.x : 0, 0, playing ? input.move.z : 0);
    if (move.lengthSq() > 1) move.normalize();
    const speed = isCar
      ? input.sprint
        ? PLAYER.carSprint
        : PLAYER.carSpeed
      : input.sprint
        ? PLAYER.sprint
        : PLAYER.speed;
    move.multiplyScalar(speed * dt * (morphing ? 0.3 : 1));
    s.vy -= GRAVITY * dt;
    move.y = s.vy * dt;

    ctrl.computeColliderMovement(col, move, rapier.QueryFilterFlags.EXCLUDE_SENSORS);
    const done = ctrl.computedMovement();
    if (ctrl.computedGrounded()) s.vy = 0;
    const next = { x: pos.x + done.x, y: pos.y + done.y, z: pos.z + done.z };
    if (next.y < -20) Object.assign(next, { x: PLAYER.spawn[0], y: PLAYER.spawn[1], z: PLAYER.spawn[2] });
    rb.setNextKinematicTranslation(next);
    anim.current.speed = Math.hypot(done.x, done.z) / dt;

    // ---- aim: the pointer on the muzzle-height plane, else the walking direction.
    // The car always faces where it drives. ----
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
    if (aimDir.lengthSq() > 0.04) {
      const targetYaw = Math.atan2(aimDir.x, aimDir.z);
      let delta = targetYaw - s.yaw;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      s.yaw += delta * Math.min(1, dt * (a.morph > 0.5 ? CAR_TURN_RATE : TURN_RATE));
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
      fire(next, s.yaw);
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

    // ---- follow camera ----
    camTarget.set(next.x + CAMERA.offset[0], next.y + CAMERA.offset[1], next.z + CAMERA.offset[2]);
    camera.position.lerp(camTarget, 1 - Math.exp(-CAMERA.follow * dt));
    lookAt.set(next.x, next.y + 0.6, next.z);
    camera.lookAt(lookAt);
  });

  function fire(from: { x: number; y: number; z: number }, yaw: number) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    // muzzle offset rotated by yaw (feet origin: collider centre is 0.95 up)
    muzzle.set(
      from.x + MUZZLE.x * cos + MUZZLE.z * sin,
      from.y - 0.95 + MUZZLE.y,
      from.z - MUZZLE.x * sin + MUZZLE.z * cos,
    );
    aimDir.set(sin, 0, cos);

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
      position={PLAYER.spawn}
      enabledRotations={[false, false, false]}
      userData={tag}
    >
      <CapsuleCollider ref={collider} args={[PLAYER.halfHeight, PLAYER.radius]} />
      <group ref={model} position={[0, -0.95, 0]}>
        <RobotModel anim={anim} />
      </group>
    </RigidBody>
  );
}
