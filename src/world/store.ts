/**
 * Game state shared by the scene and the HUD.
 *
 * React state holds what the HUD renders (zones, score, nearby project).
 * Per-frame data (input, effects) lives in plain mutable objects in other
 * modules so the render loop never triggers React updates.
 */
import { create } from 'zustand';
import { ZONES } from './config';
import type { PairId } from '@/data/pairs';

export const targetId = (zone: PairId, index: number) => `${zone}:${index}`;

interface GameState {
  phase: 'loading' | 'intro' | 'playing';
  destroyed: ReadonlySet<string>;
  unlocked: ReadonlySet<PairId>;
  shots: number;
  hits: number;
  nearProject: string | null;
  lastUnlocked: PairId | null;
  form: 'robot' | 'car';

  start: () => void;
  ready: () => void;
  shoot: () => void;
  hitTarget: (id: string) => void;
  setNearProject: (id: string | null) => void;
  setForm: (form: 'robot' | 'car') => void;
  reset: () => void;
}

const initial = {
  destroyed: new Set<string>(),
  unlocked: new Set<PairId>(),
  shots: 0,
  hits: 0,
  nearProject: null,
  lastUnlocked: null,
  form: 'robot' as const,
};

export const useGame = create<GameState>()((set, get) => ({
  phase: 'loading',
  ...initial,

  ready: () => set((s) => (s.phase === 'loading' ? { phase: 'intro' } : s)),
  start: () => set({ phase: 'playing' }),
  shoot: () => set((s) => ({ shots: s.shots + 1 })),

  hitTarget: (id) => {
    const { destroyed, unlocked } = get();
    if (destroyed.has(id)) return;
    const nextDestroyed = new Set(destroyed).add(id);
    const zone = ZONES.find((z) => id.startsWith(`${z.id}:`));
    const nextUnlocked = new Set(unlocked);
    let lastUnlocked: PairId | null = null;
    if (zone && zone.targets.every((_, i) => nextDestroyed.has(targetId(zone.id, i)))) {
      nextUnlocked.add(zone.id);
      lastUnlocked = zone.id;
    }
    set((s) => ({
      destroyed: nextDestroyed,
      unlocked: nextUnlocked,
      hits: s.hits + 1,
      ...(lastUnlocked ? { lastUnlocked } : {}),
    }));
  },

  setNearProject: (id) => {
    if (get().nearProject !== id) set({ nearProject: id });
  },

  setForm: (form) => set({ form }),

  reset: () => set({ ...initial, destroyed: new Set(), unlocked: new Set(), phase: 'playing' }),
}));
