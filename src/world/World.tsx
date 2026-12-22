/**
 * Game mode entry, mounted by /play as a client-only island.
 * Owns the canvas, the physics world, pointer input and the HUD.
 */
import { Suspense, useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { ghost, run, useRace } from './bay/race';
import { leaveChallenge, useChallenge } from './challenge';
import { foes, useCombat } from './combat';
import { CAMERA, PLAYER } from './config';
import { Hud } from './Hud';
import { bindKeyboard, input } from './input';
import { stepX, useScan } from './lab/scan';
import { keepPlaying, skipToCard, startEnding, useEnding } from './ending';
import { chess } from './hub/chess';
import { ball } from './hub/football';
import { mode, orders, player, time } from './play';
import { pose, saveGame } from './save';
import { Quality } from './Quality';
import { Scene } from './Scene';
import { useGame } from './store';
import { slotX, useBooking } from './studio/booking';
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

/** Escape first leaves the challenge or the final scene, then the game. */
const escape = () => {
  const { stage } = useEnding.getState();
  if (useChallenge.getState().active) leaveChallenge();
  else if (stage === 'rise') skipToCard();
  else if (stage === 'card') keepPlaying();
  else if (stage === 'off') exit();
};

// Dev only: lets automated checks drive the game state from the console.
if (import.meta.env.DEV) {
  Object.assign(window, {
    __game: {
      useGame,
      useRace,
      useScan,
      useChallenge,
      useCombat,
      player,
      time,
      orders,
      mode,
      input,
      foes,
      run,
      ghost,
      stepX,
      useBooking,
      slotX,
      useEnding,
      startEnding,
      chess,
      ball,
    },
  });
}

export default function World({ projects }: { projects: WorldProject[] }) {
  const [supported] = useState(hasWebGL);
  const playing = useGame((s) => s.phase === 'playing');

  useEffect(() => bindKeyboard(escape), []);

  // Remember the spot whenever the page goes away: a project, the exit, a closed tab.
  useEffect(() => {
    const save = () => {
      const game = useGame.getState();
      if (game.phase === 'playing') saveGame(game);
    };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', save);
    };
  }, []);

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
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    input.pointer.fade = 0;
    input.fireQueued = true;
    input.firing = true;
  };

  const onUp = () => (input.firing = false);

  return (
    <div className="world">
      <div
        className="world__canvas"
        data-playing={playing}
        onPointerMove={(e) => (e.pointerType === 'mouse' || input.firing) && setPointer(e)}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={(e) => {
          input.firing = false;
          // a finger that lifts keeps its aim for a moment, so the shot still goes there
          if (e.pointerType === 'mouse') input.pointer.active = false;
          else input.pointer.fade = 0.5;
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Canvas
          shadows
          dpr={[1, 1.5]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{
            fov: 45,
            near: 0.1,
            far: 700,
            position: [
              pose.x + CAMERA.offset[0],
              PLAYER.spawn[1] + CAMERA.offset[1],
              pose.z + CAMERA.offset[2],
            ],
          }}
          onCreated={({ camera, get }) => {
            if (import.meta.env.DEV) Object.assign(window, { __camera: camera, __state: get });
          }}
          aria-label="Game world: a robot on a blueprint, with three project zones"
        >
          <Quality />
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
          <a className="hud__start" href="/work" data-astro-reload>
            See the work
          </a>
        </div>
      </div>
    </div>
  );
}
