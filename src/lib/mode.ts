/**
 * Site mode: "clean" for reading, "blueprint" for the technical, playful skin.
 *
 * The active mode lives on <html data-mode>. An inline script in <head>
 * (see ModeBootstrap.astro) sets it before first paint, so there is no flash.
 * Everything else reads CSS variables and never needs to ask.
 */
import { flipTiles } from './tile-flip';

export const MODES = ['clean', 'blueprint'] as const;
export type Mode = (typeof MODES)[number];

export const STORAGE_KEY = 'ma:mode';
export const MODE_EVENT = 'ma:modechange';

export interface ModeChangeDetail {
  mode: Mode;
}

const isMode = (value: unknown): value is Mode => MODES.includes(value as Mode);

export function getMode(): Mode {
  const value = document.documentElement.dataset['mode'];
  return isMode(value) ? value : 'clean';
}

export function readStoredMode(): Mode | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isMode(value) ? value : null;
  } catch {
    return null;
  }
}

function applyMode(mode: Mode): void {
  document.documentElement.dataset['mode'] = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* storage can be blocked (private mode). The mode still applies for this page. */
  }
  document.dispatchEvent(new CustomEvent<ModeChangeDetail>(MODE_EVENT, { detail: { mode } }));
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let switching = false;

export interface SetModeOptions {
  /** Viewport point the chessboard wave starts from, usually the switch itself. */
  origin?: { x: number; y: number };
  animate?: boolean;
}

/** Switch modes. With motion allowed, the page turns over as an 8x8 board. */
export async function setMode(mode: Mode, options: SetModeOptions = {}): Promise<void> {
  if (switching || mode === getMode()) return;
  switching = true;
  try {
    const animate = options.animate ?? true;
    if (!animate || prefersReducedMotion()) {
      await crossFade(() => applyMode(mode));
    } else {
      await flipTiles({ to: mode, origin: options.origin, onCovered: () => applyMode(mode) });
    }
  } finally {
    switching = false;
  }
}

export function toggleMode(options?: SetModeOptions): Promise<void> {
  return setMode(getMode() === 'clean' ? 'blueprint' : 'clean', options);
}

/** Reduced-motion path: a short cross-fade where supported, an instant swap otherwise. */
async function crossFade(update: () => void): Promise<void> {
  if (!('startViewTransition' in document)) {
    update();
    return;
  }
  await document.startViewTransition(update).finished.catch(() => undefined);
}
