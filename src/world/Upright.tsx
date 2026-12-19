import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Group } from 'three';

const spot = new Vector3();
const TOO_CLOSE = 5.5;

/**
 * Turns its text to the camera around the vertical axis only. drei's Billboard
 * with locked axes mirrors the text once the camera looks the other way.
 */
export function Upright({
  position = [0, 0, 0],
  children,
}: {
  position?: [number, number, number];
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  useFrame(({ camera }) => {
    if (!ref.current) return;
    ref.current.getWorldPosition(spot);
    // right in front of the camera it would only be in the way
    ref.current.visible = camera.position.distanceTo(spot) > TOO_CLOSE;
    ref.current.rotation.y = Math.atan2(camera.position.x - spot.x, camera.position.z - spot.z);
  });
  return (
    <group ref={ref} position={position}>
      {children}
    </group>
  );
}
