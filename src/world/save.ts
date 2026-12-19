/**
 * Progress that survives leaving the page: which problems are solved and where
 * the robot stood. Kept in localStorage, so opening a case study and coming
 * back continues the same game. Storage can be blocked, then nothing is saved.
 */
import { PLAYER, ZONES } from './config';
import { FROM_GAME_KEY } from './save-keys';

const KEY = 'ma:game';

export interface Pose {
  x: number;
  z: number;
  yaw: number;
}

/** Goes up when the floor plan changes, so nobody continues inside a wall. */
const PLAN = 2;

interface Save {
  plan: number;
  destroyed: string[];
  pose: Pose;
}

export const spawnPose = (): Pose => ({ x: PLAYER.spawn[0], z: PLAYER.spawn[2], yaw: PLAYER.spawnYaw });

/** Where the player is now. The player writes it every frame, saving reads it. */
export const pose: Pose = spawnPose();

const KNOWN = new Set(ZONES.flatMap((z) => z.targets.map((_, i) => `${z.id}:${i}`)));
const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export function loadGame(): Save | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Save> | null;
    if (!raw || !Array.isArray(raw.destroyed)) return null;
    // ids from an older version of the world are dropped
    const destroyed = raw.destroyed.filter((id) => KNOWN.has(id));
    const p = raw.pose;
    const ok = raw.plan === PLAN && p && isNumber(p.x) && isNumber(p.z) && isNumber(p.yaw);
    return { plan: PLAN, destroyed, pose: ok ? { x: p.x, z: p.z, yaw: p.yaw } : spawnPose() };
  } catch {
    return null;
  }
}

export function saveGame(destroyed: ReadonlySet<string>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ plan: PLAN, destroyed: [...destroyed], pose } satisfies Save));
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
