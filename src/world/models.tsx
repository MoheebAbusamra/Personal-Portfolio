/** The pieces drawn in tools/zones, ready to place. They share the robot's paint. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Color, Matrix4, Object3D, type InstancedMesh, type Material, type Mesh } from 'three';
import { drawnPaintFor, drawnShadow, paintFor } from './robot/material';

/** Which file holds which piece. */
const BAY = [
  'crate',
  'shelf',
  'barrier',
  'ramp',
  'conveyor',
  'lamp',
  'wall',
  'gatePost',
  'gateBeam',
  'gateDoor',
  'armBase',
  'armLower',
  'armUpper',
  'armGrip',
  'rival',
  'rivalWheel',
  'collision',
  'nanCore',
  'nanShield',
  'nanShard',
  'overfit',
] as const;
const LAB = [
  'rack',
  'screen',
  'bench',
  'scanner',
  'person',
  'target',
  'marker',
  'drum',
  'outlier',
  'point',
  'nullBox',
  'leak',
  'drip',
] as const;
const STUDIO = [
  'desk',
  'chair',
  'phone',
  'board',
  'sofa',
  'plant',
  'slot',
  'kiosk',
  'bug',
  'bugLegsA',
  'bugLegsB',
  'runner',
  'noShow',
  'clockHand',
] as const;

const HUB = [
  'lightPawn',
  'lightRook',
  'lightKnight',
  'lightBishop',
  'lightQueen',
  'lightKing',
  'darkPawn',
  'darkRook',
  'darkKnight',
  'darkBishop',
  'darkQueen',
  'darkKing',
  'goal',
  'keeper',
  'football',
] as const;

export type PieceName = (typeof BAY | typeof LAB | typeof STUDIO | typeof HUB)[number];

const file = (zone: string) => `/models/${zone}.glb`;
const FILES = new Map<PieceName, string>([
  ...BAY.map((name) => [name, file('bay')] as const),
  ...LAB.map((name) => [name, file('lab')] as const),
  ...STUDIO.map((name) => [name, file('studio')] as const),
  ...HUB.map((name) => [name, file('hub')] as const),
]);

/** x, z, turn around the vertical axis, height, size. */
export type Place = readonly [x: number, z: number, yaw?: number, y?: number, scale?: number];

function useSource(name: PieceName) {
  const { nodes } = useGLTF(FILES.get(name)!, false, true);
  return nodes[name] as Mesh;
}

export function usePaint() {
  return paintFor(useThree((s) => s.gl));
}

const useDrawnPaint = () => drawnPaintFor(useThree((s) => s.gl));

/** One piece. `material` replaces the shared paint, for things that flash when hit. */
export function Piece({
  name,
  material,
  drawn = false,
}: {
  name: PieceName;
  material?: Material;
  /** Only a drawing until its zone is built. */
  drawn?: boolean;
}) {
  const source = useSource(name);
  const solid = usePaint();
  const sketch = useDrawnPaint();
  const paint = drawn ? sketch : solid;
  return (
    // the loader keeps each mesh's unpacking transform on its node
    <mesh
      geometry={source.geometry}
      material={material ?? paint}
      position={source.position}
      quaternion={source.quaternion}
      scale={source.scale}
      {...(drawn ? { customDepthMaterial: drawnShadow } : {})}
      castShadow
      receiveShadow
    />
  );
}

const color = new Color();
const dummy = new Object3D();
const matrix = new Matrix4();

/** Many of the same piece in one draw call. All of it is scenery, so a drawing until its zone is built. */
export function Pieces({ name, at }: { name: PieceName; at: readonly Place[] }) {
  const source = useSource(name);
  const paint = useDrawnPaint();
  const ref = useRef<InstancedMesh>(null);
  const unpack = useMemo(
    () => new Matrix4().compose(source.position, source.quaternion, source.scale),
    [source],
  );
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    at.forEach(([x, z, yaw = 0, y = 0, scale = 1], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, matrix.multiplyMatrices(dummy.matrix, unpack));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [at, unpack]);
  return (
    <instancedMesh
      key={at.length}
      ref={ref}
      args={[source.geometry, paint, at.length]}
      customDepthMaterial={drawnShadow}
      castShadow
      receiveShadow
    />
  );
}

/** The same, for pieces that move. `place` sets each one every frame. */
export function MovingPieces({
  name,
  count,
  place,
  tint,
  seen,
  drawn = false,
}: {
  name: PieceName;
  count: number;
  place: (i: number, object: Object3D) => void;
  /** A colour that changes for each one, on top of its paint. */
  tint?: (i: number, color: Color) => void;
  /** Nothing is drawn while this says no. */
  seen?: () => boolean;
  /** Only a drawing until its zone is built. */
  drawn?: boolean;
}) {
  const source = useSource(name);
  const solid = usePaint();
  const sketch = useDrawnPaint();
  const paint = drawn ? sketch : solid;
  const ref = useRef<InstancedMesh>(null);
  const unpack = useMemo(
    () => new Matrix4().compose(source.position, source.quaternion, source.scale),
    [source],
  );
  const tinted = tint !== undefined;
  useLayoutEffect(() => {
    // the colours have to exist from the start, or the material is built twice
    if (tinted) for (let i = 0; i < count; i++) ref.current?.setColorAt(i, color.setScalar(1));
  }, [tinted, count]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = seen?.() ?? true;
    if (!mesh.visible) return;
    for (let i = 0; i < count; i++) {
      place(i, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, matrix.multiplyMatrices(dummy.matrix, unpack));
      if (tint) {
        tint(i, color);
        mesh.setColorAt(i, color);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      args={[source.geometry, paint, count]}
      {...(drawn ? { customDepthMaterial: drawnShadow } : {})}
      frustumCulled={false}
      castShadow
    />
  );
}

for (const url of new Set(FILES.values())) useGLTF.preload(url, false, true);
