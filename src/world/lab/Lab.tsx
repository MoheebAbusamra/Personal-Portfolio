/** The Data Science Lab: three problems in the yard, and a hall full of racks, screens and people on a belt. */
import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { COLORS, type ZoneConfig } from '../config';
import {
  ChallengePad,
  Gate,
  HallFloor,
  HallSign,
  LightPools,
  Solids,
  underLamps,
  wallsOf,
  type Solid,
} from '../hall';
import { Pieces } from '../models';
import { Pedestal } from '../Pedestal';
import { useGame } from '../store';
import type { WorldProject } from '../types';
import { LabFoes } from './Foes';
import {
  BARRIERS,
  BELTS,
  BENCHES,
  DISPLAYS,
  DRUMS,
  HALL,
  LAMPS,
  RACKS,
  SCAN_PAD,
  SCREENS,
  STAGE,
} from './layout';
import { Scanner } from './Scanner';
import { ARCH } from './scan';

const WALLS = wallsOf(HALL);

const SOLIDS: readonly Solid[] = [
  ...BARRIERS.map(([x, z, yaw = 0]): Solid => [x, z, 1.5, 0.34, 1.1, yaw]),
  ...DRUMS.map(([x, z]): Solid => [x, z, 0.42, 0.42, 1.1]),
  ...RACKS.map(([x, z]): Solid => [x, z, 0.5, 0.66, 2.6]),
  ...BENCHES.map(([x, z]): Solid => [x, z, 1.6, 0.6, 1.6]),
  ...LAMPS.map(([x, z]): Solid => [x, z, 0.3, 0.3, 3]),
  // the belt, and the arch over it
  [STAGE.x, STAGE.belt, 9, 0.6, 1],
  [STAGE.x + ARCH, STAGE.belt, 0.8, 1.3, 3],
];

const LIGHTS = [
  ...underLamps(LAMPS),
  [SCAN_PAD.x, SCAN_PAD.z, 11],
  [STAGE.x, STAGE.scale, 16],
  ...DISPLAYS.map(([x, z]) => [x, z, 7] as const),
] as const;

export function Lab({ zone, projects }: { zone: ZoneConfig; projects: WorldProject[] }) {
  const open = useGame((s) => s.unlocked.has(zone.id));
  return (
    <group>
      <HallFloor zone={zone.id} hall={HALL} yard={{ deep: 15, wide: 24 }} pad={SCAN_PAD} />
      <Pieces name="wall" at={WALLS} />
      <Pieces name="lamp" at={LAMPS} />
      <LightPools zone={zone.id} at={LIGHTS} />
      <Pieces name="barrier" at={BARRIERS} />
      <Pieces name="drum" at={DRUMS} />
      <Pieces name="rack" at={RACKS} />
      <Pieces name="bench" at={BENCHES} />
      <Pieces name="conveyor" at={BELTS} />
      <Pieces name="screen" at={SCREENS} />
      <Charts />
      <Solids hall={HALL} more={SOLIDS} />
      <Gate hall={HALL} open={open} name={zone.name} />
      <HallSign zone={zone} projects={projects} open={open} at={[-21.8, 1.4]} />

      {projects.map((project, i) => (
        <Pedestal
          key={project.id}
          project={project}
          position={DISPLAYS[i] ?? [-30, 0]}
          facing={0}
          open={open}
        />
      ))}
      <ChallengePad zone={zone} open={open} />

      <Scanner />
      <LabFoes />
    </group>
  );
}

const W = 512;
const H = 266;

/** What the three big screens show: two groups of points, a line through a cloud, and a tree. */
const DRAW: readonly ((c: CanvasRenderingContext2D) => void)[] = [
  (c) => {
    const cloud = (x: number, y: number, count: number, spread: number, color: string) => {
      c.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const a = i * 2.4;
        const r = spread * Math.sqrt(i / count);
        c.beginPath();
        c.arc(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r, 5, 0, 7);
        c.fill();
      }
    };
    cloud(170, 160, 60, 72, COLORS.cyan);
    cloud(370, 95, 22, 46, COLORS.sand);
    c.strokeStyle = COLORS.ink;
    c.setLineDash([12, 9]);
    c.beginPath();
    c.moveTo(250, 20);
    c.lineTo(345, 246);
    c.stroke();
  },
  (c) => {
    c.fillStyle = COLORS.cyan;
    for (let i = 0; i < 24; i++) {
      const h = 170 * Math.exp(-(((i - 7) / 4) ** 2)) + 4;
      c.fillRect(34 + i * 19, 226 - h, 14, h);
    }
    c.fillStyle = COLORS.sand;
    for (let i = 10; i < 24; i++) {
      const h = 62 * Math.exp(-(((i - 17) / 3) ** 2)) + 2;
      c.fillRect(34 + i * 19, 226 - h, 14, h);
    }
  },
  (c) => {
    c.fillStyle = COLORS.cyan;
    for (let i = 0; i < 70; i++) {
      const x = 40 + ((i * 73) % 430);
      const y = 222 - x * 0.38 + Math.sin(i * 12.9) * 34;
      c.beginPath();
      c.arc(x, y, 4.5, 0, 7);
      c.fill();
    }
    c.strokeStyle = COLORS.sand;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(36, 209);
    c.lineTo(476, 41);
    c.stroke();
  },
];

function Charts() {
  const textures = useMemo(
    () =>
      DRAW.map((draw) => {
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const c = canvas.getContext('2d')!;
        c.fillStyle = '#0a1a34';
        c.fillRect(0, 0, W, H);
        c.strokeStyle = '#1d3a68';
        c.lineWidth = 2;
        for (let y = 26; y < H; y += 40) {
          c.beginPath();
          c.moveTo(20, y);
          c.lineTo(W - 20, y);
          c.stroke();
        }
        c.lineWidth = 3;
        draw(c);
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        return texture;
      }),
    [],
  );
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);
  return SCREENS.map(([x, z], i) => (
    <mesh key={x} position={[x, 2.35, z + 0.13]}>
      <planeGeometry args={[4.9, 2.5]} />
      <meshBasicMaterial map={textures[i]!} toneMapped={false} />
    </mesh>
  ));
}
