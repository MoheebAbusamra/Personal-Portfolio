/** The ball in the hub, and the pitch that appears with the finished world. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { BallCollider, CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { CanvasTexture, MathUtils, SRGBColorSpace, type Group } from 'three';
import { foes } from '../combat';
import { COLORS } from '../config';
import { Flat, LAYER, ON_FLOOR } from '../Floor';
import { FONT_DISPLAY, FONT_MONO } from '../fonts';
import { Piece } from '../models';
import { mode, player, time } from '../play';
import { useGame } from '../store';
import type { BodyTag } from '../types';
import {
  ball,
  goalAt,
  HOME,
  keeper,
  KEEPER,
  kicked,
  onPitch,
  RADIUS,
  saved,
  scored,
  target,
  tickKeeper,
  welcome,
} from './football';
import { PITCH } from './layout';

const WEST = PITCH.x - PITCH.halfX;
const EAST = PITCH.x + PITCH.halfX;
const STATIC: BodyTag = { kind: 'static' };

export function Pitch() {
  const finished = useGame((s) => s.finished);
  const pitch = useRef<Group>(null);
  useFrame(() => {
    if (pitch.current) pitch.current.visible = finished;
  });
  return (
    <>
      <Ball />
      {/* always in the scene, so nothing has to be prepared when it appears */}
      <group ref={pitch}>
        <Lines />
        {[WEST, EAST].map((x) => (
          <group key={x} position={[x, 0, PITCH.z]} rotation-y={x === WEST ? Math.PI / 2 : -Math.PI / 2}>
            <Piece name="goal" />
          </group>
        ))}
        <Keeper />
        <Words />
      </group>
      {finished && <Posts />}
    </>
  );
}

function Ball() {
  const body = useRef<RapierRigidBody>(null);
  const tag = useMemo<BodyTag>(() => ({ kind: 'ball' }), []);
  /** Seconds since a shot was on its way to the keeper, counted down. */
  const coming = useRef(0);
  const finished = useGame((s) => s.finished);
  const respawns = useGame((s) => s.respawns);

  useEffect(() => {
    foes.add(target);
    return () => void foes.delete(target);
  }, []);

  useEffect(() => {
    ball.spot = finished ? PITCH : HOME;
    put(body.current, ball.spot.x, ball.spot.z);
    ball.goals = 0;
    ball.saves = 0;
    target.magnet = finished ? 5.5 : 0;
  }, [finished, respawns]);

  useFrame(() => {
    const rb = body.current;
    if (!rb) return;
    const dt = time.dt;
    const at = rb.translation();
    Object.assign(ball, { x: at.x, y: at.y, z: at.z });
    Object.assign(target, { x: at.x, y: at.y, z: at.z });
    if (ball.reset > 0) {
      ball.reset -= dt;
      if (ball.reset <= 0) put(rb, ball.spot.x, ball.spot.z);
      return;
    }
    const v = rb.linvel();
    if (v.x < -5) coming.current = 0.25;
    else if (coming.current > 0) {
      coming.current -= dt;
      if (v.x > -1 && Math.abs(at.x - KEEPER.x) < 2.4) {
        coming.current = 0;
        saved();
      }
    }
    const next = kicked(v, dt);
    if (next) rb.setLinvel(next, true);
    if (ball.push) {
      rb.setLinvel({ x: v.x * 0.3 + ball.push.x, y: ball.push.y, z: v.z * 0.3 + ball.push.z }, true);
      ball.push = null;
    }
    if (at.y < -5) put(rb, ball.spot.x, ball.spot.z);
    if (!onPitch()) return;
    const side = goalAt(at);
    if (side) {
      scored(side);
      rb.setLinvel({ x: v.x * 0.25, y: 0, z: v.z * 0.25 }, true);
      return;
    }
    // the lines give it back
    const now = rb.linvel();
    const mouth = Math.abs(at.z - PITCH.z) < PITCH.goal - RADIUS * 0.5 && at.y < PITCH.height;
    const out = { x: PITCH.halfX + 0.4, z: PITCH.halfZ + 0.4 };
    const dx = at.x - PITCH.x;
    const dz = at.z - PITCH.z;
    if (Math.abs(dx) > out.x && !mouth && now.x * dx > 0)
      rb.setLinvel({ x: -now.x * 0.6, y: now.y, z: now.z }, true);
    if (Math.abs(dz) > out.z && now.z * dz > 0) rb.setLinvel({ x: now.x, y: now.y, z: -now.z * 0.6 }, true);
  });

  return (
    <RigidBody
      ref={body}
      colliders={false}
      position={[HOME.x, RADIUS + 0.4, HOME.z]}
      restitution={0.6}
      friction={0.7}
      linearDamping={0.45}
      angularDamping={0.5}
      ccd
      userData={tag}
    >
      <BallCollider args={[RADIUS]} mass={0.45} />
      <Piece name="football" />
    </RigidBody>
  );
}

