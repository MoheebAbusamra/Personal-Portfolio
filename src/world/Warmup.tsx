/**
 * Draws everything once, hidden things too, while the intro still covers the
 * game. Shaders and models then wait on the graphics card, and the first shot
 * or the first transformation does not freeze the picture.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Object3D } from 'three';
import { useGame } from './store';

/** Frames to wait, so labels and models have settled. */
const SETTLE = 3;

export function Warmup() {
  const frame = useRef(0);
  useFrame(({ gl, scene, camera }) => {
    if (frame.current > SETTLE) return;
    frame.current += 1;
    if (frame.current <= SETTLE) return;
    const hidden: Object3D[] = [];
    const culled: Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) hidden.push(o);
      if (o.frustumCulled) culled.push(o);
      o.visible = true;
      o.frustumCulled = false;
    });
    // the real frame follows at once and paints over this one
    gl.render(scene, camera);
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    useGame.getState().ready();
  });
  return null;
}
