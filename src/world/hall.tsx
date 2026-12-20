/**
 * What the three halls have in common: walls, a gate that opens once the
 * problems are gone, light on the floor, the sign in front and the ring that
 * starts the challenge.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  MathUtils,
  type Group,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three';
import { built } from './build';
import { challengeOf, PAD_RADIUS, setNear, useChallenge } from './challenge';
import { COLORS, type ZoneConfig } from './config';
import { isTouch } from './device';
import { Flat, LAYER, ON_FLOOR } from './Floor';
import { FONT_DISPLAY, FONT_MONO } from './fonts';
import { Piece, type Place } from './models';
import { player, time } from './play';
import { sound } from './sound';
import { useGame } from './store';
import type { BodyTag, WorldProject } from './types';
import type { PairId } from '@/data/pairs';
import { Upright } from './Upright';

const { damp } = MathUtils;
const STATIC: BodyTag = { kind: 'static' };
const Q = Math.PI / 2;

/** Half the width of a gate. */
export const GATE = 4;

export interface Hall {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** The wall with the gate in its middle. */
  gate: 'south' | 'east' | 'west';
}

/** The middle of the gate and the way it looks, out of the hall. */
export function gateOf(hall: Hall) {
  const x = (hall.minX + hall.maxX) / 2;
  const z = (hall.minZ + hall.maxZ) / 2;
  if (hall.gate === 'south') return { x, z: hall.maxZ, yaw: 0 };
  if (hall.gate === 'east') return { x: hall.maxX, z, yaw: Q };
  return { x: hall.minX, z, yaw: -Q };
}

/** Places for the 4 m wall pieces, their inside toward the hall, with the opening for the gate. */
export function wallsOf(hall: Hall): Place[] {
  const { minX, maxX, minZ, maxZ, gate } = hall;
  const row = (from: number, to: number, open: boolean) => {
    const count = Math.round((to - from) / 4);
    const step = (to - from) / count;
    return Array.from({ length: count }, (_, i) => from + (i + 0.5) * step).filter(
      (at) => !open || Math.abs(at - (from + to) / 2) > GATE,
    );
  };
  return [
    ...row(minX, maxX, false).map((x): Place => [x, minZ]),
    ...row(minX, maxX, gate === 'south').map((x): Place => [x, maxZ, Math.PI]),
    ...row(minZ, maxZ, gate === 'west').map((z): Place => [minX, z, Q]),
    ...row(minZ, maxZ, gate === 'east').map((z): Place => [maxX, z, -Q]),
  ];
}

/** Something solid: where, half sizes, height and turn. */
export type Solid = readonly [x: number, z: number, hx: number, hz: number, height: number, yaw?: number];

export function Solids({ hall, more }: { hall: Hall; more: readonly Solid[] }) {
  const all = useMemo<Solid[]>(() => {
    const { minX, maxX, minZ, maxZ, gate } = hall;
    const midX = (minX + maxX) / 2;
    const midZ = (minZ + maxZ) / 2;
    const halfX = (maxX - minX) / 2;
    const halfZ = (maxZ - minZ) / 2;
    /** A wall along x or z, in two parts beside the gate if it has one. */
    const wall = (x: number, z: number, half: number, alongX: boolean, open: boolean): Solid[] => {
      const part = (at: number, h: number, thick: number, height: number): Solid =>
        alongX ? [x + at, z, h, thick, height] : [x, z + at, thick, h, height];
      if (!open) return [part(0, half, 0.25, 3)];
      const side = (half - GATE) / 2;
      return [-1, 1].flatMap((s) => [
        part(s * (GATE + side), side, 0.25, 3),
        part(s * (GATE + 0.6), 0.6, 0.65, 4),
      ]);
    };
    return [
      ...wall(midX, minZ, halfX, true, false),
      ...wall(midX, maxZ, halfX, true, gate === 'south'),
      ...wall(minX, midZ, halfZ, false, gate === 'west'),
      ...wall(maxX, midZ, halfZ, false, gate === 'east'),
      ...more,
    ];
  }, [hall, more]);
  return (
    <RigidBody type="fixed" colliders={false} userData={STATIC}>
      {all.map(([x, z, hx, hz, height, yaw = 0], i) => (
        <CuboidCollider
          key={`${i} ${x} ${z}`}
          args={[hx, height / 2, hz]}
          position={[x, height / 2, z]}
          rotation={[0, yaw, 0]}
        />
      ))}
    </RigidBody>
  );
}