function put(rb: RapierRigidBody | null, x: number, z: number) {
  if (!rb) return;
  rb.setTranslation({ x, y: RADIUS + 0.3, z }, true);
  rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
  rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
}

function Keeper() {
  const ref = useRef<Group>(null);
  const greeted = useRef(false);
  useFrame(() => {
    if (onPitch()) {
      tickKeeper(time.dt);
      const { x, z, halfX, halfZ } = PITCH;
      // both goals matter, so the camera stands back
      if (Math.abs(player.x - x) < halfX + 2 && Math.abs(player.z - z) < halfZ + 2) {
        mode.wide = true;
        // the goal to shoot at should be on the screen
        mode.side = MathUtils.clamp((KEEPER.x - player.x) * 0.45, -6.5, 0);
        if (!greeted.current) welcome();
        greeted.current = true;
      }
    }
    ref.current?.position.set(KEEPER.x, 0, keeper.z);
    ref.current?.rotation.set(keeper.lean, Math.PI / 2, 0, 'YXZ');
  });
  return (
    <group ref={ref}>
      <Piece name="keeper" />
    </group>
  );
}

/** What the ball and the robot bump into: the frames of both goals, their nets, and the keeper. */
function Posts() {
  const body = useRef<RapierRigidBody>(null);
  useFrame(() => body.current?.setNextKinematicTranslation({ x: KEEPER.x, y: 0.9, z: keeper.z }));
  return (
    <>
      <RigidBody type="fixed" colliders={false} userData={STATIC}>
        {[WEST, EAST].flatMap((x) => {
          const out = Math.sign(x - PITCH.x);
          return [
            ...[-1, 1].map((s) => (
              <CuboidCollider
                key={`${x} post ${s}`}
                args={[0.1, 1.4, 0.1]}
                position={[x, 1.4, PITCH.z + s * 3.7]}
              />
            )),
            <CuboidCollider key={`${x} bar`} args={[0.1, 0.1, 3.7]} position={[x, 2.7, PITCH.z]} />,
            <CuboidCollider
              key={`${x} net`}
              args={[0.1, 1.2, 3.7]}
              position={[x + out * 1.7, 1.2, PITCH.z]}
            />,
            ...[-1, 1].map((s) => (
              <CuboidCollider
                key={`${x} side ${s}`}
                args={[0.85, 1.2, 0.08]}
                position={[x + out * 0.85, 1.2, PITCH.z + s * 3.7]}
              />
            )),
          ];
        })}
      </RigidBody>
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={[KEEPER.x, 0.9, PITCH.z]}
        userData={STATIC}
      >
        <CuboidCollider args={[0.36, 0.9, 1.2]} restitution={0.9} />
      </RigidBody>
    </>
  );
}

const EDGE = 1;
const SCALE = 32;

