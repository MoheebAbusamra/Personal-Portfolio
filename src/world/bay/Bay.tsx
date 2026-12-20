/**
 * The Robotics Bay: a yard with three problems, a gate that opens once they are
 * gone, and a hall with two projects, a race course and machines at work.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group, type Object3D } from 'three';
import type { ZoneConfig } from '../config';
import {
  ChallengePad,
  Gate,
  HallFloor,
  HallSign,
  LightPools,
  RampSolids,
  Solids,
  underLamps,
  wallsOf,
  type Solid,
} from '../hall';
import { MovingPieces, Piece, Pieces, type Place } from '../models';
import { Pedestal } from '../Pedestal';
import { mode, player, time } from '../play';
import { useGame } from '../store';
import type { WorldProject } from '../types';
import { BayFoes } from './Foes';
import { BELT_Z, DISPLAYS, HALL, RACE_PAD, RAMPS, YARD_BARRIERS, YARD_BARRIERS_LEFT } from './layout';
import { RaceFloor } from './RaceFloor';

const Q = Math.PI / 2;

const WALLS = wallsOf(HALL);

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

const barriers = (at: readonly Place[]) => at.map(([x, z, yaw = 0]): Solid => [x, z, 1.5, 0.34, 1.1, yaw]);

const FIXED: readonly Solid[] = [
  ...SIDE_SHELVES.map(([x, z]): Solid => [x, z, 2.1, 0.55, 2.6]),
  ...CRATES.filter(([, , , y = 0]) => y === 0).map(([x, z, yaw = 0, , s = 1]): Solid => {
    return [x, z, 0.45 * s, 0.45 * s, 1.5, yaw];
  }),
  ...LAMPS.map(([x, z]): Solid => [x, z, 0.3, 0.3, 3]),
];

const SOLIDS = [...FIXED, ...barriers(YARD_BARRIERS)];
const SOLIDS_LEFT = [...FIXED, ...barriers(YARD_BARRIERS_LEFT)];

const LIGHTS = [
  ...underLamps(LAMPS),
  [0, -23.6, 10],
  ...DISPLAYS.map(([x, z]) => [x, z, 7] as const),
] as const;

export function Bay({ zone, projects }: { zone: ZoneConfig; projects: WorldProject[] }) {
  const open = useGame((s) => s.unlocked.has(zone.id));
  const finished = useGame((s) => s.finished);
  return (
    <group>
      <HallFloor zone={zone.id} hall={HALL} yard={{ deep: 16, wide: 30 }} pad={RACE_PAD} />
      <Pieces name="wall" at={WALLS} />
      <Pieces name="lamp" at={LAMPS} />
      <LightPools zone={zone.id} at={LIGHTS} />
      <Pieces name="barrier" at={finished ? YARD_BARRIERS_LEFT : YARD_BARRIERS} />
      <Pieces name="ramp" at={RAMPS} />
      <Pieces name="shelf" at={SIDE_SHELVES} />
      <Pieces name="crate" at={CRATES} />
      <Pieces name="conveyor" at={BELTS} />
      <Solids hall={HALL} more={finished ? SOLIDS_LEFT : SOLIDS} />
      <RampSolids at={RAMPS} />
      <Gate hall={HALL} open={open} name={zone.name} />
      <Machines />
      <HallSign zone={zone} projects={projects} open={open} at={[0, -5.4]} />

      {projects.map((project, i) => (
        <Pedestal
          key={project.id}
          project={project}
          position={DISPLAYS[i] ?? [0, -24]}
          facing={0}
          open={open}
        />
      ))}
      <ChallengePad zone={zone} open={open} />

      <RaceFloor />
      <BayFoes />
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
              <Piece name="armBase" drawn />
              <group ref={keep(`lower${i}`)} position={[0, 1.2, 0]}>
                <Piece name="armLower" drawn />
                <group ref={keep(`upper${i}`)} position={[0, 1.7, 0]}>
                  <Piece name="armUpper" drawn />
                  <group ref={keep(`grip${i}`)} position={[0, 0, 1.5]}>
                    <Piece name="armGrip" drawn />
                    <group ref={keep(`load${i}`)} position={[0, -1.3, 0]} scale={0.62}>
                      <Piece name="crate" drawn />
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      ))}
      <MovingPieces name="crate" count={BELT_CRATES} place={rideBelt} drawn />
    </>
  );
}
