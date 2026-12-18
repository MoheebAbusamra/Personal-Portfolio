import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, Grid, Text } from '@react-three/drei';
import { BallCollider, CuboidCollider, RigidBody } from '@react-three/rapier';
import { Vector3, type DirectionalLight } from 'three';
import { COLORS, ZONES } from './config';
import { isTouch } from './device';
import { Effects } from './Effects';
import { FONT_MONO } from './fonts';
import { Player, type Interactable } from './Player';
import { pose } from './save';
import { useGame } from './store';
import type { BodyTag, WorldProject } from './types';
import { gateAngle, pedestalSpot, Zone } from './Zone';

const BOUNDS = 48;

export function Scene({ projects }: { projects: WorldProject[] }) {
  const ready = useGame((s) => s.ready);
  useEffect(() => ready(), [ready]);

  // Pedestal positions, from the same function <Zone> uses, so the player knows what is in reach.
  const interactables = useMemo<Interactable[]>(
    () =>
      ZONES.flatMap((zone) => {
        const inZone = projects.filter((p) => p.pair === zone.id);
        return inZone.map((p, i) => {
          const [x, z] = pedestalSpot(zone, i, inZone.length);
          return {
            id: p.id,
            position: new Vector3(x, 0, z),
            enabled: () => useGame.getState().unlocked.has(zone.id),
          };
        });
      }),
    [projects],
  );

  return (
    <>
      <color attach="background" args={[COLORS.ground]} />
      <fog attach="fog" args={[COLORS.ground, 30, 75]} />
      <hemisphereLight args={['#bfe6ff', COLORS.ground, 0.9]} />
      <Sun />

      <Ground />
      <Hub />
      <Ball />

      {ZONES.map((zone, i) => (
        <Zone key={zone.id} zone={zone} index={i} projects={projects.filter((p) => p.pair === zone.id)} />
      ))}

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
        <CuboidCollider args={[BOUNDS, 0.5, BOUNDS]} position={[0, -0.5, 0]} />
        {/* invisible walls at the edge of the drawing sheet */}
        <CuboidCollider args={[BOUNDS, 3, 0.5]} position={[0, 3, -BOUNDS]} />
        <CuboidCollider args={[BOUNDS, 3, 0.5]} position={[0, 3, BOUNDS]} />
        <CuboidCollider args={[0.5, 3, BOUNDS]} position={[-BOUNDS, 3, 0]} />
        <CuboidCollider args={[0.5, 3, BOUNDS]} position={[BOUNDS, 3, 0]} />
      </RigidBody>
      <Grid
        position={[0, 0.005, 0]}
        args={[BOUNDS * 2, BOUNDS * 2]}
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
      <mesh position={[0, 0.012, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[BOUNDS * 2, BOUNDS * 2]} />
        <shadowMaterial transparent opacity={0.5} />
      </mesh>
      {/* sheet border */}
      <mesh position={[0, 0.01, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[BOUNDS * Math.SQRT2 - 0.1, BOUNDS * Math.SQRT2, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color={COLORS.cyan} />
      </mesh>
    </>
  );
}

/** Spawn pad with the controls drawn on the floor. */
function Hub() {
  return (
    <group>
      <mesh position={[0, 0.02, 4]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.3, 1.4, 48]} />
        <meshBasicMaterial color={COLORS.sand} />
      </mesh>
      <Text
        font={FONT_MONO}
        position={[0, 0.03, 7.4]}
        rotation-x={-Math.PI / 2}
        fontSize={isTouch() ? 0.36 : 0.42}
        color={COLORS.muted}
        anchorX="center"
        textAlign="center"
        lineHeight={1.6}
      >
        {isTouch()
          ? 'STICK move\nTAP to shoot\nROBOT button: car'
          : 'WASD move   SHIFT sprint   Q car\nMOUSE aim   CLICK or SPACE fire\nE open a project   ESC leave'}
      </Text>
      {/* direction markers toward each zone */}
      {ZONES.map((zone) => {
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
              {`${zone.name} >`}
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
