import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Edges, Text } from '@react-three/drei';
import { BallCollider, CuboidCollider, RigidBody } from '@react-three/rapier';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Vector3, type DirectionalLight } from 'three';
import { Bay } from './bay/Bay';
import { DISPLAYS as BAY_DISPLAYS } from './bay/layout';
import { tickCombat } from './combat';
import { COLORS, SHEET, ZONES } from './config';
import { isTouch } from './device';
import { Effects } from './Effects';
import { Flat, LAYER, ON_FLOOR } from './Floor';
import { FONT_MONO } from './fonts';
import { Lab } from './lab/Lab';
import { DISPLAYS as LAB_DISPLAYS } from './lab/layout';
import { Player, type Interactable } from './Player';
import { player, tick, time } from './play';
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

  // first in the scene, so everyone after it reads the same clock
  useFrame((_, dt) => {
    tick(dt);
    tickCombat(time.dt);
  });

  return (
    <>
      <color attach="background" args={[COLORS.ground]} />
      <fog attach="fog" args={[COLORS.ground, 34, 82]} />
      <hemisphereLight args={['#bfe6ff', COLORS.ground, 0.9]} />
      <Sun />

      <Ground />
      <Hub />
      <Ball />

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
  useFrame(() => {
    const l = light.current;
    if (!l) return;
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
        <CuboidCollider args={[halfX, 0.5, halfZ]} position={[midX, -0.5, midZ]} />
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

/** Spawn pad with the controls drawn on the floor. */
function Hub() {
  return (
    <group>
      <Flat layer="paint" at={[0, 3]}>
        <ringGeometry args={[1.3, 1.4, 48]} />
        <meshBasicMaterial color={COLORS.sand} {...ON_FLOOR} />
      </Flat>
      <Text
        font={FONT_MONO}
        renderOrder={LAYER.text}
        position={[0, 0.03, 5.2]}
        rotation-x={-Math.PI / 2}
        fontSize={isTouch() ? 0.36 : 0.42}
        color={COLORS.muted}
        anchorX="center"
        textAlign="center"
        lineHeight={1.6}
      >
        {isTouch()
          ? 'STICK move   TAP shoot\nHOLD strong shot\nROBOT button: car'
          : 'WASD move   SHIFT faster   Q car\nCLICK shoot   HOLD strong shot\nE open a project   ESC leave'}
      </Text>
      {/* direction markers toward each zone */}
      {ZONES.filter((zone) => zone.id !== 'robots').map((zone) => {
        const [x, z] = [Math.sign(zone.position[0]) * 5.4, 0];
        return (
          <group key={zone.id} position={[x, 0.03, z]}>
            <Text
              font={FONT_MONO}
              renderOrder={LAYER.text}
              rotation-x={-Math.PI / 2}
              fontSize={0.34}
              color={COLORS.cyan}
              anchorX="center"
            >
              {x < 0 ? `< ${zone.name}` : `${zone.name} >`}
            </Text>
          </group>
        );
      })}
    </group>
  );
}

/** A football the robot can push around the hub. */
function Ball() {
  const tag = useMemo<BodyTag>(() => ({ kind: 'ball' }), []);
  return (
    <RigidBody
      colliders={false}
      position={[3.5, 1, 1]}
      restitution={0.7}
      friction={0.6}
      linearDamping={0.4}
      angularDamping={0.4}
      userData={tag}
    >
      <BallCollider args={[0.4]} mass={0.45} />
      <mesh>
        <icosahedronGeometry args={[0.4, 1]} />
        <meshStandardMaterial color={COLORS.ink} roughness={0.5} flatShading />
        <Edges color={COLORS.ground} />
      </mesh>
    </RigidBody>
  );
}
