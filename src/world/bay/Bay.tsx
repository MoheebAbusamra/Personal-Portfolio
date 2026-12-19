/**
 * The Robotics Bay: a yard with three problems, a gate that opens once they are
 * gone, and a hall with two projects, a race course and machines at work.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { AdditiveBlending, CanvasTexture, MathUtils, type Group, type Object3D } from 'three';
import { COLORS, type ZoneConfig } from '../config';
import { isTouch } from '../device';
import { Flat, LAYER, ON_FLOOR } from '../Floor';
import { FONT_DISPLAY, FONT_MONO } from '../fonts';
import { Pedestal } from '../Pedestal';
import { mode, player, time } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import type { BodyTag, WorldProject } from '../types';
import { Upright } from '../Upright';
import { Foes } from './Foes';
import { BELT_Z, DISPLAYS, GATE, HALL, RACE_PAD, RAMPS, YARD_BARRIERS } from './layout';
import { MovingPieces, Piece, Pieces, type Place } from './models';
import { useRace } from './race';
import { RaceFloor } from './RaceFloor';
import { Shots } from './Shots';

const { damp } = MathUtils;
const STATIC: BodyTag = { kind: 'static' };
const Q = Math.PI / 2;
const FLAT = -Math.PI / 2;

const row = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) / 4) }, (_, i) => from + 2 + i * 4);

const midX = (HALL.minX + HALL.maxX) / 2;
const midZ = (HALL.minZ + HALL.maxZ) / 2;
const width = HALL.maxX - HALL.minX;
const depth = HALL.maxZ - HALL.minZ;

/** Walls all around, with the opening for the gate. Their inside looks into the hall. */
const WALLS: Place[] = [
  ...row(HALL.minX, HALL.maxX).map((x): Place => [x, HALL.minZ]),
  ...row(HALL.minX, -GATE).map((x): Place => [x, HALL.maxZ, Math.PI]),
  ...row(GATE, HALL.maxX).map((x): Place => [x, HALL.maxZ, Math.PI]),
  ...row(HALL.minZ, HALL.maxZ).flatMap((z): Place[] => [
    [HALL.minX, z, Q],
    [HALL.maxX, z, -Q],
  ]),
];

/** Shelves and crates that stay: along the sides, out of the way of the race. */
const SIDE_SHELVES: Place[] = [
  [-16, -22.2],
  [-20.6, -22.2],
  [16, -22.2],
  [20.6, -22.2],
];
const CRATES: Place[] = [
  [-12.2, -21.9, 0.2],
  [-12.9, -23, -0.3, 0, 0.8],
  [-12.3, -21.95, 0.6, 0.9, 0.75],
  [12.4, -21.9, -0.2],
  [12.3, -21.9, 0.3, 0.9, 0.7],
  [-5.6, -18.9, 0.3],
  [6, -18.8, -0.2],
  [6.9, -18.6, 0.4, 0, 0.8],
];
const LAMPS: Place[] = [
  [-15.6, -9.5, Q],
  [15.6, -9.5, -Q],
  [-15.6, -18, Q],
  [15.6, -18, -Q],
  [-23.2, -34, Q],
  [23.2, -34, -Q],
  [-23.2, -46, Q],
  [23.2, -46, -Q],
];
const BELTS: Place[] = [
  [-13, BELT_Z],
  [-7, BELT_Z],
  [7, BELT_Z],
  [13, BELT_Z],
];

export function Bay({ zone, projects }: { zone: ZoneConfig; projects: WorldProject[] }) {
  const open = useGame((s) => s.unlocked.has(zone.id));
  return (
    <group>
      <Floors />
      <Pieces name="wall" at={WALLS} />
      <Pieces name="lamp" at={LAMPS} />
      <LightPools />
      <Pieces name="barrier" at={YARD_BARRIERS} />
      <Pieces name="ramp" at={RAMPS} />
      <Pieces name="shelf" at={SIDE_SHELVES} />
      <Pieces name="crate" at={CRATES} />
      <Pieces name="conveyor" at={BELTS} />
      <Solids />
      <Gate open={open} name={zone.name} />
      <Machines />
      <Sign zone={zone} projects={projects} open={open} />

      {projects.map((project, i) => (
        <Pedestal
          key={project.id}
          project={project}
          position={DISPLAYS[i] ?? [0, -24]}
          facing={0}
          open={open}
        />
      ))}
      <RacePad open={open} />

      <RaceFloor />
      <Foes />
      <Shots />
    </group>
  );
}

