import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, interactionGroups, RigidBody } from '@react-three/rapier';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Vector3, type DirectionalLight } from 'three';
import { Bay } from './bay/Bay';
import { DISPLAYS as BAY_DISPLAYS } from './bay/layout';
import { tickBuild } from './build';
import { tickCombat } from './combat';
import { COLORS, FLOOR_LAYER, SHEET, ZONES } from './config';
import { Effects } from './Effects';
import { tickEnding } from './ending';
import { Flat, ON_FLOOR } from './Floor';
import { Chessboard } from './hub/Chessboard';
import { Pitch } from './hub/Pitch';
import { Hub } from './hub/Hub';
import { TitleBlock } from './hub/TitleBlock';
import { Lab } from './lab/Lab';
import { DISPLAYS as LAB_DISPLAYS } from './lab/layout';
import { Player, type Interactable } from './Player';
import { mode, player, tick, time } from './play';
import { pose } from './save';
import { Shots } from './Shots';
import { DISPLAYS as STUDIO_DISPLAYS } from './studio/layout';
import { Studio } from './studio/Studio';
import { useGame } from './store';
import type { BodyTag, WorldProject } from './types';
import { Warmup } from './Warmup';

const midX = (SHEET.minX + SHEET.maxX) / 2;
const midZ = (SHEET.minZ + SHEET.maxZ) / 2;
const halfX = (SHEET.maxX - SHEET.minX) / 2;
const halfZ = (SHEET.maxZ - SHEET.minZ) / 2;

const PLACES = { tables: Lab, products: Studio, robots: Bay };
const DISPLAYS = { tables: LAB_DISPLAYS, products: STUDIO_DISPLAYS, robots: BAY_DISPLAYS };

export function Scene({ projects }: { projects: WorldProject[] }) {
  // where the projects stand, so the player knows what is in reach
  const interactables = useMemo<Interactable[]>(
    () =>
      ZONES.flatMap((zone) => {
        const inZone = projects.filter((p) => p.pair === zone.id);
        return inZone.map((p, i) => {
          const [x, z] = DISPLAYS[zone.id][i] ?? zone.position;
          return {
            id: p.id,
            position: new Vector3(x, 0, z),
            enabled: () => useGame.getState().unlocked.has(zone.id),
          };
        });
      }),
    [projects],
  );

  // Before everything else. Without the -1 it would come last, because children
  // sign up before their parent, and all would move by the time of the frame before.
  useFrame((_, dt) => {
    tick(dt);
    tickCombat(time.dt);
    tickBuild(time.dt);
    tickEnding(time.dt);
  }, -1);

  return (
    <>
      <color attach="background" args={[COLORS.ground]} />
      <fog attach="fog" args={[COLORS.ground, 34, 82]} />
      <hemisphereLight args={['#bfe6ff', COLORS.ground, 0.9]} />
      <Sun />

      <Ground />
      <Hub />
      <Chessboard />
      <Pitch />
      <TitleBlock />

      {ZONES.map((zone) => {
        const inZone = projects.filter((p) => p.pair === zone.id);
        const Place = PLACES[zone.id];
        return <Place key={zone.id} zone={zone} projects={inZone} />;
      })}

      <Player interactables={interactables} />
      <Shots />
      <Effects />
      <Warmup />
    </>
  );
}

const SUN = new Vector3(9, 16, 7);
/** Half the width of the lit square around the player, and how many shadow pixels cover it. */
const LIT = 21;
const SHADOW_PIXELS = 2048;
const TEXEL = (LIT * 2) / SHADOW_PIXELS;
// the two directions across the light
const across = new Vector3(0, 1, 0).cross(SUN).normalize();
const upward = new Vector3().copy(SUN).normalize().cross(across);
const lit = new Vector3();

/**
 * The key light. It follows the player, so one shadow map covers what is in
 * view. It moves in whole shadow pixels, otherwise every edge would crawl.
 */
