/**
 * Game state shared by the scene and the HUD.
 *
 * React state holds what the HUD renders (zones, score, nearby project).
 * Per-frame data (input, effects) lives in plain mutable objects in other
 * modules so the render loop never triggers React updates.
 */
import { create } from 'zustand';
import { resetCombat } from './combat';
import { ZONES } from './config';
import { clearGame, loadGame, pose, saveGame, spawnPose, takeReturning, type Results } from './save';
import type { PairId } from '@/data/pairs';

export const targetId = (zone: PairId, index: number) => `${zone}:${index}`;

interface GameState {
  phase: 'loading' | 'intro' | 'playing';
  destroyed: ReadonlySet<string>;
  unlocked: ReadonlySet<PairId>;
  /** The best result of each challenge. A zone with one is built. */
  results: Results;
  /** The final scene was shown, and the hub is a chessboard. */
  finished: boolean;
  shots: number;
  hits: number;
  nearProject: string | null;
  lastUnlocked: PairId | null;
  form: 'robot' | 'car';
  /** Goes up when the game starts over, which puts the player back at the start. */
  respawns: number;

  start: () => void;
  ready: () => void;
  shoot: () => void;
  hitTarget: (id: string) => void;
  finishChallenge: (result: Results) => void;
  finishGame: () => void;
  setNearProject: (id: string | null) => void;
  setForm: (form: 'robot' | 'car') => void;
  reset: () => void;
}

/** Zones whose problems are all solved. */
function openZones(destroyed: ReadonlySet<string>): Set<PairId> {
  return new Set(
    ZONES.filter((z) => z.targets.every((_, i) => destroyed.has(targetId(z.id, i)))).map((z) => z.id),
  );
}

const lead = (r?: { you: number; rival: number }) => (r ? r.you - r.rival : -Infinity);

/** Playing a challenge again only counts if it went better. */
function better(next: Results, old: Results): Results {
  const { robots, tables, products } = next;
  return {
    ...(robots && robots.won >= (old.robots?.won ?? 0) ? { robots } : {}),
    ...(tables && lead(tables) >= lead(old.tables) ? { tables } : {}),
    ...(products && lead(products) >= lead(old.products) ? { products } : {}),
  };
}

const saved = loadGame();
if (saved) Object.assign(pose, saved.pose);
const savedDestroyed = new Set(saved?.destroyed);

/** Coming back from a case study goes straight on, without the intro card. */
const returning = takeReturning() && saved !== null;

const initial = {
  shots: 0,
  hits: 0,
  nearProject: null,
  lastUnlocked: null,
  form: 'robot' as const,
};

export const useGame = create<GameState>()((set, get) => ({
  phase: 'loading',
  ...initial,
  destroyed: savedDestroyed,
  unlocked: openZones(savedDestroyed),
  results: saved?.results ?? {},
  finished: saved?.finished ?? false,
  respawns: 0,

  ready: () => set((s) => (s.phase === 'loading' ? { phase: returning ? 'playing' : 'intro' } : s)),
  start: () => set({ phase: 'playing' }),
  shoot: () => set((s) => ({ shots: s.shots + 1 })),

  hitTarget: (id) => {
    const { destroyed, unlocked } = get();
    if (destroyed.has(id)) return;
    const nextDestroyed = new Set(destroyed).add(id);
    const zone = ZONES.find((z) => id.startsWith(`${z.id}:`));
    const nextUnlocked = openZones(nextDestroyed);
    const lastUnlocked = zone && nextUnlocked.has(zone.id) && !unlocked.has(zone.id) ? zone.id : null;
    set((s) => ({
      destroyed: nextDestroyed,
      unlocked: nextUnlocked,
      hits: s.hits + 1,
      ...(lastUnlocked ? { lastUnlocked } : {}),
    }));
    saveGame(get());
  },

  finishChallenge: (result) => {
    set((s) => ({ results: { ...s.results, ...better(result, s.results) } }));
    saveGame(get());
  },

  finishGame: () => {
    set({ finished: true });
    saveGame(get());
  },

  setNearProject: (id) => {
    if (get().nearProject !== id) set({ nearProject: id });
  },

  setForm: (form) => {
    if (get().form !== form) set({ form });
  },

  reset: () => {
    clearGame();
    resetCombat();
    Object.assign(pose, spawnPose());
    set((s) => ({
      ...initial,
      destroyed: new Set(),
      unlocked: new Set(),
      results: {},
      finished: false,
      phase: 'playing',
      respawns: s.respawns + 1,
    }));
  },
}));
