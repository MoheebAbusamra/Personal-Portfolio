/** The pieces drawn in tools/bay, ready to place. They share the robot's paint. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Matrix4, Object3D, type InstancedMesh, type Material, type Mesh } from 'three';
import { paintFor } from '../robot/material';

const MODEL = '/models/bay.glb';

export type PieceName =
  | 'crate'
  | 'shelf'
  | 'barrier'
  | 'ramp'
  | 'conveyor'
  | 'lamp'
  | 'wall'
  | 'gatePost'
  | 'gateBeam'
  | 'gateDoor'
  | 'armBase'
  | 'armLower'
  | 'armUpper'
  | 'armGrip'
  | 'rival'
  | 'rivalWheel'
  | 'collision'
  | 'nanCore'
  | 'nanShield'
  | 'nanShard'
  | 'overfit';

/** x, z, turn around the vertical axis, height, size. */
export type Place = readonly [x: number, z: number, yaw?: number, y?: number, scale?: number];

function useSource(name: PieceName) {
  const { nodes } = useGLTF(MODEL, false, true);
  return nodes[name] as Mesh;
}

export function usePaint() {
  return paintFor(useThree((s) => s.gl));
}

/** One piece. `material` replaces the shared paint, for things that flash when hit. */
export function Piece({ name, material }: { name: PieceName; material?: Material }) {
  const source = useSource(name);
  const paint = usePaint();
  return (
    // the loader keeps each mesh's unpacking transform on its node
    <mesh
      geometry={source.geometry}
      material={material ?? paint}
      position={source.position}
      quaternion={source.quaternion}
      scale={source.scale}
      castShadow
      receiveShadow
    />
  );
}

const dummy = new Object3D();
const matrix = new Matrix4();

/** Many of the same piece in one draw call. */
export function Pieces({ name, at }: { name: PieceName; at: readonly Place[] }) {
  const source = useSource(name);
  const paint = usePaint();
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
}: {
  name: PieceName;
  count: number;
  place: (i: number, object: Object3D) => void;
}) {
  const source = useSource(name);
  const paint = usePaint();
  const ref = useRef<InstancedMesh>(null);
  const unpack = useMemo(
    () => new Matrix4().compose(source.position, source.quaternion, source.scale),
    [source],
  );
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      place(i, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, matrix.multiplyMatrices(dummy.matrix, unpack));
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[source.geometry, paint, count]} frustumCulled={false} castShadow />;
}

useGLTF.preload(MODEL, false, true);
