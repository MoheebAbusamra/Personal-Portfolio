/** The Product Studio. Its hall, problems and booking wall follow in the next step. */
import type { ZoneConfig } from '../config';
import { Gate, HallFloor, wallsOf } from '../hall';
import { Pieces } from '../models';
import type { WorldProject } from '../types';
import { BOOKING_PAD, HALL } from './layout';

const WALLS = wallsOf(HALL);

export function Studio({ zone }: { zone: ZoneConfig; projects: WorldProject[] }) {
  return (
    <group>
      <HallFloor hall={HALL} yard={{ deep: 15, wide: 24 }} pad={BOOKING_PAD} />
      <Pieces name="wall" at={WALLS} />
      <Gate hall={HALL} open={false} name={zone.name} />
    </group>
  );
}
