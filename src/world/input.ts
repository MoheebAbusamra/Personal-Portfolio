/**
 * Input, read every frame by the player. Mutable on purpose: input changes far
 * more often than React should re-render.
 *
 * Desktop: WASD or arrows to move, Shift to dash and sprint, mouse to aim, click
 * or Space to fire, hold to charge, Q to transform between robot and car.
 * Touch: left joystick to move, tap to shoot there, hold to charge, and buttons
 * for the dash and the transformation.
 */
export const input = {
  /** Move intent on the ground plane, each axis in [-1, 1]. */
  move: { x: 0, z: 0 },
  sprint: false,
  /** One dash, queued by pressing Shift. */
  dashQueued: false,
  /** Held trigger: charges the strong shot, letting go fires it. */
  firing: false,
  /** One shot queued by a press, so a click shorter than a frame still fires. */
  fireQueued: false,
  /** Switch between robot and car, read once by the player. */
  transformQueued: false,
  /** Pointer position in normalised device coordinates. */
  pointer: {
    x: 0,
    y: 0,
    active: false,
    /** Seconds until a lifted finger stops aiming. */
    fade: 0,
  },
  joystick: { x: 0, z: 0 },
};

const KEYS: Record<string, [axis: 'x' | 'z', dir: 1 | -1]> = {
  KeyW: ['z', -1],
  ArrowUp: ['z', -1],
  KeyS: ['z', 1],
  ArrowDown: ['z', 1],
  KeyA: ['x', -1],
  ArrowLeft: ['x', -1],
  KeyD: ['x', 1],
  ArrowRight: ['x', 1],
};

const held = new Set<string>();

function recompute() {
  let x = 0;
  let z = 0;
  for (const code of held) {
    const key = KEYS[code];
    if (!key) continue;
    if (key[0] === 'x') x += key[1];
    else z += key[1];
  }
  input.move.x = Math.max(-1, Math.min(1, x + input.joystick.x));
  input.move.z = Math.max(-1, Math.min(1, z + input.joystick.z));
}

export function setJoystick(x: number, z: number) {
  input.joystick.x = x;
  input.joystick.z = z;
  recompute();
}

/** Attach keyboard listeners. Returns a cleanup function. */
export function bindKeyboard(onExit: () => void): () => void {
  const isTyping = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.closest('input, textarea') != null;

  const down = (e: KeyboardEvent) => {
    if (isTyping(e)) return;
    if (e.code in KEYS) {
      held.add(e.code);
      recompute();
      e.preventDefault();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (!e.repeat) input.dashQueued = true;
      input.sprint = true;
    } else if (e.code === 'Space') {
      if (!e.repeat) input.fireQueued = true;
      input.firing = true;
      e.preventDefault();
    } else if (e.code === 'KeyQ' || e.code === 'KeyT') {
      if (!e.repeat) input.transformQueued = true;
    } else if (e.code === 'Escape') {
      onExit();
    }
  };

  const up = (e: KeyboardEvent) => {
    if (e.code in KEYS) {
      held.delete(e.code);
      recompute();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      input.sprint = false;
    } else if (e.code === 'Space') {
      input.firing = false;
    }
  };

  const blur = () => {
    held.clear();
    input.sprint = false;
    input.firing = false;
    recompute();
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
    blur();
  };
}
