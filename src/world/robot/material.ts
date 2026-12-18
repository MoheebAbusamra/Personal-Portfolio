/**
 * The robot's paint. The model carries no colours of its own: every face points
 * at one of 16 texels, in the order of SLOTS in tools/robot/kit.py. One material
 * means one draw call per part, and new paint needs no new model.
 */
import {
  DataTexture,
  MeshStandardMaterial,
  NearestFilter,
  PMREMGenerator,
  SRGBColorSpace,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** colour, metalness, roughness, glow (0 to 1). Pairs are a paint and its worn edge. */
type Paint = readonly [hex: string, metal: number, rough: number, glow?: number];

const SAND: readonly Paint[] = [
  ['#c2a469', 0.05, 0.55], // main
  ['#e6d3a4', 0.05, 0.55],
  ['#d0b67e', 0.05, 0.55], // panel
  ['#eddcb3', 0.05, 0.55],
  ['#1b3570', 0.15, 0.42], // trim
  ['#4a6cb8', 0.15, 0.42],
  ['#2b323d', 0.5, 0.5], // dark
  ['#566172', 0.5, 0.45],
  ['#76828f', 0.75, 0.4], // steel
  ['#a9b5c4', 0.75, 0.36],
  ['#1b1e24', 0, 0.85], // rubber
  ['#efe3c4', 0, 0.4], // lamp
  ['#8fdcff', 0, 0.4, 1], // glow
  ['#0c1a30', 0.2, 0.08], // glass
  ['#d81f1f', 0, 0.4, 0.7], // tail light
  ['#c4ccd6', 1, 0.2], // chrome
];

function strip(rgba: (paint: Paint) => [number, number, number]): DataTexture {
  const data = new Uint8Array(SAND.flatMap((p) => [...rgba(p), 255]));
  const texture = new DataTexture(data, SAND.length, 1);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

const channels = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

const made = new WeakMap<WebGLRenderer, MeshStandardMaterial>();

/** The one material that the robot, its rivals and the whole Robotics Bay share. */
export function paintFor(gl: WebGLRenderer): MeshStandardMaterial {
  const known = made.get(gl);
  if (known) return known;
  const material = createPaint(gl);
  made.set(gl, material);
  return material;
}

function createPaint(gl: WebGLRenderer): MeshStandardMaterial {
  const map = strip(([hex]) => channels(hex));
  map.colorSpace = SRGBColorSpace;
  // three reads roughness from green and metalness from blue
  const surface = strip(([, metal, rough]) => [0, Math.round(rough * 255), Math.round(metal * 255)]);
  const glow = strip(([hex, , , k = 0]) => {
    const [r, g, b] = channels(hex);
    return [r * k, g * k, b * k];
  });
  glow.colorSpace = SRGBColorSpace;

  // a soft studio for the metal and glass to reflect
  const pmrem = new PMREMGenerator(gl);
  const studio = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();

  return new MeshStandardMaterial({
    map,
    roughnessMap: surface,
    metalnessMap: surface,
    roughness: 1,
    metalness: 1,
    emissive: '#ffffff',
    emissiveMap: glow,
    emissiveIntensity: 1.6,
    envMap: studio.texture as Texture,
    envMapIntensity: 0.42,
    // baked creases, see occlusion() in tools/robot/build.py
    vertexColors: true,
  });
}