/** Stripes of grass in navy, and the lines. */
function drawPitch() {
  const w = (PITCH.halfX + EDGE) * 2;
  const h = (PITCH.halfZ + EDGE) * 2;
  const canvas = document.createElement('canvas');
  canvas.width = w * SCALE;
  canvas.height = h * SCALE;
  const c = canvas.getContext('2d')!;
  c.scale(SCALE, SCALE);
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#14376b' : '#1a4381';
    c.fillRect((i * w) / 10, 0, w / 10 + 0.05, h);
  }
  c.translate(w / 2, h / 2);
  c.strokeStyle = '#dcebff';
  c.fillStyle = '#dcebff';
  c.lineWidth = 0.12;
  const { halfX, halfZ } = PITCH;
  c.strokeRect(-halfX, -halfZ, halfX * 2, halfZ * 2);
  const arc = (x: number, r: number, from = 0, to = Math.PI * 2) => {
    c.beginPath();
    c.arc(x, 0, r, from, to);
    c.stroke();
  };
  const dot = (x: number) => {
    c.beginPath();
    c.arc(x, 0, 0.16, 0, 7);
    c.fill();
  };
  c.beginPath();
  c.moveTo(0, -halfZ);
  c.lineTo(0, halfZ);
  c.stroke();
  arc(0, 2.7);
  dot(0);
  for (const s of [-1, 1]) {
    c.strokeRect(s > 0 ? halfX - 4.4 : -halfX, -5.6, 4.4, 11.2);
    c.strokeRect(s > 0 ? halfX - 1.7 : -halfX, -4.4, 1.7, 8.8);
    dot(s * (halfX - 3.2));
  }
  return canvas;
}

function Lines() {
  const map = useMemo(() => {
    const texture = new CanvasTexture(drawPitch());
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <Flat layer="area" at={[PITCH.x, PITCH.z]}>
      <planeGeometry args={[(PITCH.halfX + EDGE) * 2, (PITCH.halfZ + EDGE) * 2]} />
      <meshStandardMaterial map={map} roughness={0.8} {...ON_FLOOR} />
    </Flat>
  );
}

/** The score, and the place Moheeb plays on the field: the 6, in front of the defence. */
function Words() {
  const [score, setScore] = useState('0  :  0');
  useFrame(() => {
    const now = `${ball.goals}  :  ${ball.saves}`;
    if (score !== now && Math.abs(player.x - PITCH.x) < 40) setScore(now);
  });
  const six = PITCH.x + 6.4;
  return (
    <>
      <Flat layer="paintTop" at={[six, PITCH.z + 0]}>
        <ringGeometry args={[0.95, 1.1, 40]} />
        <meshBasicMaterial color={COLORS.sand} {...ON_FLOOR} />
      </Flat>
      <group position={[0, 0.05, 0]}>
        <Text
          renderOrder={LAYER.text}
          font={FONT_DISPLAY}
          position={[six, 0, PITCH.z]}
          rotation-x={-Math.PI / 2}
          fontSize={1.5}
          color={COLORS.sand}
          anchorX="center"
          anchorY="middle"
        >
          6
        </Text>
        <Text
          renderOrder={LAYER.text}
          font={FONT_MONO}
          position={[six, 0, PITCH.z + 1.75]}
          rotation-x={-Math.PI / 2}
          fontSize={0.4}
          color={COLORS.ink}
          anchorX="center"
          anchorY="middle"
        >
          {'Moheeb plays here'}
        </Text>
        <Text
          renderOrder={LAYER.text}
          font={FONT_DISPLAY}
          position={[PITCH.x, 0, PITCH.z + PITCH.halfZ + 1.5]}
          rotation-x={-Math.PI / 2}
          fontSize={1.3}
          color={COLORS.ink}
          anchorX="center"
          anchorY="top"
        >
          {`YOU  ${score}  KEEPER`}
        </Text>
      </group>
    </>
  );
}
