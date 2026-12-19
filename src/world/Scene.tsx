import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, Grid, Text } from '@react-three/drei';
import { BallCollider, CuboidCollider, RigidBody } from '@react-three/rapier';
import { Vector3, type DirectionalLight } from 'three';
import { Bay } from './bay/Bay';
import { DISPLAYS } from './bay/layout';
import { tickCombat } from './combat';
import { COLORS, SHEET, ZONES } from './config';
import { isTouch } from './device';
import { Effects } from './Effects';
import { FONT_MONO } from './fonts';
import { Player, type Interactable } from './Player';
import { tick, time } from './play';
import { pose } from './save';
import { useGame } from './store';
import type { BodyTag, WorldProject } from './types';
import { gateAngle, pedestalSpot, Zone } from './Zone';

const midX = (SHEET.minX + SHEET.maxX) / 2;
const midZ = (SHEET.minZ + SHEET.maxZ) / 2;
const halfX = (SHEET.maxX - SHEET.minX) / 2;
const halfZ = (SHEET.maxZ - SHEET.minZ) / 2;

export function Scene({ projects }: { projects: WorldProject[] }) {
  const ready = useGame((s) => s.ready);
  useEffect(() => ready(), [ready]);

  // Pedestal positions, from the same function <Zone> uses, so the player knows what is in reach.
  const interactables = useMemo<Interactable[]>(
    () =>
      ZONES.flatMap((zone) => {
        const inZone = projects.filter((p) => p.pair === zone.id);
        return inZone.map((p, i) => {
          const [x, z] = (zone.id === 'robots' && DISPLAYS[i]) || pedestalSpot(zone, i, inZone.length);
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

      {ZONES.map((zone, i) => {
        const inZone = projects.filter((p) => p.pair === zone.id);
        return zone.id === 'robots' ? (
          <Bay key={zone.id} zone={zone} projects={inZone} />
        ) : (
          <Zone key={zone.id} zone={zone} index={i} projects={inZone} />
        );
      })}

      <Player interactables={interactables} />
      <Effects />
    </>
  );
}

const SUN = new Vector3(9, 16, 7);

/** The key light. It follows the player, so one small shadow map stays sharp around them. */
function Sun() {
  const light = useRef<DirectionalLight>(null);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    l.target.position.set(pose.x, 0, pose.z);
    l.target.updateMatrixWorld();
    l.position.copy(l.target.position).add(SUN);
  });
  return (
    <directionalLight
      ref={light}
      intensity={1.55}
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-bias={-0.0006}
      shadow-normalBias={0.03}
      shadow-camera-left={-11}
      shadow-camera-right={11}
      shadow-camera-top={11}
      shadow-camera-bottom={-11}
      shadow-camera-near={2}
      shadow-camera-far={40}
    />
  );
}

function Ground() {
  const tag = useMemo<BodyTag>(() => ({ kind: 'static' }), []);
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
      <Grid
        position={[0, 0.005, 0]}
        args={[halfX * 2, halfZ * 2]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#1d3a66"
        sectionSize={6}
        sectionThickness={1}
        sectionColor="#2f6aa8"
        fadeDistance={70}
        fadeStrength={1.5}
        infiniteGrid
      />
      {/* catches shadows, invisible otherwise */}
      <mesh position={[midX, 0.02, midZ]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[halfX * 2, halfZ * 2]} />
        <shadowMaterial transparent opacity={0.5} />
      </mesh>
      {/* sheet border */}
      {(
        [
          [midX, SHEET.minZ, halfX * 2, 0.14],
          [midX, SHEET.maxZ, halfX * 2, 0.14],
          [SHEET.minX, midZ, 0.14, halfZ * 2],
          [SHEET.maxX, midZ, 0.14, halfZ * 2],
        ] as const
      ).map(([x, z, w, h]) => (
        <mesh key={`${x} ${z}`} position={[x, 0.01, z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color={COLORS.cyan} />
        </mesh>
      ))}
    </>
  );
}

/** Spawn pad with the controls drawn on the floor. */
function Hub() {
  return (
    <group>
      <mesh position={[0, 0.02, 3]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.3, 1.4, 48]} />
        <meshBasicMaterial color={COLORS.sand} />
      </mesh>
      <Text
        font={FONT_MONO}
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
          : 'WASD move   SHIFT dash   Q car\nCLICK shoot   HOLD strong shot\nE open a project   ESC leave'}
      </Text>
      {/* direction markers toward each zone */}
      {ZONES.filter((zone) => zone.id !== 'robots').map((zone) => {
        const a = gateAngle(zone.position) + Math.PI;
        const [x, z] = [Math.sin(a) * 6, Math.cos(a) * 6];
        return (
          <group key={zone.id} position={[x, 0.03, z]}>
            <Text
              font={FONT_MONO}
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