const SLOPE = Math.atan2(1.1, 4);

/** The slopes of the ramp pieces, a little sunk so that the near edge meets the floor. */
export function RampSolids({ at }: { at: readonly Place[] }) {
  return (
    <RigidBody type="fixed" colliders={false} userData={STATIC}>
      {at.map(([x, z, yaw = 0]) => (
        <group key={`${x} ${z}`} position={[x, 0, z]} rotation-y={yaw}>
          <CuboidCollider args={[1.5, 0.3, 2.075]} position={[0, 0.27, 0.07]} rotation={[-SLOPE, 0, 0]} />
        </group>
      ))}
    </RigidBody>
  );
}

/** Soft light on the floor, from the moment the zone is built. Painted, so it costs nothing. */
export function LightPools({
  zone,
  at,
}: {
  zone: PairId;
  at: readonly (readonly [x: number, z: number, size: number])[];
}) {
  const pools = useRef<(MeshBasicMaterial | null)[]>([]);
  useFrame(() => {
    const k = MathUtils.smoothstep(built[zone], 0.55, 1);
    // a faint glow is there before, so the way is never dark
    for (const m of pools.current) if (m) m.opacity = 0.2 + k * 0.5;
  });
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    const size = 128;
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d')!;
    const image = c.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const r = Math.hypot((i % size) - 63.5, Math.floor(i / size) - 63.5) / 63.5;
      const light = Math.max(0, 1 - r) ** 2 * 125;
      // a little noise, or such a dark gradient shows rings
      const grain = light > 0 ? Math.random() * 3 - 1.5 : 0;
      image.data.set([165, 215, 255, Math.max(0, light + grain)], i * 4);
    }
    c.putImageData(image, 0, 0);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return at.map(([x, z, size], i) => (
    <Flat key={i} layer="light" at={[x, z]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        ref={(m) => {
          pools.current[i] = m;
        }}
        map={texture}
        {...ON_FLOOR}
        blending={AdditiveBlending}
        toneMapped={false}
        dithering
        opacity={0.2}
      />
    </Flat>
  ));
}

/** The light each lamp throws on the floor in front of it. */
export const underLamps = (lamps: readonly Place[]) =>
  lamps.map(([x, z, yaw = 0]) => [x + Math.sin(yaw) * 2, z + Math.cos(yaw) * 2, 9] as const);

