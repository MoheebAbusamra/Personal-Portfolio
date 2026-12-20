/** The corner of the finished sheet, like on an engineering drawing: the signature, a name and a role. */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { CanvasTexture, SRGBColorSpace, type Group, type Mesh } from 'three';
import { SIGNATURE } from '@/components/ui/signature';
import { profile } from '@/data/site';
import { COLORS } from '../config';
import { scene } from '../ending';
import { Flat, LAYER, ON_FLOOR } from '../Floor';
import { FONT_DISPLAY, FONT_MONO } from '../fonts';
import { PAINT, spawnBurst } from '../fx';
import { useGame } from '../store';
import { TITLE } from './layout';

const [left, top, wide, high] = SIGNATURE.viewBox.split(' ').map(Number) as [number, number, number, number];
const WIDTH = 34;
const HEIGHT = (WIDTH * high) / wide;
const PEN = { x: TITLE.x - WIDTH / 2, z: TITLE.z - 4.6 };

function drawSignature() {
  const scale = 7;
  const canvas = document.createElement('canvas');
  canvas.width = wide * scale;
  canvas.height = high * scale;
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  c.translate(-left, -top);
  c.fillStyle = COLORS.sand;
  c.fill(new Path2D(SIGNATURE.d));
  return canvas;
}

export function TitleBlock() {
  const finished = useGame((s) => s.finished);
  const block = useRef<Group>(null);
  const ink = useRef<Mesh>(null);
  const map = useMemo(() => {
    const texture = new CanvasTexture(drawSignature());
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, []);
  useEffect(() => () => map.dispose(), [map]);

  useFrame(() => {
    if (block.current) block.current.visible = finished;
    if (!ink.current) return;
    // written from left to right: the plane grows together with its part of the picture
    const k = scene.written;
    ink.current.visible = k > 0.001;
    ink.current.scale.x = Math.max(k, 0.001);
    ink.current.position.x = PEN.x + (WIDTH * k) / 2;
    map.repeat.x = k;
    if (k > 0 && k < 1) {
      const at = { x: PEN.x + WIDTH * k, y: 0.4, z: PEN.z + Math.sin(k * 21) * HEIGHT * 0.3 };
      spawnBurst(at, 2, 3, { color: PAINT.sand, size: 0.55, life: 0.5, weight: 0.3 });
    }
  });

  const { x, z, halfX, halfZ } = TITLE;
  const line = (cx: number, cz: number, w: number, h: number) => (
    <Flat key={`${cx} ${cz}`} layer="paint" at={[cx, cz]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial color={COLORS.cyan} {...ON_FLOOR} />
    </Flat>
  );
  const text = (tx: number, tz: number, size: number, color: string, words: string, font = FONT_MONO) => (
    <Text
      renderOrder={LAYER.text}
      font={font}
      position={[tx, 0.05, tz]}
      rotation-x={-Math.PI / 2}
      fontSize={size}
      color={color}
      anchorX="left"
      anchorY="middle"
    >
      {words}
    </Text>
  );
  const row = z + halfZ - 9;
  return (
    <group ref={block}>
      <Flat layer="area" at={[x, z]}>
        <planeGeometry args={[halfX * 2, halfZ * 2]} />
        <meshBasicMaterial color="#0d2244" {...ON_FLOOR} />
      </Flat>
      {[
        line(x, z - halfZ, halfX * 2, 0.16),
        line(x, z + halfZ, halfX * 2, 0.16),
        line(x - halfX, z, 0.16, halfZ * 2),
        line(x + halfX, z, 0.16, halfZ * 2),
        line(x, row, halfX * 2, 0.16),
        line(x, row + 5.4, halfX * 2, 0.16),
        line(x + 5, row + 7.2, 0.16, 3.6),
      ]}
      <Flat layer="paintTop" at={[PEN.x, PEN.z]} mesh={ink}>
        <planeGeometry args={[WIDTH, HEIGHT]} />
        <meshBasicMaterial map={map} {...ON_FLOOR} toneMapped={false} />
      </Flat>
      {text(x - halfX + 1.4, row + 2.8, 3.3, COLORS.ink, profile.name.toUpperCase(), FONT_DISPLAY)}
      {text(x - halfX + 1.4, row + 7.3, 1.5, COLORS.cyan, profile.role)}
      {text(x + 6.2, row + 7.3, 1.5, COLORS.sand, 'built by you')}
    </group>
  );
}
