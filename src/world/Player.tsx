/**
 * The player: a kinematic capsule moved by Rapier's character controller, a
 * follow camera, aiming at the pointer on the ground, and the blaster.
 *
 * As the robot it walks, runs and shoots: a click is a quick shot, holding
 * charges a strong one. Q folds it into a car that drives like one: W and S for
 * throttle and brake, A and D to steer, Shift to boost. The car
 * cannot shoot, but it can ram. Turning back into the robot at speed leaps.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  CapsuleCollider,
  interactionGroups,
  RigidBody,
  useRapier,
  type RapierRigidBody,
} from '@react-three/rapier';
import type { Collider, KinematicCharacterController } from '@dimforge/rapier3d-compat';
import {
  AdditiveBlending,
  Fog,
  Group,
  MathUtils,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  type Mesh,
  type PerspectiveCamera,
} from 'three';
import { bumpCars } from './bay/race';
import {
  aimed as aimedAt,
  addCombo,
  firstFoe,
  foes,
  hurtPlayer,
  pickers,
  shotPassed,
  throwBolt,
  useCombat,
} from './combat';
import { CAMERA, FLOOR_LAYER, PLAYER } from './config';
import { isTouch } from './device';
import { overview } from './ending';
import { PAINT, spawnBurst, spawnFlash, spawnRing, spawnScorch, spawnTracer, spawnTrack } from './fx';
import { input } from './input';
import { calm, follow, kick, mode, orders, player, shake, time, wrapAngle } from './play';
import { Piece } from './models';
import { pose } from './save';
import { sound } from './sound';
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
/** Car handling. It follows its wheels and never slides. */
const CAR = {
  accel: 11,
  brake: 24,
  drag: 1.4,
  reverse: 5,
  /** Front wheel lock in radians. */
  maxSteer: 0.5,
  wheelbase: 1.9,
  /** The fastest it may turn, in radians per second. Fast driving steers gently because of it. */
  turn: 1.75,
  /** Mouse swings the chase camera this far around the car, in radians. */
  look: 0.7,
  /** Fast enough to ram something. */
  ram: 5,
  /** With a crate on the back. */
  cargo: 0.95,
};
const LEAP = { up: 8.6, reach: 5.2 };
const REACH = 3.4;
/** The end of the barrels while aiming, from the feet. The cannon is on the right arm. */
const MUZZLE = new Vector3(-0.7, PLAYER.muzzleHeight, 1.1);
/** From the feet to the middle of the capsule. */
const CENTRE = PLAYER.halfHeight + PLAYER.radius;
/** The gap the controller keeps to everything it touches. */
const GAP = 0.05;
/**
 * The floor is flat, so its height is known. The controller would find it anew
 * every frame, a little different each time, and the car would drive as if over
 * bricks. It only looks at walls and ramps.
 */
const FLOOR = CENTRE + GAP;
const NOT_THE_FLOOR = interactionGroups(
  0,
  Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== FLOOR_LAYER),
);
const FOG = { near: 34, far: 82 };

// scratch objects, reused every frame
const move = new Vector3();
const aimPoint = new Vector3();
const aimDir = new Vector3();
const muzzle = new Vector3();
const hitPoint = new Vector3();
const camTarget = new Vector3();
const lookAt = new Vector3();
const flyAt = new Vector3();
const flyLook = new Vector3();
const ndc = new Vector2();
const raycaster = new Raycaster();
const aimPlane = new Plane(new Vector3(0, 1, 0), -PLAYER.muzzleHeight);
const lowPlane = new Plane(new Vector3(0, 1, 0), -0.6);
const lowPoint = new Vector3();
const { lerp, damp } = MathUtils;
const ease = (t: number) => t * t * (3 - 2 * t);