export function Gate({ hall, open, name }: { hall: Hall; open: boolean; name: string }) {
  const { x, z, yaw } = gateOf(hall);
  const doors = useRef<(Group | null)[]>([]);
  const beam = useRef<Group>(null);
  const slide = useRef(open ? 1 : 0);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) sound.gate();
    wasOpen.current = open;
  }, [open]);
  useFrame(() => {
    slide.current = damp(slide.current, open ? 1 : 0, 2.4, time.dt);
    if (beam.current) {
      // folds away while it would hide the visitor from the camera above
      const behind = hall.gate === 'south' ? 9 : 1.6;
      const dx = player.x - x;
      const dz = player.z - z;
      const out = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const under = out < 1 && out > -behind && Math.abs(side) < 9 && !player.car;
      const size = damp(beam.current.scale.y, under ? 0.001 : 1, 9, time.dt);
      beam.current.scale.y = size;
      beam.current.position.y = (1 - size) * 4.35;
      beam.current.visible = size > 0.02;
    }
    doors.current.forEach((d, i) => {
      if (d) d.position.x = (i ? 1 : -1) * (1.95 + slide.current * 3.75);
    });
  });
  return (
    <group position={[x, 0, z]} rotation-y={yaw}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (GATE + 0.55), 0, 0]}>
          <Piece name="gatePost" drawn />
        </group>
      ))}
      <group ref={beam}>
        <Piece name="gateBeam" drawn />
        <Text
          font={FONT_DISPLAY}
          position={[0, 4.34, 0.45]}
          fontSize={0.52}
          letterSpacing={0.12}
          color={COLORS.sand}
          anchorX="center"
          anchorY="middle"
        >
          {name.toUpperCase()}
        </Text>
      </group>
      <group position={[0, 0, -0.42]}>
        {[0, 1].map((i) => (
          <group
            key={i}
            ref={(g) => {
              doors.current[i] = g;
            }}
          >
            <Piece name="gateDoor" drawn />
          </group>
        ))}
      </group>
      {!open && (
        <RigidBody type="fixed" colliders={false} userData={STATIC}>
          <CuboidCollider args={[GATE, 1.6, 0.3]} position={[0, 1.6, -0.3]} />
        </RigidBody>
      )}
    </group>
  );
}

const FLOOR = { drawn: new Color('#0d2040'), hall: new Color('#14305c'), yard: new Color('#112a52') };

/** Hall floor, the yard in front with its lane, and hatching before the gate. */
export function HallFloor({
  zone,
  hall,
  yard,
  pad,
}: {
  zone: PairId;
  hall: Hall;
  yard: { deep: number; wide: number };
  /** A dashed line leads from the gate to here. */
  pad: { x: number; z: number };
}) {
  const { x, z, yaw } = gateOf(hall);
  const guide = useMemo(() => {
    const long = Math.hypot(pad.x - x, pad.z - z);
    const turn = Math.atan2(-(pad.z - z), pad.x - x);
    const count = Math.floor((long - PAD_RADIUS - 2) / 1.7);
    return Array.from({ length: Math.max(0, count) }, (_, i) => {
      const k = (1.7 * (i + 1)) / long;
      return [x + (pad.x - x) * k, z + (pad.z - z) * k, turn] as const;
    });
  }, [pad, x, z]);
  const floors = useRef<(MeshStandardMaterial | null)[]>([]);
  useFrame(() => {
    floors.current.forEach((m, i) =>
      m?.color.lerpColors(FLOOR.drawn, i ? FLOOR.yard : FLOOR.hall, built[zone]),
    );
  });
  const width = hall.maxX - hall.minX;
  const depth = hall.maxZ - hall.minZ;
  /** From the gate's own axes to the floor. */
  const at = (side: number, out: number) =>
    [x + side * Math.cos(yaw) + out * Math.sin(yaw), z - side * Math.sin(yaw) + out * Math.cos(yaw)] as const;
  const middle = yard.deep / 2;
  return (
    <>
      <Flat layer="area" at={[(hall.minX + hall.maxX) / 2, (hall.minZ + hall.maxZ) / 2]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial ref={(m) => void (floors.current[0] = m)} roughness={0.85} {...ON_FLOOR} />
      </Flat>
      <Flat layer="area" at={at(0, middle)} turn={yaw}>
        <planeGeometry args={[yard.wide, yard.deep]} />
        <meshStandardMaterial ref={(m) => void (floors.current[1] = m)} roughness={0.9} {...ON_FLOOR} />
      </Flat>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Flat layer="paint" at={at(s * GATE, middle - 1.6)} turn={yaw}>
            <planeGeometry args={[0.16, yard.deep - 5.6]} />
            <meshBasicMaterial color="#8d8258" {...ON_FLOOR} />
          </Flat>
          <Flat layer="paint" at={at((s * yard.wide) / 2, middle)} turn={yaw}>
            <planeGeometry args={[0.1, yard.deep]} />
            <meshBasicMaterial color={COLORS.cyan} {...ON_FLOOR} />
          </Flat>
        </group>
      ))}
      {guide.map(([gx, gz, turn], i) => (
        <Flat key={`guide ${i}`} layer="paint" at={[gx, gz]} turn={turn}>
          <planeGeometry args={[0.9, 0.12]} />
          <meshBasicMaterial color="#8d8258" {...ON_FLOOR} />
        </Flat>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <Flat key={i} layer="paint" at={at(-3.6 + i * 0.655, 1.3)} turn={yaw + 0.7}>
          <planeGeometry args={[0.2, 1.3]} />
          <meshBasicMaterial color="#b3a271" {...ON_FLOOR} />
        </Flat>
      ))}
    </>
  );
}

