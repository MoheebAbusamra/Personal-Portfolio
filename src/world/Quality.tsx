/**
 * Keeps the game smooth on slower devices. When frames take too long for a few
 * seconds it first draws fewer pixels, then drops the shadows. It never goes
 * back up, because switching to and fro is worse than either.
 */
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { DirectionalLight } from 'three';
import { mode } from './play';
import { useGame } from './store';

const WINDOW = 2.5;
/** Slower than this many seconds per frame is not smooth any more. */
const SLOW = 1 / 45;
const STEPS = [1, 0.75] as const;

export function Quality() {
  const setDpr = useThree((s) => s.setDpr);
  // the first seconds are still busy with loading
  const watch = useRef({ time: -2, frames: 0, step: 0 });
  useFrame(({ gl, scene, viewport }, dt) => {
    const w = watch.current;
    // loading and hidden tabs say nothing about the device
    if (useGame.getState().phase !== 'playing' || mode.fly.k > 0 || dt > 0.25) return;
    w.time += dt;
    w.frames += 1;
    if (w.time < WINDOW) return;
    const slow = w.time / w.frames > SLOW;
    w.time = 0;
    w.frames = 0;
    if (!slow || w.step > STEPS.length) return;
    const dpr = STEPS[w.step];
    w.step += 1;
    if (dpr !== undefined) {
      if (dpr < viewport.dpr) setDpr(dpr);
      return;
    }
    // switching them off for real would build every material again, in the middle of the game
    gl.shadowMap.autoUpdate = false;
    scene.traverse((o) => {
      if ('isDirectionalLight' in o) (o as DirectionalLight).shadow.intensity = 0;
    });
  });
  return null;
}