function Sun() {
  const light = useRef<DirectionalLight>(null);
  const wide = useRef(false);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    // from high above the shadows of the whole sheet are in view
    const far = mode.fly.k > 0.25;
    if (far !== wide.current) {
      wide.current = far;
      const half = far ? halfX + 6 : LIT;
      Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
      l.shadow.camera.far = far ? 260 : 64;
      l.shadow.camera.updateProjectionMatrix();
    }
    if (far) {
      l.target.position.set(midX, 0, midZ);
      l.target.updateMatrixWorld();
      l.position.set(midX, 0, midZ).addScaledVector(SUN, 6);
      return;
    }
    // further in the direction the camera looks
    const ahead = player.car ? 12 : 5;
    lit.set(
      pose.x + (player.car ? Math.sin(pose.yaw) * ahead : 0),
      0,
      pose.z + (player.car ? Math.cos(pose.yaw) * ahead : -ahead),
    );
    const a = lit.dot(across);
    const u = lit.dot(upward);
    lit.addScaledVector(across, Math.round(a / TEXEL) * TEXEL - a);
    lit.addScaledVector(upward, Math.round(u / TEXEL) * TEXEL - u);
    l.target.position.copy(lit);
    l.target.updateMatrixWorld();
    l.position.copy(lit).addScaledVector(SUN, 1.6);
  });
  return (
    <directionalLight
      ref={light}
      intensity={1.55}
      castShadow
      shadow-mapSize={[SHADOW_PIXELS, SHADOW_PIXELS]}
      shadow-bias={-0.0006}
      shadow-normalBias={0.03}
      shadow-camera-left={-LIT}
      shadow-camera-right={LIT}
      shadow-camera-top={LIT}
      shadow-camera-bottom={-LIT}
      shadow-camera-near={2}
      shadow-camera-far={64}
    />
  );
}

/** One square of the blueprint grid: six by six cells. */
function drawGrid() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.fillStyle = COLORS.ground;
  c.fillRect(0, 0, size, size);
  c.fillStyle = '#152c50';
  for (let i = 1; i < 6; i++) {
    const at = Math.round((i * size) / 6) - 2;
    c.fillRect(at, 0, 4, size);
    c.fillRect(0, at, size, 4);
  }
  c.fillStyle = '#24528a';
  c.fillRect(0, 0, 4, size);
  c.fillRect(size - 4, 0, 4, size);
  c.fillRect(0, 0, size, 4);
  c.fillRect(0, size - 4, size, 4);
  return canvas;
}

const SECTION = 6;

function Ground() {
  const tag = useMemo<BodyTag>(() => ({ kind: 'static' }), []);
  const gl = useThree((state) => state.gl);
  const grid = useMemo(() => {
    const texture = new CanvasTexture(drawGrid());
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set((halfX * 2) / SECTION, (halfZ * 2) / SECTION);
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return texture;
  }, [gl]);
  useEffect(() => () => grid.dispose(), [grid]);
  return (
    <>
      <RigidBody type="fixed" colliders={false} userData={tag}>
        <CuboidCollider
          args={[halfX, 0.5, halfZ]}
          position={[midX, -0.5, midZ]}
          collisionGroups={interactionGroups(FLOOR_LAYER)}
        />
        {/* invisible walls at the edge of the drawing sheet */}
        <CuboidCollider args={[halfX, 3, 0.5]} position={[midX, 3, SHEET.minZ]} />
        <CuboidCollider args={[halfX, 3, 0.5]} position={[midX, 3, SHEET.maxZ]} />
        <CuboidCollider args={[0.5, 3, halfZ]} position={[SHEET.minX, 3, midZ]} />
        <CuboidCollider args={[0.5, 3, halfZ]} position={[SHEET.maxX, 3, midZ]} />
      </RigidBody>
      {/* painted, not calculated per pixel, so the lines stay calm far away */}
      <Flat layer="sheet" at={[midX, midZ]}>
        <planeGeometry args={[halfX * 2, halfZ * 2]} />
        <meshBasicMaterial map={grid} {...ON_FLOOR} toneMapped={false} />
      </Flat>
      {/* catches shadows, invisible otherwise */}
      <Flat layer="shadow" at={[midX, midZ]} shadow>
        <planeGeometry args={[halfX * 2, halfZ * 2]} />
        <shadowMaterial {...ON_FLOOR} opacity={0.5} />
      </Flat>
      {/* sheet border */}
      {(
        [
          [midX, SHEET.minZ, halfX * 2, 0.14],
          [midX, SHEET.maxZ, halfX * 2, 0.14],
          [SHEET.minX, midZ, 0.14, halfZ * 2],
          [SHEET.maxX, midZ, 0.14, halfZ * 2],
        ] as const
      ).map(([x, z, w, h]) => (
        <Flat key={`${x} ${z}`} layer="paint" at={[x, z]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color={COLORS.cyan} {...ON_FLOOR} />
        </Flat>
      ))}
    </>
  );
}
