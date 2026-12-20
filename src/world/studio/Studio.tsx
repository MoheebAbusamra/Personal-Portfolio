/** The Product Studio: three problems in the yard, and a hall with desks, apps and the booking wall. */
import type { ZoneConfig } from '../config';
import {
  ChallengePad,
  Gate,
  HallFloor,
  HallSign,
  LightPools,
  Solids,
  underLamps,
  wallsOf,
  type Solid,
} from '../hall';
import { Pieces } from '../models';
import { Pedestal } from '../Pedestal';
import { useGame } from '../store';
import type { WorldProject } from '../types';
import { BookingWall } from './BookingWall';
import { StudioFoes } from './Foes';
import {
  BARRIERS,
  BOARDS,
  BOOKING_PAD,
  CHAIRS,
  DESKS,
  DISPLAYS,
  HALL,
  KIOSKS,
  LAMPS,
  PHONES,
  PLANTS,
  SOFAS,
  STAGE,
} from './layout';

const WALLS = wallsOf(HALL);

const SOLIDS: readonly Solid[] = [
  ...BARRIERS.map(([x, z, yaw = 0]): Solid => [x, z, 1.5, 0.34, 1.1, yaw]),
  ...PLANTS.map(([x, z]): Solid => [x, z, 0.45, 0.45, 1.6]),
  ...DESKS.map(([x, z]): Solid => [x, z, 1.35, 0.6, 1.8]),
  ...CHAIRS.map(([x, z]): Solid => [x, z, 0.36, 0.36, 1.2]),
  ...PHONES.map(([x, z]): Solid => [x, z, 0.45, 0.85, 3.2]),
  ...BOARDS.map(([x, z, yaw = 0]): Solid => [x, z, 1.45, 0.4, 2.3, yaw]),
  ...SOFAS.map(([x, z]): Solid => [x, z, 1.45, 0.5, 1.2]),
  ...LAMPS.map(([x, z]): Solid => [x, z, 0.3, 0.3, 3]),
  ...KIOSKS.map(([x, z]): Solid => [x, z, 0.35, 0.35, 2]),
  // the booking wall
  [STAGE.x, STAGE.wall - 0.1, 6.6, 0.5, 2.8],
];

const LIGHTS = [
  ...underLamps(LAMPS),
  [BOOKING_PAD.x, BOOKING_PAD.z, 11],
  [STAGE.x, STAGE.wall + 2.4, 16],
  ...DISPLAYS.map(([x, z]) => [x, z, 7] as const),
] as const;

export function Studio({ zone, projects }: { zone: ZoneConfig; projects: WorldProject[] }) {
  const open = useGame((s) => s.unlocked.has(zone.id));
  return (
    <group>
      <HallFloor zone={zone.id} hall={HALL} yard={{ deep: 15, wide: 24 }} pad={BOOKING_PAD} />
      <Pieces name="wall" at={WALLS} />
      <Pieces name="lamp" at={LAMPS} />
      <LightPools zone={zone.id} at={LIGHTS} />
      <Pieces name="barrier" at={BARRIERS} />
      <Pieces name="plant" at={PLANTS} />
      <Pieces name="desk" at={DESKS} />
      <Pieces name="chair" at={CHAIRS} />
      <Pieces name="phone" at={PHONES} />
      <Pieces name="board" at={BOARDS} />
      <Pieces name="sofa" at={SOFAS} />
      <Pieces name="kiosk" at={KIOSKS} />
      <Solids hall={HALL} more={SOLIDS} />
      <Gate hall={HALL} open={open} name={zone.name} />
      <HallSign zone={zone} projects={projects} open={open} at={[23.4, 1.4]} />

      {projects.map((project, i) => (
        <Pedestal
          key={project.id}
          project={project}
          position={DISPLAYS[i] ?? [38, 0]}
          facing={0}
          open={open}
        />
      ))}
      <ChallengePad zone={zone} open={open} />

      <BookingWall />
      <StudioFoes />
    </group>
  );
}
