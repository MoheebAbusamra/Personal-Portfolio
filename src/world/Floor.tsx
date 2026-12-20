/**
 * Flat things on the floor. They all lie at the same height and are drawn in
 * the order of LAYER, without writing depth. So two layers can never fight for
 * the same pixel, which is what makes floors flicker when the camera moves.
 */
import type { ReactNode, Ref } from 'react';
import type { Mesh } from 'three';

export const LAYER = {
  sheet: -40,
  area: -39,
  light: -38,
  paint: -37,
  paintTop: -36,
  shadow: -35,
  marks: -34,
  text: -33,
  signal: -32,
} as const;

export const FLOOR_Y = 0.02;

/** For every material that lies on the floor. */
export const ON_FLOOR = { transparent: true, depthWrite: false } as const;

/** One flat mesh. Children are its geometry and its material. */
export function Flat({
  layer,
  at: [x, z],
  turn = 0,
  shadow = false,
  mesh,
  hidden = false,
  children,
}: {
  layer: keyof typeof LAYER;
  at: readonly [x: number, z: number];
  /** Turned on the floor, in radians. */
  turn?: number;
  shadow?: boolean;
  mesh?: Ref<Mesh>;
  /** Not there at first, whoever holds the mesh shows it. */
  hidden?: boolean;
  children: ReactNode;
}) {
  return (
    <mesh
      {...(mesh ? { ref: mesh } : {})}
      {...(hidden ? { visible: false } : {})}
      position={[x, FLOOR_Y, z]}
      rotation={[-Math.PI / 2, 0, turn]}
      renderOrder={LAYER[layer]}
      receiveShadow={shadow}
    >
      {children}
    </mesh>
  );
}
