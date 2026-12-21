/**
 * Game mode entry, mounted by /play as a client-only island.
 * Owns the canvas, the physics world, pointer input and the HUD.
 */
import { Suspense, useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { CAMERA, PLAYER } from './config';
import { Hud } from './Hud';
import { bindKeyboard, input } from './input';
import { Scene } from './Scene';
import { useGame } from './store';
import type { WorldProject } from './types';
import './world.css';

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const exit = () => window.location.assign('/');

// Dev only: lets automated checks drive the game state from the console.
if (import.meta.env.DEV) Object.assign(window, { __game: useGame });

export default function World({ projects }: { projects: WorldProject[] }) {
  const [supported] = useState(hasWebGL);
  const playing = useGame((s) => s.phase === 'playing');

  useEffect(() => bindKeyboard(exit), []);

  if (!supported) return <NoWebGL />;

  const setPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    input.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    input.pointer.active = true;
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!playing) return;
    setPointer(e);
    input.fireQueued = true;
    // a held mouse button keeps firing, a tap fires once
    if (e.pointerType === 'mouse') input.firing = true;
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') input.firing = false;
  };

  return (
    <div className="world">
      <div
        className="world__canvas"
        data-playing={playing}
        onPointerMove={(e) => e.pointerType === 'mouse' && setPointer(e)}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerLeave={() => {
          input.pointer.active = false;
          input.firing = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Canvas
          dpr={[1, 1.75]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{
            fov: 45,
            near: 0.1,
            far: 200,
            position: [
              PLAYER.spawn[0] + CAMERA.offset[0],
              PLAYER.spawn[1] + CAMERA.offset[1],
              PLAYER.spawn[2] + CAMERA.offset[2],
            ],
          }}
          aria-label="Game world: a robot on a blueprint, with three project zones"
        >
          <Suspense fallback={null}>
            <Physics gravity={[0, -9.81, 0]} timeStep="vary">
              <Scene projects={projects} />
            </Physics>
          </Suspense>
        </Canvas>
      </div>
      <Hud projects={projects} onExit={exit} />
    </div>
  );
}

function NoWebGL() {
  return (
    <div className="world world--fallback">
      <div className="hud__intro-card">
        <p className="hud__intro-kicker">game mode</p>
        <h1 className="hud__intro-title">This browser can not draw the 3D world.</h1>
        <p className="hud__intro-text">
          WebGL is off or not supported here. The work is all on the main page.
        </p>
        <div className="hud__intro-actions">
          <a className="hud__start" href="/#work" data-astro-reload>
            See the work
          </a>
        </div>
      </div>
    </div>
  );
}