function Solids() {
  const box = (x: number, z: number, hx: number, hz: number, height: number, yaw = 0) => (
    <CuboidCollider
      key={`${x} ${z}`}
      args={[hx, height / 2, hz]}
      position={[x, height / 2, z]}
      rotation={[0, yaw, 0]}
    />
  );
  const side = (width / 2 - GATE) / 2;
  const slope = Math.atan2(1.1, 4);
  return (
    <RigidBody type="fixed" colliders={false} userData={STATIC}>
      {box(midX, HALL.minZ, width / 2, 0.25, 3)}
      {box(HALL.minX, midZ, 0.25, depth / 2, 3)}
      {box(HALL.maxX, midZ, 0.25, depth / 2, 3)}
      {box(-GATE - side, HALL.maxZ, side, 0.25, 3)}
      {box(GATE + side, HALL.maxZ, side, 0.25, 3)}
      {box(-GATE - 0.6, HALL.maxZ, 0.6, 0.65, 4)}
      {box(GATE + 0.6, HALL.maxZ, 0.6, 0.65, 4)}
      {YARD_BARRIERS.map(([x, z, yaw]) => box(x, z, 1.5, 0.34, 1.1, yaw))}
      {SIDE_SHELVES.map(([x, z]) => box(x, z, 2.1, 0.55, 2.6))}
      {CRATES.filter(([, , , y = 0]) => y === 0).map(([x, z, yaw, , s = 1]) =>
        box(x, z, 0.45 * s, 0.45 * s, 1.5, yaw),
      )}
      {LAMPS.map(([x, z]) => box(x, z, 0.3, 0.3, 3))}
      {RAMPS.map(([x, z, yaw = 0]) => (
        <group key={`ramp ${x}`} position={[x, 0, z]} rotation-y={yaw}>
          {/* the slope, a little sunk so that its near edge meets the floor */}
          <CuboidCollider args={[1.5, 0.3, 2.075]} position={[0, 0.27, 0.07]} rotation={[-slope, 0, 0]} />
        </group>
      ))}
    </RigidBody>
  );
}

function Floors() {
  return (
    <>
      {/* the hall */}
      <Flat layer="area" at={[midX, midZ]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#14305c" roughness={0.85} {...ON_FLOOR} />
      </Flat>
      {/* the yard, with a lane to the gate */}
      <Flat layer="area" at={[0, -12]}>
        <planeGeometry args={[30, 16]} />
        <meshStandardMaterial color="#112a52" roughness={0.9} {...ON_FLOOR} />
      </Flat>
      {[-1, 1].map((s) => (
        <Flat key={s} layer="paint" at={[s * GATE, -14.4]}>
          <planeGeometry args={[0.16, 10.4]} />
          <meshBasicMaterial color="#8d8258" {...ON_FLOOR} />
        </Flat>
      ))}
      {[-15, 15].map((x) => (
        <Flat key={x} layer="paint" at={[x, -12]}>
          <planeGeometry args={[0.1, 16]} />
          <meshBasicMaterial color={COLORS.cyan} {...ON_FLOOR} />
        </Flat>
      ))}
      {/* hatching in front of the gate */}
      {Array.from({ length: 12 }, (_, i) => (
        <Flat key={i} layer="paint" at={[-3.6 + i * 0.655, -18.7]} turn={0.7}>
          <planeGeometry args={[0.2, 1.3]} />
          <meshBasicMaterial color="#b3a271" {...ON_FLOOR} />
        </Flat>
      ))}
    </>
  );
}

/** Soft light on the floor under each lamp. Painted, so it costs nothing. */
function LightPools() {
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
  const spots = [
    ...LAMPS.map(([x, z, yaw = 0]) => [x + Math.sin(yaw) * 2, z, 9] as const),
    [0, -23.6, 10] as const,
    [-8, -24.4, 7] as const,
    [8, -24.4, 7] as const,
  ];
  return (
    <>
      {spots.map(([x, z, size], i) => (
        <Flat key={i} layer="light" at={[x, z]}>
          <planeGeometry args={[size, size]} />
          <meshBasicMaterial
            map={texture}
            {...ON_FLOOR}
            blending={AdditiveBlending}
            toneMapped={false}
            opacity={0.65}
          />
        </Flat>
      ))}
    </>
  );
}

function Gate({ open, name }: { open: boolean; name: string }) {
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
      const under = player.z < HALL.maxZ + 0.6 && player.z > HALL.maxZ - 9 && !player.car;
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
    <>
      <group position={[0, 0, HALL.maxZ]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * (GATE + 0.55), 0, 0]}>
            <Piece name="gatePost" />
          </group>
        ))}
        <group ref={beam}>
          <Piece name="gateBeam" />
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
              <Piece name="gateDoor" />
            </group>
          ))}
        </group>
      </group>
      {!open && (
        <RigidBody type="fixed" colliders={false} userData={STATIC}>
          <CuboidCollider args={[GATE, 1.6, 0.3]} position={[0, 1.6, HALL.maxZ - 0.3]} />
        </RigidBody>
      )}
    </>
  );
}