export function Player({ interactables }: { interactables: Interactable[] }) {
  const { world, rapier } = useRapier();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<Collider>(null);
  const model = useRef<Group>(null);
  const glow = useRef<Mesh>(null);
  const cargo = useRef<Group>(null);
  const controller = useRef<KinematicCharacterController | null>(null);
  const anim = useRef<RobotAnim>({ speed: 0, sinceFire: 10, morph: 0, forward: 0, steer: 0 });
  const state = useRef({
    vy: 0,
    yaw: pose.yaw,
    pitch: 0,
    cooldown: 0,
    /** Seconds the trigger has been held. */
    held: 0,
    knockX: 0,
    knockZ: 0,
    ramRest: 0,
    /** How fast the ground carries the car upward, for the jump at the end of a ramp. */
    climb: 0,
    airborne: false,
    leaping: false,
    track: 0,
    car: false,
    v: 0,
    camYaw: pose.yaw + Math.PI,
    chase: 0,
    above: 0,
    staged: 0,
    wide: 0,
    side: 0,
    camera: null as Vector3 | null,
    /** Where the camera wanted to be a frame ago. */
    wanted: new Vector3(),
    look: new Vector3(pose.x, 0.6, pose.z),
  });
  const respawns = useGame((s) => s.respawns);
  // a saved game starts where it was left
  const start = useMemo<[number, number, number]>(() => [pose.x, PLAYER.spawn[1], pose.z], []);
  const touch = useMemo(isTouch, []);

  const tag = useMemo<BodyTag>(() => ({ kind: 'player' }), []);

  useEffect(() => {
    const c = world.createCharacterController(GAP);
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
    const [x, , z] = PLAYER.spawn;
    orders.place = { x, z, yaw: PLAYER.spawnYaw, car: false };
  }, [respawns]);

  useFrame(({ scene, size }) => {
    const dt = time.dt;
    const rb = body.current;
    const col = collider.current;
    const ctrl = controller.current;
    if (!rb || !col || !ctrl) return;
    const s = state.current;
    const a = anim.current;
    const playing = useGame.getState().phase === 'playing' && mode.control === 'free';
    const pos = rb.translation();

    // ---- orders from the rest of the game ----
    if (orders.place) {
      const { x, z, yaw, car } = orders.place;
      orders.place = null;
      Object.assign(pos, { x, y: FLOOR, z });
      rb.setTranslation(pos, true);
      Object.assign(s, { vy: 0, yaw, v: 0, car, held: 0, knockX: 0, knockZ: 0, leaping: false });
      a.morph = car ? 1 : 0;
      a.steer = 0;
      s.camYaw = yaw + Math.PI;
      useGame.getState().setForm(car ? 'car' : 'robot');
    }
    if (orders.knock) {
      s.knockX = orders.knock.x;
      s.knockZ = orders.knock.z;
      s.v *= 0.2;
      s.held = 0;
      orders.knock = null;
    }

    // ---- transform ----
    if (input.transformQueued) {
      input.transformQueued = false;
      if (playing && !mode.cargo && !mode.stage) transform(pos);
    }
    const step = (dt / PLAYER.transformTime) * (s.leaping ? 1.7 : 1);
    a.morph = s.car ? Math.min(1, a.morph + step) : Math.max(0, a.morph - step);
    const morphing = a.morph > 0.02 && a.morph < 0.98;
    const isCar = a.morph >= 0.98;
    if (morphing && Math.random() < dt * 26) {
      const at = {
        x: pos.x + Math.random() - 0.5,
        y: 0.5 + Math.random() * 1.2,
        z: pos.z + Math.random() - 0.5,
      };
      spawnBurst(at, 3, 4, { color: PAINT.hot, size: 0.07, life: 0.4 });
    }

    // ---- movement ----
    const throttle = playing ? -input.move.z : 0;
    const steerIn = playing ? -input.move.x : 0;
    if (isCar) {
      const boost = input.sprint && throttle > 0;
      // a simple bicycle model: speed along the heading, yaw from the steering angle
      const top = (boost ? PLAYER.carSprint : PLAYER.carSpeed) * (mode.cargo ? CAR.cargo : 1);
      if (throttle > 0) s.v += (s.v < 0 ? CAR.brake : CAR.accel) * throttle * dt;
      else if (throttle < 0) s.v += (s.v > 0 ? CAR.brake : CAR.accel) * throttle * dt;
      s.v -= s.v * CAR.drag * dt * (throttle === 0 ? 1 : 0.25);
      // the boost ends softly
      if (s.v > top) s.v = Math.max(top, s.v - 18 * dt);
      s.v = Math.max(-CAR.reverse, s.v);
      if (throttle === 0 && Math.abs(s.v) < 0.05) s.v = 0;
      const speed = Math.abs(s.v);
      // the wheels turn less the faster it goes, so it stays easy to hold
      const lock = Math.min(CAR.maxSteer, Math.atan((CAR.turn * CAR.wheelbase) / Math.max(speed, 0.1)));
      a.steer += (steerIn * lock - a.steer) * (1 - Math.exp(-7 * dt));
      s.yaw += (s.v / CAR.wheelbase) * Math.tan(a.steer) * dt * (s.airborne ? 0.3 : 1);
      move.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)).multiplyScalar(s.v * dt);
      if (boost && s.v > 10 && Math.random() < dt * 40) {
        const back = { x: pos.x - Math.sin(s.yaw) * 1.5, y: 0.5, z: pos.z - Math.cos(s.yaw) * 1.5 };
        spawnBurst(back, 1, 1.5, { color: PAINT.spark, size: 0.14, life: 0.35, weight: 0 });
      }
    } else {
      s.v *= Math.max(0, 1 - dt * (s.leaping ? 0.9 : 6));
      a.steer *= Math.max(0, 1 - dt * 8);
      move.set(playing ? input.move.x : 0, 0, playing ? input.move.z : 0);
      if (move.lengthSq() > 1) move.normalize();
      const slowed = morphing ? 0.3 : player.charge > 0.2 ? 0.75 : 1;
      move.multiplyScalar((input.sprint ? PLAYER.sprint : PLAYER.speed) * dt * slowed);
      // while the parts fold, the car coasts out of its speed
      move.x += Math.sin(s.yaw) * s.v * dt;
      move.z += Math.cos(s.yaw) * s.v * dt;
    }
    move.x += s.knockX * dt;
    move.z += s.knockZ * dt;
    s.knockX *= Math.exp(-6 * dt);
    s.knockZ *= Math.exp(-6 * dt);
    touchFoes(pos, dt, isCar);
    if (mode.cargo && isCar) touchRival(pos);

    if (mode.stage) {
      const { minX, maxX, minZ, maxZ } = mode.stage;
      move.x = MathUtils.clamp(pos.x + move.x, minX, maxX) - pos.x;
      move.z = MathUtils.clamp(pos.z + move.z, minZ, maxZ) - pos.z;
    }

    s.vy -= GRAVITY * dt;
    // on the floor it only moves along it
    move.y = pos.y <= FLOOR + 1e-4 && s.vy < 0 ? 0 : s.vy * dt;

    ctrl.computeColliderMovement(col, move, rapier.QueryFilterFlags.EXCLUDE_SENSORS, NOT_THE_FLOOR);
    const done = ctrl.computedMovement();
    const onFloor = pos.y + done.y <= FLOOR;
    if (onFloor) done.y = FLOOR - pos.y;
    if (onFloor || ctrl.computedGrounded()) {
      if (s.airborne) land(pos, s.vy);
      s.airborne = false;
      s.vy = 0;
      s.climb = isCar ? Math.max(0, done.y / dt) : 0;
    } else if (!s.airborne) {
      s.airborne = true;
      // off the end of a ramp
      if (s.climb > 1.2) s.vy = Math.min(9, s.climb * 1.7);
      s.climb = 0;
    }
    const next = { x: pos.x + done.x, y: pos.y + done.y, z: pos.z + done.z };
    if (next.y < -20) Object.assign(next, { x: PLAYER.spawn[0], y: PLAYER.spawn[1], z: PLAYER.spawn[2] });
    rb.setNextKinematicTranslation(next);
    pose.x = next.x;
    pose.z = next.z;
    pose.yaw = s.yaw;
    const ground = Math.hypot(done.x, done.z) / dt;
    a.speed = ground;
    // a wall stops the car instead of letting the wheels spin on
    if (isCar && Math.abs(s.v) > ground + 1) {
      if (s.v > 9 && ground < s.v * 0.45) {
        kick(0.3);
        sound.crash();
        const nose = { x: next.x + Math.sin(s.yaw) * 1.4, y: 0.7, z: next.z + Math.cos(s.yaw) * 1.4 };
        spawnBurst(nose, 12, 6, { color: PAINT.hot, size: 0.08, life: 0.4 });
      }
      s.v = Math.sign(s.v) * ground;
    }
    a.forward = isCar ? s.v : ground;
    tracks(next, ground * dt, isCar && !s.airborne && throttle < 0 && s.v > 4);

    // ---- aim: the pointer on the muzzle-height plane, else the walking direction.
    // The car's heading comes from its steering above. ----
    if (input.pointer.fade > 0) {
      input.pointer.fade -= dt;
      if (input.pointer.fade <= 0) input.pointer.active = false;
    }
    let hasAim = false;
    if (input.pointer.active && a.morph < 0.02 && !mode.overhead) {
      ndc.set(input.pointer.x, input.pointer.y);
      raycaster.setFromCamera(ndc, camera);
      aimPlane.constant = -(mode.stage?.aim ?? PLAYER.muzzleHeight);
      hasAim = raycaster.ray.intersectPlane(aimPlane, aimPoint) !== null;
    }
    if (hasAim) {
      aimDir.set(aimPoint.x - next.x, 0, aimPoint.z - next.z);
    } else if (Math.abs(done.x) + Math.abs(done.z) > 1e-4 && !s.leaping) {
      aimDir.set(done.x, 0, done.z);
    } else {
      aimDir.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    }
    if (!isCar && aimDir.lengthSq() > 0.0004) {
      s.yaw += wrapAngle(Math.atan2(aimDir.x, aimDir.z) - s.yaw) * Math.min(1, dt * TURN_RATE);
    }
    const pitch = isCar && Math.abs(s.v) > 1 ? -Math.atan2(done.y / dt, Math.abs(s.v)) : 0;
    s.pitch = damp(s.pitch, s.airborne ? pitch * 0.6 : pitch, 9, dt);
    if (model.current) {
      // moved here and not by the physics, which would draw it one frame behind the camera
      model.current.position.set(next.x, next.y - CENTRE, next.z);
      model.current.rotation.set(s.pitch, s.yaw, 0, 'YXZ');
      // blinks after a hit
      model.current.visible = player.hurt < 0.05 || calm || Math.sin(time.now * 28) > -0.5;
    }

    // ---- blaster: the press fires at once, holding on charges, letting go fires that ----
    s.cooldown -= dt;
    a.sinceFire += dt;
    const { powered } = useCombat.getState();
    const canFire = playing && a.morph < 0.02 && !mode.overhead;
    if (!canFire) {
      input.fireQueued = false;
      s.held = 0;
    } else {
      if (input.fireQueued && s.cooldown <= 0) {
        input.fireQueued = false;
        s.cooldown = PLAYER.fireCooldown;
        a.sinceFire = 0;
        fire(next, s.yaw, hasAim, powered);
      }
      const need = powered ? PLAYER.chargeTime * 0.45 : PLAYER.chargeTime;
      if (input.firing) {
        s.held += dt;
        // the arm stays up while it charges
        if (s.held > 0.18) a.sinceFire = Math.max(0.3, Math.min(a.sinceFire, 0.4));
      } else {
        if (s.held >= need) {
          a.sinceFire = 0;
          s.cooldown = 0.2;
          fireStrong(next, s.yaw, hasAim, powered);
        }
        s.held = 0;
      }
      player.charge = s.held > 0.18 ? Math.min(1, (s.held - 0.18) / (need - 0.18)) : 0;
    }
    if (!canFire) player.charge = 0;
    sound.charge(player.charge);
    if (glow.current) {
      glow.current.visible = player.charge > 0;
      const full = player.charge >= 1 ? 1 + Math.sin(time.now * 40) * 0.12 : 1;
      glow.current.scale.setScalar((0.1 + player.charge * 0.32) * full);
    }

    // ---- what everyone else sees ----
    player.x = next.x;
    player.y = next.y - CENTRE;
    player.z = next.z;
    player.yaw = s.yaw;
    player.vx = done.x / dt;
    player.vz = done.z / dt;
    player.car = isCar;
    player.morph = a.morph;
    player.safe = Math.max(0, player.safe - dt);
    player.hurt = Math.max(0, player.hurt - dt);
    if (cargo.current) cargo.current.visible = mode.cargo;
    sound.engine(Math.abs(s.v), a.morph > 0.5 && useGame.getState().phase === 'playing');

    // ---- nearest project pedestal in reach ----
    let near: string | null = null;
    let best = REACH;
    for (const item of interactables) {
      if (!item.enabled() || mode.overhead || mode.cargo || mode.stage) continue;
      const d = Math.hypot(item.position.x - next.x, item.position.z - next.z);
      if (d < best) [best, near] = [d, item.id];
    }
    useGame.getState().setNearProject(near);

    // ---- camera: top down over the robot, a chase camera behind the car, or the whole course ----
    s.chase += ((s.car ? 1 : 0) - s.chase) * Math.min(1, dt * 2.5);
    s.above = damp(s.above, mode.overhead ? 1 : 0, 3.2, dt);
    const look = input.pointer.active && !touch ? input.pointer.x * CAR.look : 0;
    s.camYaw += wrapAngle(s.yaw + Math.PI + look * (mode.cargo ? 0 : 1) - s.camYaw) * (1 - Math.exp(-4 * dt));
    const c = ease(s.chase);
    // narrow screens stand further back, so there is something to see left and right
    const wide = size.width < size.height ? 1.6 : 1;
    // leans in while the parts fold
    s.wide = damp(s.wide, mode.wide ? 1 : 0, 1.6, dt);
    s.side = damp(s.side, mode.side, 2.2, dt);
    const closer = wide * (1 + s.wide * 0.75) * (calm ? 1 : 1 - Math.sin(Math.PI * a.morph) * 0.2);
    const back = (CAMERA.chase.distance * closer) / wide;
    camTarget.set(
      next.x + lerp(CAMERA.offset[0], Math.sin(s.camYaw) * back, c),
      next.y + lerp(CAMERA.offset[1] * closer, CAMERA.chase.height, c),
      next.z + lerp(CAMERA.offset[2] * closer, Math.cos(s.camYaw) * back, c),
    );
    const ahead = CAMERA.chase.lookAhead * c;
    // and what lies in the south is not hidden behind the buttons
    const south = s.wide * 2.4 * (1 - c);
    camTarget.z += south;
    const side = s.side * (1 - c);
    camTarget.x += side;
    lookAt.set(
      next.x + Math.sin(s.yaw) * ahead + side,
      next.y + 0.6 - c * 0.7,
      next.z + Math.cos(s.yaw) * ahead + south,
    );
    s.staged = damp(s.staged, mode.stage ? 1 : 0, 3.2, dt);
    if (mode.stage) {
      // the usual angle, but the camera stands still and far enough away to see the whole stage
      const { x, z, width } = mode.stage;
      const [, up, south] = CAMERA.offset;
      const across = 2 * Math.tan(MathUtils.degToRad(22.5)) * (size.width / size.height);
      const far = Math.max(1.3, width / across / Math.hypot(up, south));
      camTarget.set(x + (next.x - x) * 0.12, up * far, z + south * far);
      lookAt.set(x + (next.x - x) * 0.12, 0.6, z);
    }
    if (mode.overhead) {
      const { x, z, width, depth, room } = mode.overhead;
      const aspect = size.width / size.height;
      const portrait = aspect < 1;
      mode.screenYaw = portrait ? -Math.PI / 2 : 0;
      const [w, h] = portrait ? [depth, width] : [width, depth];
      const tan = 2 * Math.tan(MathUtils.degToRad(22.5));
      const tilt = MathUtils.degToRad(68);
      const tall = (h * 1.24) / (1 - room);
      const away = Math.max((tall * Math.sin(tilt)) / tan, (w * 1.08) / (tan * aspect));
      const flat = Math.cos(tilt) * away;
      const towardX = Math.sin(mode.screenYaw);
      const towardZ = Math.cos(mode.screenYaw);
      const down = (away * tan * room) / (2 * Math.sin(tilt));
      camTarget.set(x + towardX * (flat + down), Math.sin(tilt) * away, z + towardZ * (flat + down));
      lookAt.set(x + towardX * down, 0, z + towardZ * down);
    }
    s.camera ??= camera.position.clone();
    // further than anything drives in a frame: it was put somewhere else
    if (s.wanted.distanceToSquared(camTarget) > 9) s.wanted.copy(camTarget);
    const rate = CAMERA.follow * (mode.overhead ? 0.7 : 1 + c);
    for (const axis of ['x', 'y', 'z'] as const) {
      s.camera[axis] = follow(s.camera[axis], s.wanted[axis], camTarget[axis], rate, dt);
    }
    s.wanted.copy(camTarget);
    s.look.lerp(
      lookAt,
      mode.overhead || s.above > 0.05 || mode.stage || s.staged > 0.02 ? 1 - Math.exp(-7 * dt) : 1,
    );
    camera.position.copy(s.camera);
    flyLook.copy(s.look);
    const { k: flown } = mode.fly;
    if (flown > 0) {
      overview(flyAt, lookAt, size.width, size.height);
      const e = ease(ease(flown));
      camera.position.lerp(flyAt, e);
      // turns to the whole sheet a little earlier than it gets there
      flyLook.lerp(lookAt, ease(Math.min(1, flown * 1.25)));
    }
    camera.lookAt(flyLook);
    const shaking = shake.level ** 2;
    if (shaking > 0.0005) {
      const t = time.now * 37;
      camera.position.x += Math.sin(t * 1.3) * shaking * 0.7;
      camera.position.y += Math.sin(t * 1.7 + 1) * shaking * 0.55;
      camera.rotateZ(Math.sin(t) * shaking * 0.05);
    }
    if (scene.fog instanceof Fog) {
      const away = Math.max(s.above, size.width < size.height ? s.staged * 0.6 : 0);
      const clear = ease(Math.min(1, flown * 2));
      scene.fog.near = FOG.near + away * 60 + clear * 500;
      scene.fog.far = FOG.far + away * 90 + clear * 900;
    }
  });

  function transform(pos: { x: number; y: number; z: number }) {
    const s = state.current;
    const leap = s.car && s.v > PLAYER.leapSpeed && !s.airborne;
    s.car = !s.car;
    s.held = 0;
    useGame.getState().setForm(s.car ? 'car' : 'robot');
    sound.transform();
    addCombo(0.12);
    if (leap) {
      s.leaping = true;
      s.vy = LEAP.up;
      s.airborne = true;
      player.safe = Math.max(player.safe, 0.6);
      sound.leap();
      spawnRing(pos.x, pos.z, 2.2, 0.35);
    } else {
      s.leaping = false;
      kick(0.12);
    }
  }

  /** Back on the ground: a thud after a jump, a shockwave after a leap. */
  function land(pos: { x: number; z: number }, vy: number) {
    const s = state.current;
    if (s.leaping) {
      s.leaping = false;
      s.v = 0;
      spawnRing(pos.x, pos.z, LEAP.reach, 0.5);
      spawnRing(pos.x, pos.z, LEAP.reach * 0.6, 0.35);
      spawnBurst({ x: pos.x, y: 0.2, z: pos.z }, 46, 9, { color: PAINT.hot, size: 0.1, lift: 0.35 });
      kick(0.75);
      sound.shockwave();
      for (const foe of foes) {
        const dx = foe.x - pos.x;
        const dz = foe.z - pos.z;
        const d = Math.hypot(dx, dz) || 1;
        if (!foe.alive || d > LEAP.reach + foe.radius) continue;
        const from = { fromX: pos.x, fromZ: pos.z };
        if (foe.hit({ kind: 'shock', damage: 4, dx: dx / d, dz: dz / d, ...from }) === 'hit') addCombo(0.25);
      }
    } else if (vy < -5) {
      kick(0.25);
      sound.place();
      spawnRing(pos.x, pos.z, 2, 0.3);
    }
  }

  /** Bodies do not pass through each other, and a fast car rams. */
  function touchFoes(pos: { x: number; z: number }, dt: number, isCar: boolean) {
    const s = state.current;
    s.ramRest -= dt;
    for (const foe of foes) {
      if (!foe.alive || foe.loose || s.airborne) continue;
      const dx = foe.x - (pos.x + move.x);
      const dz = foe.z - (pos.z + move.z);
      const d = Math.hypot(dx, dz) || 1;
      const reach = foe.radius + (isCar ? 1.05 : 0.7);
      if (d >= reach) continue;
      // light things fall over and hardly slow it down
      if (isCar && foe.through && Math.abs(s.v) > 3) {
        const way = Math.sign(s.v);
        const push = { dx: Math.sin(s.yaw) * way, dz: Math.cos(s.yaw) * way, fromX: pos.x, fromZ: pos.z };
        foe.hit({ kind: 'ram', damage: 1, ...push });
        s.v *= 0.95;
        kick(0.12);
        continue;
      }
      if (isCar && s.v > CAR.ram && s.ramRest <= 0) {
        s.ramRest = 0.6;
        const hit = { kind: 'ram', damage: 5, dx: dx / d, dz: dz / d, fromX: pos.x, fromZ: pos.z } as const;
        if (foe.hit(hit) === 'blocked') hurtPlayer(foe.x, foe.z, 13);
        else {
          addCombo(0.3);
          kick(0.5);
          sound.crash();
          s.v *= 0.55;
        }
      }
      move.x -= (dx / d) * (reach - d);
      move.z -= (dz / d) * (reach - d);
    }
  }

  /** In the race the two cars push each other around. */
  function touchRival(pos: { x: number; z: number }) {
    const s = state.current;
    const sin = Math.sin(s.yaw);
    const cos = Math.cos(s.yaw);
    const bump = bumpCars({
      x: pos.x + move.x,
      z: pos.z + move.z,
      yaw: s.yaw,
      vx: sin * s.v + s.knockX,
      vz: cos * s.v + s.knockZ,
    });
    if (!bump) return;
    move.x += bump.x;
    move.z += bump.z;
    // the part along the car changes its speed, the rest slides it sideways
    const along = bump.dvx * sin + bump.dvz * cos;
    s.v += along;
    s.knockX += (bump.dvx - along * sin) * 0.8;
    s.knockZ += (bump.dvz - along * cos) * 0.8;
  }

  function tracks(at: { x: number; z: number }, travelled: number, sliding: boolean) {
    const s = state.current;
    s.track = sliding ? s.track + travelled : 0;
    if (s.track < 0.34) return;
    const sin = Math.sin(s.yaw);
    const cos = Math.cos(s.yaw);
    for (const side of [-0.6, 0.6]) {
      spawnTrack(at.x - sin * 0.95 + cos * side, at.z - cos * 0.95 - sin * side, s.yaw, s.track + 0.08);
    }
    s.track = 0;
  }

  /** Sets `muzzle` and `aimDir` for a shot. */
  function takeAim(from: { x: number; y: number; z: number }, yaw: number, aimed: boolean) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    // muzzle offset rotated by yaw (feet origin)
    muzzle.set(
      from.x + MUZZLE.x * cos + MUZZLE.z * sin,
      from.y - CENTRE + MUZZLE.y,
      from.z - MUZZLE.x * sin + MUZZLE.z * cos,
    );
    aimDir.set(sin, 0, cos);
    // on the ground itself, not at the height of the barrels
    aimedAt.on = aimed && raycaster.ray.intersectPlane(lowPlane, lowPoint) !== null;
    aimedAt.x = lowPoint.x;
    aimedAt.z = lowPoint.z;
    // the barrels sit beside the body, so shots turn in to meet the pointer
    if (aimed && Math.hypot(aimPoint.x - from.x, aimPoint.z - from.z) > 2.5) {
      aimDir.set(aimPoint.x - muzzle.x, 0, aimPoint.z - muzzle.z).normalize();
    }
    // a little help: a shot that almost points at something turns to it, more so for fingers
    let best = touch ? 0.34 : 0.075;
    const yawNow = Math.atan2(aimDir.x, aimDir.z);
    let turn = 0;
    for (const foe of foes) {
      const dx = foe.x - muzzle.x;
      const dz = foe.z - muzzle.z;
      const away = Math.hypot(dx, dz);
      if (!foe.alive || foe.hidden || foe.through || away > 24) continue;
      const off = wrapAngle(Math.atan2(dx, dz) - yawNow);
      // the ball at the robot's feet, while the pointer is on a corner of the goal
      const seen = wrapAngle(Math.atan2(foe.x - from.x, foe.z - from.z) - yawNow);
      if (away < (foe.magnet ?? 0) && Math.abs(seen) < 1.2) {
        turn = off;
        break;
      }
      if (Math.abs(off) < best) [best, turn] = [Math.abs(off), off];
    }
    aimDir.set(Math.sin(yawNow + turn), 0, Math.cos(yawNow + turn));
  }

  function fire(from: { x: number; y: number; z: number }, yaw: number, aimed: boolean, powered: boolean) {
    takeAim(from, yaw, aimed);
    useGame.getState().shoot();
    sound.shot();

    if (aimed) {
      for (const pick of pickers) {
        const found = pick(raycaster.ray);
        if (!found) continue;
        hitPoint.set(found.x, found.y, found.z);
        spawnTracer(muzzle, hitPoint, 1);
        spawnBurst(hitPoint, 6, 4, { color: PAINT.hot, size: 0.08, life: 0.35 });
        found.hit();
        return;
      }
    }

    const hit = world.castRayAndGetNormal(
      new rapier.Ray(muzzle, aimDir),
      PLAYER.range,
      true,
      rapier.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      collider.current ?? undefined,
    );
    const wall = hit ? hit.timeOfImpact : PLAYER.range;
    const found = firstFoe(muzzle.x, muzzle.z, aimDir.x, aimDir.z, wall);
    let distance = wall;
    let result: 'hit' | 'blocked' | 'dodged' | null = null;
    if (found) {
      const base = { dx: aimDir.x, dz: aimDir.z, fromX: from.x, fromZ: from.z };
      result = found.foe.hit({ kind: 'quick', damage: powered ? 2 : 1, ...base });
      if (result !== 'dodged') distance = found.distance;
    }
    hitPoint.copy(muzzle).addScaledVector(aimDir, distance);
    // small things are hit where they are, not above their heads
    if (found && result !== 'dodged') hitPoint.y = Math.min(muzzle.y, found.foe.y + 0.3);
    shotPassed(muzzle.x, muzzle.z, aimDir.x, aimDir.z, distance);
    spawnTracer(muzzle, hitPoint, powered ? 2.4 : 1);
    if (result === 'hit') {
      spawnBurst(hitPoint, 9, 6, { color: PAINT.hot, size: 0.09, life: 0.45 });
      sound.hit();
      addCombo(0.055);
    } else if (result === 'blocked') {
      spawnBurst(hitPoint, 6, 5, { color: PAINT.steel, size: 0.07, life: 0.35 });
      sound.clank();
    } else if (hit) {
      spawnBurst(hitPoint, 5, 3, { size: 0.08, life: 0.4 });
      spawnScorch(hitPoint, hit.normal, 0.3);
    }
  }

  function fireStrong(
    from: { x: number; y: number; z: number },
    yaw: number,
    aimed: boolean,
    powered: boolean,
  ) {
    takeAim(from, yaw, aimed);
    useGame.getState().shoot();
    throwBolt({
      x: muzzle.x,
      y: muzzle.y,
      z: muzzle.z,
      dx: aimDir.x,
      dz: aimDir.z,
      speed: 36,
      owner: 'player',
      shard: false,
      damage: powered ? 6 : 4,
    });
    spawnFlash(muzzle, 0.9, 0.14);
    sound.bigShot();
    kick(0.3);
    const s = state.current;
    s.knockX -= aimDir.x * 4;
    s.knockZ -= aimDir.z * 4;
  }

  return (
    <>
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={start}
        enabledRotations={[false, false, false]}
        userData={tag}
      >
        <CapsuleCollider ref={collider} args={[PLAYER.halfHeight, PLAYER.radius]} />
      </RigidBody>
      <group ref={model} name="player" position={[start[0], 0, start[2]]}>
        <RobotModel anim={anim} />
        <mesh ref={glow} position={MUZZLE} visible={false}>
          <icosahedronGeometry args={[1, 2]} />
          <meshBasicMaterial
            color="#9fe0ff"
            transparent
            opacity={0.65}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <group ref={cargo} position={[0, 0.98, -0.72]} scale={0.72} visible={false}>
          <Piece name="crate" />
        </group>
      </group>
    </>
  );
}
