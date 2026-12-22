/** The things that stand on the board, built from simple solids. One unit is one square. */
import * as THREE from 'three';
import type { PlaceId } from './places';

export interface Paints {
  sand: THREE.Material;
  cyan: THREE.Material;
  navy: THREE.Material;
  ink: THREE.Material;
}

/** Moves a piece a little, `t` in seconds. */
export type Idle = (t: number) => void;

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (top: number, bottom: number, h: number, sides = 24) =>
  new THREE.CylinderGeometry(top, bottom, h, sides);
const ball = (r: number) => new THREE.SphereGeometry(r, 24, 16);

function add(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  paint: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, paint);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Chess is missing here because the knight itself is the piece. */
export const PIECES: Record<Exclude<PlaceId, 'chess'>, (g: THREE.Group, p: Paints) => Idle | void> = {
  'factory-fleet'(g, p) {
    const robot = new THREE.Group();
    add(robot, tube(0.24, 0.27, 0.15), p.sand, 0, 0.13);
    add(robot, tube(0.1, 0.1, 0.09), p.navy, 0, 0.25);
    add(robot, box(0.2, 0.16, 0.2), p.cyan, 0, 0.37);
    g.add(robot);
    return (t) => {
      robot.position.x = Math.sin(t) * 0.12;
      robot.rotation.y = Math.sin(t * 0.7);
    };
  },
  'ppo-mujoco'(g, p) {
    const cart = new THREE.Group();
    const pole = new THREE.Group();
    add(cart, box(0.4, 0.15, 0.24), p.cyan, 0, 0.12);
    add(pole, tube(0.03, 0.03, 0.72, 10), p.sand, 0, 0.36);
    add(pole, ball(0.08), p.sand, 0, 0.74);
    pole.position.y = 0.2;
    cart.add(pole);
    g.add(cart);
    return (t) => {
      pole.rotation.z = Math.sin(t * 2.4) * 0.16;
      cart.position.x = -Math.sin(t * 2.4 + 0.5) * 0.12;
    };
  },
  'delivery-time'(g, p) {
    [0.12, 0.24, 0.44, 0.62].forEach((h, i) =>
      add(g, box(0.18, h, 0.42), i === 3 ? p.sand : p.cyan, -0.285 + i * 0.19, h / 2),
    );
  },
  'census-income'(g, p) {
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4;
      const away = 0.1 + (i % 4) * 0.08;
      add(
        g,
        tube(0.045, 0.06, 0.18, 10),
        i === 4 ? p.sand : p.ink,
        Math.cos(angle) * away,
        0.09,
        Math.sin(angle) * away,
      );
    }
  },
  officeours(g, p) {
    for (let i = 0; i < 4; i++) {
      const paint = i === 3 ? p.sand : p.cyan;
      const x = -0.32 + i * 0.21;
      const z = 0.1 - i * 0.06;
      add(g, tube(0.05, 0.09, 0.24, 14), paint, x, 0.12, z);
      add(g, ball(0.07), paint, x, 0.3, z);
    }
  },
  openbook(g, p) {
    add(g, box(0.4, 0.08, 0.2), p.cyan, 0, 0.04);
    add(g, tube(0.32, 0.32, 0.1, 32), p.sand, 0, 0.36).rotation.x = Math.PI / 2 - 0.35;
    const hand = new THREE.Group();
    hand.position.set(0, 0.38, 0.07);
    hand.rotation.x = -0.35;
    add(hand, box(0.04, 0.24, 0.02), p.navy, 0, 0.1);
    g.add(hand);
    return (t) => {
      hand.rotation.z = -t;
    };
  },
  'nael-studio'(g, p) {
    add(g, box(0.7, 0.04, 0.7), p.cyan, 0, 0.02);
    add(g, box(0.7, 0.5, 0.04), p.cyan, 0, 0.27, -0.33);
    add(g, box(0.04, 0.5, 0.7), p.navy, -0.33, 0.27);
    add(g, box(0.34, 0.12, 0.2), p.sand, 0.05, 0.1, -0.16);
    add(g, box(0.34, 0.14, 0.06), p.sand, 0.05, 0.2, -0.24);
  },
  football(g, p) {
    const football = add(g, new THREE.IcosahedronGeometry(0.25, 1), p.ink, 0, 0.26);
    return (t) => {
      football.position.y = 0.26 + Math.abs(Math.sin(t * 2.2)) * 0.25;
      football.rotation.set(t, t * 0.6, 0);
    };
  },
  experience(g, p) {
    [p.cyan, p.ink, p.sand].forEach((paint, i) => {
      add(g, box(0.56 - i * 0.08, 0.13, 0.4 - i * 0.05), paint, 0, 0.075 + i * 0.14).rotation.y = i * 0.25;
    });
  },
  contact(g, p) {
    const card = new THREE.Group();
    add(card, box(0.62, 0.39, 0.03), p.sand, 0, 0.36);
    add(card, box(0.15, 0.25, 0.035), p.navy, -0.18, 0.36, 0.002);
    add(card, box(0.24, 0.04, 0.035), p.navy, 0.1, 0.43, 0.002);
    add(card, box(0.2, 0.03, 0.035), p.cyan, 0.08, 0.34, 0.002);
    g.add(card);
    return (t) => {
      card.rotation.y = Math.sin(t * 0.8) * 0.5;
    };
  },
};

/** A cut-out horse head on a turned base. */
export function makeKnight(p: Paints): THREE.Group {
  const knight = new THREE.Group();

  const outline = new THREE.Shape();
  outline.moveTo(-0.2, 0);
  outline.bezierCurveTo(-0.24, 0.2, -0.05, 0.28, -0.06, 0.42);
  outline.lineTo(-0.2, 0.36);
  outline.bezierCurveTo(-0.3, 0.33, -0.34, 0.42, -0.27, 0.48);
  outline.lineTo(-0.1, 0.68);
  outline.lineTo(-0.08, 0.8);
  outline.lineTo(0.02, 0.71);
  outline.bezierCurveTo(0.24, 0.66, 0.3, 0.36, 0.2, 0);
  outline.closePath();
  const head = new THREE.ExtrudeGeometry(outline, {
    depth: 0.13,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.04,
    bevelSegments: 3,
    curveSegments: 14,
  });
  head.translate(0, 0, -0.065);
  add(knight, head, p.sand, 0, 0.2);
  for (const z of [-0.107, 0.107]) add(knight, ball(0.028), p.navy, -0.08, 0.79, z);

  const profile = [
    [0, 0],
    [0.32, 0],
    [0.32, 0.06],
    [0.26, 0.1],
    [0.28, 0.14],
    [0.2, 0.2],
    [0, 0.22],
  ] as const;
  add(
    knight,
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      36,
    ),
    p.sand,
  );
  return knight;
}
