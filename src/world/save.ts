/**
 * Progress that survives leaving the page: which problems are solved and where
 * the robot stood. Kept in localStorage, so opening a case study and coming
 * back continues the same game. Storage can be blocked, then nothing is saved.
 */
import { PLAYER, ZONES } from './config';
import { FROM_GAME_KEY } from './save-keys';
import type { PairId } from '@/data/pairs';

const KEY = 'ma:game';

export interface Pose {
  x: number;
  z: number;
  yaw: number;
}

/** Goes up when the floor plan changes, so nobody continues inside a wall. */
const PLAN = 3;

/** What the visitor reached in the three challenges. A zone is built once it has one. */
export interface Results {
  /** Rounds won against the delivery robot. */
  robots?: { won: number; rounds: number };
  /** The cutoff they chose, and what its mistakes cost on the real number of people. */
  tables?: { cutoff: number; cost: number };
  /** Copies of one request on the simple page, and presses against the real rule. */
  products?: { broke: number; sent: number };
}

export interface Progress {
  destroyed: ReadonlySet<string>;
  results: Results;
  /** The final scene was shown. */
  finished: boolean;
}

interface Save {
  plan: number;
  destroyed: string[];
  results: Results;
  finished: boolean;
  pose: Pose;
}

export const spawnPose = (): Pose => ({ x: PLAYER.spawn[0], z: PLAYER.spawn[2], yaw: PLAYER.spawnYaw });

/** Where the player is now. The player writes it every frame, saving reads it. */
export const pose: Pose = spawnPose();

const KNOWN = new Set(ZONES.flatMap((z) => z.targets.map((_, i) => `${z.id}:${i}`)));
const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Only complete results with real numbers count. */
function readResults(raw: unknown): Results {
  const from = (raw ?? {}) as Record<PairId, Record<string, unknown> | undefined>;
  const shape = { robots: ['won', 'rounds'], tables: ['cutoff', 'cost'], products: ['broke', 'sent'] };
  const good = Object.entries(shape).filter(([zone, keys]) =>
    keys.every((k) => isNumber(from[zone as PairId]?.[k])),
  );
  return Object.fromEntries(good.map(([zone]) => [zone, from[zone as PairId]]));
}

export function loadGame(): Save | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Save> | null;
    if (!raw || !Array.isArray(raw.destroyed)) return null;
    // ids from an older version of the world are dropped
    const destroyed = raw.destroyed.filter((id) => KNOWN.has(id));
    const p = raw.pose;
    const ok = raw.plan === PLAN && p && isNumber(p.x) && isNumber(p.z) && isNumber(p.yaw);
    const results = readResults(raw.results);
    const finished = raw.finished === true && Object.keys(results).length === ZONES.length;
    return {
      plan: PLAN,
      destroyed,
      results,
      finished,
      pose: ok ? { x: p.x, z: p.z, yaw: p.yaw } : spawnPose(),
    };
  } catch {
    return null;
  }
}

export function saveGame({ destroyed, results, finished }: Progress): void {
  try {
    const save: Save = { plan: PLAN, destroyed: [...destroyed], results, finished, pose };
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // private windows can refuse storage, the game still plays
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing was saved
  }
}

export function markLeavingForProject(): void {
  try {
    sessionStorage.setItem(FROM_GAME_KEY, '1');
  } catch {
    // the way back is still the browser's own button
  }
}

/** True once, right after coming back from a project. */
export function takeReturning(): boolean {
  try {
    const back = sessionStorage.getItem(FROM_GAME_KEY) === '1';
    sessionStorage.removeItem(FROM_GAME_KEY);
    return back;
  } catch {
    return false;
  }
}