/** On the ground before the yard. It faces the robot's camera, which never turns. */
export function HallSign({
  zone,
  projects,
  open,
  at: [x, z],
}: {
  zone: ZoneConfig;
  projects: WorldProject[];
  open: boolean;
  at: readonly [x: number, z: number];
}) {
  const done = useGame((s) => s.results[zone.id] !== undefined);
  const text = (y: number, size: number, color: string, words: string, font = FONT_MONO) => (
    <Text
      renderOrder={LAYER.text}
      font={font}
      position={[0, y, 0]}
      fontSize={size}
      color={color}
      anchorX="center"
      anchorY="bottom"
    >
      {words}
    </Text>
  );
  return (
    <group position={[x, 0.05, z]} rotation-x={-Q}>
      {text(1.35, 0.34, COLORS.muted, zone.about)}
      {text(0.3, 0.95, COLORS.ink, zone.name.toUpperCase(), FONT_DISPLAY)}
      {text(-0.2, 0.32, COLORS.cyan, projects.map((p) => p.title).join('   +   '))}
      {text(
        -0.75,
        0.32,
        open ? COLORS.cyan : COLORS.sand,
        open
          ? done
            ? 'built: walk in'
            : 'open: finish the ring inside to build it'
          : `locked: beat the ${zone.targets.length} problems to open`,
      )}
    </group>
  );
}

/** The challenge starts here, once the gate is open. */
export function ChallengePad({ zone, open }: { zone: ZoneConfig; open: boolean }) {
  const busy = useChallenge((s) => s.active !== null);
  const ring = useRef<Group>(null);
  const challenge = challengeOf(zone.id);
  const inside = useRef(false);
  useFrame(() => {
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(time.now * 3) * 0.05);
    if (busy || !challenge) return;
    const { x, z } = challenge.pad;
    const near = open && Math.hypot(player.x - x, player.z - z) < PAD_RADIUS;
    if (near) setNear(zone.id);
    else if (inside.current) setNear(null);
    inside.current = near;
  });
  if (!open || busy || !challenge) return null;
  return (
    <group position={[challenge.pad.x, 0, challenge.pad.z]}>
      <group ref={ring}>
        <Flat layer="signal" at={[0, 0]}>
          <ringGeometry args={[PAD_RADIUS - 0.16, PAD_RADIUS, 56]} />
          <meshBasicMaterial color={COLORS.sand} {...ON_FLOOR} toneMapped={false} />
        </Flat>
      </group>
      <Upright position={[0, 2.5, 0]}>
        <Text
          font={FONT_DISPLAY}
          fontSize={isTouch() ? 0.42 : 0.62}
          color={COLORS.sand}
          anchorX="center"
          anchorY="bottom"
          outlineWidth={0.03}
          outlineColor={COLORS.ground}
        >
          {challenge.title.toUpperCase()}
        </Text>
        <Text
          font={FONT_MONO}
          position={[0, -0.12, 0]}
          fontSize={0.28}
          color={COLORS.cyan}
          anchorX="center"
          anchorY="top"
          outlineWidth={0.02}
          outlineColor={COLORS.ground}
        >
          {isTouch() ? 'step on the ring' : 'step on the ring, press [E]'}
        </Text>
      </Upright>
    </group>
  );
}
