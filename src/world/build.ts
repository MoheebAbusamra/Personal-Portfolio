/**
 * The world gets built as you play. Every zone is a line drawing until its
 * challenge has a result. Then it turns solid from the middle outward, and the
 * lamps go on.
 */
import { useChallenge } from './challenge';
import { setTip } from './combat';
import { ZONES } from './config';
import { kick, mode } from './play';
import { drawing } from './robot/material';
import { sound } from './sound';
import { useGame } from './store';
import type { PairId } from '@/data/pairs';

/** In the order of `drawing`. */
const ORDER: readonly PairId[] = ['tables', 'products', 'robots'];
/** Far enough from the middle to cover a hall and its yard. */
const REACH = 48;
const SECONDS = 3.4;

const has = (zone: PairId) => useGame.getState().results[zone] !== undefined;

/** How far each zone is built, 0 to 1. What was built before is there from the start. */
export const built: Record<PairId, number> = {
  tables: has('tables') ? 1 : 0,
  products: has('products') ? 1 : 0,
  robots: has('robots') ? 1 : 0,
};

const ease = (t: number) => t * t * (3 - 2 * t);

export const allBuilt = () => ORDER.every((zone) => built[zone] >= 1);

/** Once a frame, in game time. */
export function tickBuild(dt: number) {
  const busy = useChallenge.getState().active !== null;
  let growing = false;
  ORDER.forEach((zone, i) => {
    if (!has(zone)) built[zone] = 0;
    else if (built[zone] < 1 && !busy) {
      if (built[zone] === 0) begin(zone);
      built[zone] = Math.min(1, built[zone] + dt / SECONDS);
      if (built[zone] === 1) kick(0.25);
      else growing = true;
    }
    drawing.reach.value[i] = built[zone] === 0 ? -9 : built[zone] === 1 ? 999 : ease(built[zone]) * REACH;
  });
  mode.wide = growing;
  mode.side = 0;
}

function begin(zone: PairId) {
  const { results } = useGame.getState();
  const left = ZONES.filter((z) => !results[z.id]).length;
  const name = ZONES.find((z) => z.id === zone)?.name ?? '';
  const rest = left === 1 ? 'One zone is still a drawing.' : `${left} zones are still drawings.`;
  setTip(left > 0 ? `The ${name} is built. ${rest}` : `The ${name} is built, and that was the last one.`);
  sound.build();
}
