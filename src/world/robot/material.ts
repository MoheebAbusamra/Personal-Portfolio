/**
 * The robot's paint. The model carries no colours of its own: every face points
 * at one of 16 texels, in the order of SLOTS in tools/robot/kit.py. One material
 * means one draw call per part, and new paint needs no new model.
 */
import {
  Color,
  DataTexture,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NearestFilter,
  PMREMGenerator,
  RGBADepthPacking,
  SRGBColorSpace,
  type Texture,
  type WebGLProgramParametersWithUniforms,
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

/**
 * Scenery starts as a drawing: dark faces and the worn edges as bright lines.
 * Around the middle of each zone everything within `reach` is solid. The three
 * entries are the Data Science Lab, the Product Studio and the Robotics Bay.
 */
export const drawing = {
  middle: { value: [-51, 2, 52, 2, 0, -25] },
  reach: { value: [0, 0, 0] },
};

const PLACE_VERTEX = /* glsl */ `
  vec4 drawnAt = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    drawnAt = instanceMatrix * drawnAt;
  #endif
  vDrawnAt = (modelMatrix * drawnAt).xyz;
`;

const SOLID = /* glsl */ `
  uniform vec2 drawnMiddle[3];
  uniform float drawnReach[3];
  varying vec3 vDrawnAt;
  /** Metres inside the solid part, negative where it is still a drawing. */
  float solidBy() {
    // the zones meet at these lines, see the layouts
    int zone = vDrawnAt.z < -16.0 ? 2 : vDrawnAt.x > 16.6 ? 1 : vDrawnAt.x < -16.6 ? 0 : 2;
    float ragged = sin(vDrawnAt.y * 2.7 + vDrawnAt.x * 1.9) * 0.4 + sin(vDrawnAt.z * 2.3) * 0.4;
    for (int i = 0; i < 3; i++) {
      if (i == zone) return drawnReach[i] - distance(vDrawnAt.xz, drawnMiddle[i]) + ragged;
    }
    return 1.0;
  }
`;

function draw(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.drawnMiddle = drawing.middle;
  shader.uniforms.drawnReach = drawing.reach;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vDrawnAt;')
    .replace('#include <project_vertex>', `#include <project_vertex>\n${PLACE_VERTEX}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${SOLID}`);
}

const drawn = new WeakMap<WebGLRenderer, MeshStandardMaterial>();

/** The same paint for everything that is a drawing until its zone is built. */
export function drawnPaintFor(gl: WebGLRenderer): MeshStandardMaterial {
  const known = drawn.get(gl);
  if (known) return known;
  const material = paintFor(gl).clone();
  material.onBeforeCompile = (shader) => {
    draw(shader);
    shader.uniforms.drawnFace = { value: new Color('#0c2347') };
    shader.uniforms.drawnLine = { value: new Color('#5cc8ff') };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'varying vec3 vDrawnAt;',
        'varying vec3 vDrawnAt;\nuniform vec3 drawnFace;\nuniform vec3 drawnLine;',
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float solid = solidBy();
        if (solid < 1.2) {
          float slot = floor(vMapUv.x * 16.0);
          // the uneven slots up to nine are worn edges, eleven and twelve are lights
          float line = slot < 10.0 ? mod(slot, 2.0) : slot > 10.5 && slot < 12.5 ? 0.55 : 0.0;
          vec3 up = inverseTransformDirection(normal, viewMatrix);
          vec3 face = drawnFace * (0.75 + 0.55 * up.y + 0.25 * up.x);
          vec3 sketch = mix(face, drawnLine * 0.8, line * 0.85);
          outgoingLight = mix(sketch, outgoingLight, step(0.0, solid));
          // the edge between the two glows
          outgoingLight += drawnLine * 2.2 * (1.0 - smoothstep(0.0, 1.2, abs(solid)));
        }
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => 'drawn';
  drawn.set(gl, material);
  return material;
}

/** A drawing throws no shadow. */
export const drawnShadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
drawnShadow.onBeforeCompile = (shader) => {
  draw(shader);
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    'if (solidBy() < 0.0) discard;\n#include <map_fragment>',
  );
};
drawnShadow.customProgramCacheKey = () => 'drawnShadow';
