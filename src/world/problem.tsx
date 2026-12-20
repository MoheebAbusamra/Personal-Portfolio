/** What the problems of all three zones share: a body, health, the end, and the name above it. */
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { MathUtils, type Group, type Mesh } from 'three';
import { pushOut, type Box } from './bay/course';
import { foes, scramblers, setTip, throwBolt, type Foe } from './combat';
import { COLORS } from './config';
import { FONT_MONO } from './fonts';
import { explode, spawnRing } from './fx';
import { usePaint } from './models';
import { kick, player } from './play';
import { sound } from './sound';
import { targetId, useGame } from './store';
import type { PairId } from '@/data/pairs';
import { Upright } from './Upright';

const { clamp } = MathUtils;

/** They start to fight when the visitor comes this close, and give up further away. */
export const WAKE = 8.5;
export const LOSE = 20;

export type ProblemProps = { id: string; home: [number, number] };

/** The problems of a zone that still stand, in the order of its targets. */
export function Problems({
  zone,
  list,
  homes,
}: {
  zone: PairId;
  list: readonly ((props: ProblemProps) => ReactNode)[];
  homes: readonly (readonly [x: number, z: number])[];
}) {
  const destroyed = useGame((s) => s.destroyed);
  const respawns = useGame((s) => s.respawns);
  return list.map((Problem, i) => {
    const id = targetId(zone, i);
    const [x, z] = homes[i]!;
    return destroyed.has(id) ? null : <Problem key={`${id} ${respawns}`} id={id} home={[x, z]} />;
  });
}

/** The floor in front of a gate, which its problems do not leave, and what stands on it. */
export interface Yard {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  boxes: readonly Box[];
}

export function keepIn(yard: Yard, b: { x: number; z: number; radius: number }) {
  const [x, z] = pushOut(yard.boxes, b.x, b.z, b.radius);
  b.x = clamp(x, yard.minX, yard.maxX);
  b.z = clamp(z, yard.minZ, yard.maxZ);
}

/** Throws small shots, one for each angle. */
export function volley(
  from: { x: number; z: number },
  dir: number,
  spread: readonly number[],
  speed: number,
) {
  for (const s of spread) {
    const at = { x: from.x, y: 1.4, z: from.z, dx: Math.sin(dir + s), dz: Math.cos(dir + s) };
    throwBolt({ ...at, speed, owner: 'foe', shard: false, damage: 1 });
  }
  sound.zap();
}

export interface Body extends Foe {
  yaw: number;
  hp: number;
  full: number;
  /** Seconds since the last hit, for the white flash. */
  sinceHit: number;
  wait: number;
}

export const distanceTo = (b: { x: number; z: number }) => Math.hypot(player.x - b.x, player.z - b.z);
export const angleTo = (b: { x: number; z: number }) => Math.atan2(player.x - b.x, player.z - b.z);

/** What all three share: a place in the fight, health, the flash and the end. */
export function useBody(
  id: string,
  home: [number, number],
  setup: { radius: number; hp: number; y: number },
) {
  const shared = usePaint();
  const paint = useMemo(() => shared.clone(), [shared]);
  const body = useMemo<Body>(
    () => ({
      x: home[0],
      z: home[1],
      y: setup.y,
      radius: setup.radius,
      yaw: 0,
      hp: setup.hp,
      full: setup.hp,
      sinceHit: 9,
      wait: 0,
      alive: true,
      awake: false,
      group: id,
      hit: () => 'hit',
    }),
    // a new life starts with a new component
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    foes.add(body);
    return () => {
      foes.delete(body);
      scramblers.delete(body);
      paint.dispose();
    };
  }, [body, paint]);

  /** Takes damage. Breaks apart at zero. */
  const damage = (amount: number) => {
    if (!body.alive) return;
    body.awake = true;
    body.hp -= amount;
    body.sinceHit = 0;
    if (body.hp > 0) return;
    body.alive = false;
    explode(body, 1.15);
    sound.explode();
    kick(0.6);
    setTip('');
    useGame.getState().hitTarget(id);
  };

  /** Once a frame. Returns false while it waits for someone to come close. */
  const live = (dt: number, tip: string) => {
    body.sinceHit += dt;
    paint.color.setScalar(1 + Math.max(0, 1 - body.sinceHit / 0.1) * 5);
    const playing = useGame.getState().phase === 'playing';
    const d = distanceTo(body);
    // one fight at a time, unless the visitor starts another
    const busy = [...foes].some((f) => f.awake && f.group !== id);
    if (!body.awake && playing && !busy && d < WAKE) {
      body.awake = true;
      sound.warn();
      spawnRing(body.x, body.z, 3, 0.5);
      setTip(tip);
    }
    if (body.awake && d > LOSE) {
      body.awake = false;
      setTip('');
    }
    return body.awake && playing;
  };

  return { body, paint, damage, live };
}

// ---------- name, health and what it knows, above each problem ----------

const BAR = 1.7;

export function Label({
  body,
  height,
  name,
  note,
}: {
  body: Pick<Body, 'x' | 'z' | 'hp' | 'full' | 'hidden'>;
  height: number;
  name: string;
  /** A line below the name that changes during the fight. */
  note?: RefObject<{ text: string }>;
}): ReactNode {
  const group = useRef<Group>(null);
  const bar = useRef<Mesh>(null);
  const line = useRef<{ text: string } | null>(null);
  useFrame(() => {
    if (!group.current || !bar.current) return;
    group.current.visible = !body.hidden;
    group.current.position.set(body.x, height, body.z);
    const k = Math.max(0.001, body.hp / body.full);
    bar.current.scale.x = k;
    bar.current.position.x = (-(1 - k) * BAR) / 2;
    if (note && line.current && line.current.text !== note.current.text)
      line.current.text = note.current.text;
  });
  return (
    <group ref={group} position={[body.x, height, body.z]}>
      <Upright>
        <Text
          font={FONT_MONO}
          fontSize={0.4}
          color={COLORS.ink}
          anchorX="center"
          anchorY="bottom"
          position={[0, 0.16, 0]}
          outlineWidth={0.035}
          outlineColor={COLORS.ground}
        >
          {name}
        </Text>
        <mesh>
          <planeGeometry args={[BAR + 0.08, 0.17]} />
          <meshBasicMaterial color={COLORS.ground} />
        </mesh>
        <mesh ref={bar} position={[0, 0, 0.01]}>
          <planeGeometry args={[BAR, 0.1]} />
          <meshBasicMaterial color={COLORS.sand} toneMapped={false} />
        </mesh>
        {note && (
          <Text
            ref={line}
            font={FONT_MONO}
            fontSize={0.27}
            maxWidth={6}
            textAlign="center"
            color={COLORS.cyan}
            anchorX="center"
            anchorY="top"
            position={[0, -0.16, 0]}
            outlineWidth={0.025}
            outlineColor={COLORS.ground}
          >
            {' '}
          </Text>
        )}
      </Upright>
    </group>
  );
}
