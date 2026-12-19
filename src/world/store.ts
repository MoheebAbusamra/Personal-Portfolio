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
import { clearGame, loadGame, pose, saveGame, spawnPose, takeReturning } from './save';
import type { PairId } from '@/data/pairs';

export const targetId = (zone: PairId, index: number) => `${zone}:${index}`;

interface GameState {
  phase: 'loading' | 'intro' | 'playing';
  destroyed: ReadonlySet<string>;
  unlocked: ReadonlySet<PairId>;
  shots: number;
  hits: number;
  nearProject: string | null;
  /** Standing on the ring that starts the race. */
  nearRace: boolean;
  lastUnlocked: PairId | null;
  form: 'robot' | 'car';
  /** Goes up when the game starts over, which puts the player back at the start. */
  respawns: number;

  start: () => void;
  ready: () => void;
  shoot: () => void;
  hitTarget: (id: string) => void;
  setNearProject: (id: string | null) => void;
  setNearRace: (near: boolean) => void;
  setForm: (form: 'robot' | 'car') => void;
  reset: () => void;
}

/** Zones whose problems are all solved. */
function openZones(destroyed: ReadonlySet<string>): Set<PairId> {
  return new Set(
    ZONES.filter((z) => z.targets.every((_, i) => destroyed.has(targetId(z.id, i)))).map((z) => z.id),
  );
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
  nearRace: false,
  lastUnlocked: null,
  form: 'robot' as const,
};

export const useGame = create<GameState>()((set, get) => ({
  phase: 'loading',
  ...initial,
  destroyed: savedDestroyed,
  unlocked: openZones(savedDestroyed),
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
    saveGame(nextDestroyed);
  },

  setNearProject: (id) => {
    if (get().nearProject !== id) set({ nearProject: id });
  },

  setNearRace: (near) => {
    if (get().nearRace !== near) set({ nearRace: near });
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
      phase: 'playing',
      respawns: s.respawns + 1,
    }));
  },
}));