function Sign({ zone, projects, open }: { zone: ZoneConfig; projects: WorldProject[]; open: boolean }) {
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
    <group position={[0, 0.05, -5.4]} rotation-x={FLAT}>
      {text(1.35, 0.34, COLORS.muted, zone.about)}
      {text(0.3, 0.95, COLORS.ink, zone.name.toUpperCase(), FONT_DISPLAY)}
      {text(-0.2, 0.32, COLORS.cyan, projects.map((p) => p.title).join('   +   '))}
      {text(
        -0.75,
        0.32,
        open ? COLORS.cyan : COLORS.sand,
        open ? 'open: walk in' : `locked: beat the ${zone.targets.length} problems to open`,
      )}
    </group>
  );
}

const ARMS = [
  { x: -10, phase: 0 },
  { x: 10, phase: 2.6 },
];
const CYCLE = 5.2;
const BELT_CRATES = 8;

/** Along one of the two belts, small at both ends where they appear and leave. */
function rideBelt(i: number, crate: Object3D) {
  const left = i < BELT_CRATES / 2;
  const along = ((time.now * 1.1 + i * 2.9) % 11.6) - 5.8;
  crate.position.set((left ? -10 : 10) + along, 0.85, BELT_Z);
  crate.rotation.set(0, (i * 1.7) % 0.6, 0);
  crate.scale.setScalar(Math.max(0.001, Math.min(1, (5.8 - Math.abs(along)) * 3)) * 0.62);
}

/** Behind the course: belts that run, and two arms that move crates. Only for the eye. */
function Machines() {
  const arms = useRef<Record<string, Group | null>>({});
  useFrame(() => {
    // far away nobody sees them
    if (player.z > -14 && !mode.overhead) return;
    ARMS.forEach(({ phase }, i) => {
      const k = ((time.now + phase) % CYCLE) / CYCLE;
      const turn = MathUtils.smoothstep(k, 0.22, 0.42) - MathUtils.smoothstep(k, 0.72, 0.94);
      const dip = Math.max(0, 1 - Math.abs(k - 0.12) / 0.1) + Math.max(0, 1 - Math.abs(k - 0.58) / 0.1);
      const part = (n: string) => arms.current[`${n}${i}`];
      const base = part('base');
      const lower = part('lower');
      const upper = part('upper');
      const grip = part('grip');
      const load = part('load');
      if (!base || !lower || !upper || !grip || !load) return;
      base.rotation.y = Math.PI + turn * 2.5 - 1.25;
      lower.rotation.x = 0.35 + dip * 0.28;
      upper.rotation.x = 0.25 + dip * 0.24;
      grip.rotation.x = -(lower.rotation.x + upper.rotation.x);
      load.visible = k > 0.12 && k < 0.58;
    });
  });
  const keep = (name: string) => (g: Group | null) => {
    arms.current[name] = g;
  };
  return (
    <>
      {ARMS.map(({ x }, i) => (
        <group key={x} position={[x, 0, BELT_Z + 1.75]}>
          <group scale={0.82}>
            <group ref={keep(`base${i}`)}>
              <Piece name="armBase" />
              <group ref={keep(`lower${i}`)} position={[0, 1.2, 0]}>
                <Piece name="armLower" />
                <group ref={keep(`upper${i}`)} position={[0, 1.7, 0]}>
                  <Piece name="armUpper" />
                  <group ref={keep(`grip${i}`)} position={[0, 0, 1.5]}>
                    <Piece name="armGrip" />
                    <group ref={keep(`load${i}`)} position={[0, -1.3, 0]} scale={0.62}>
                      <Piece name="crate" />
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      ))}
      <MovingPieces name="crate" count={BELT_CRATES} place={rideBelt} />
    </>
  );
}

/** The race starts here, once the gate is open. */
function RacePad({ open }: { open: boolean }) {
  const off = useRace((s) => s.stage === 'off');
  const ring = useRef<Group>(null);
  useFrame(() => {
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(time.now * 3) * 0.05);
    if (!off) return;
    const near = open && Math.hypot(player.x - RACE_PAD.x, player.z - RACE_PAD.z) < RACE_PAD.radius;
    useGame.getState().setNearRace(near);
  });
  if (!open || !off) return null;
  return (
    <group position={[RACE_PAD.x, 0, RACE_PAD.z]}>
      <group ref={ring}>
        <Flat layer="signal" at={[0, 0]}>
          <ringGeometry args={[RACE_PAD.radius - 0.16, RACE_PAD.radius, 56]} />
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
          RACE THE DELIVERY ROBOT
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
