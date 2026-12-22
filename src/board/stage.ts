/**
 * The 3D board: tiles, pieces, knight, route and camera. It knows how things
 * move and nothing about the rules. board.ts tells it what happens.
 */
import * as THREE from 'three';
import { makePaper } from './paper';
import { makeKnight, PIECES, type Idle, type Paints } from './pieces';
import type { PlaceId } from './places';
import { column, row, SIZE, SQUARES } from './tour';

const TOP = 0.07; // upper side of a tile
const RAISED = 0.22; // how far a tile with a piece stands out
const FOV = 32;
/** Camera angles over the board: low for the tour, high to read the signature. */
const LOW = 0.74;
const HIGH = 1.04;

const ease = (t: number) => 1 - (1 - t) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Tile {
  pivot: THREE.Group;
  top: THREE.MeshStandardMaterial;
  turned: boolean;
  base: number;
  lift: number;
  hover: number;
}

interface Piece {
  group: THREE.Group;
  idle: Idle | void;
  square: number;
  grow: number;
}

export interface StageOptions {
  host: HTMLElement;
  calm: boolean;
  pieces: readonly { id: PlaceId; square: number }[];
  name: string;
  role: string;
  /** The square under the pointer can be used now. */
  canUse: (square: number) => boolean;
  onPick: (square: number) => void;
  /** After every frame, to put labels where things are. */
  onFrame: () => void;
}

export interface Box {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type Stage = ReturnType<typeof makeStage>;

/** Throws when the browser can't do WebGL. */
export function makeStage(options: StageOptions) {
  const { host, calm } = options;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  host.append(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1b36');
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#dcebff', '#16305c', 2.1));
  const sun = new THREE.DirectionalLight('#fff3da', 2.4);
  sun.position.set(-5, 9, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0008;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  scene.add(sun);

  const paint = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
  const paints: Paints = {
    sand: paint('#e8d9b5', 0.45),
    cyan: paint('#5cc8ff', 0.45),
    navy: paint('#12305f'),
    ink: new THREE.MeshStandardMaterial({ color: '#dcebff', roughness: 0.4, flatShading: true }),
  };

  /* ---------- the frame, with the name on its front edge ---------- */
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9, 0.42, 9), paint('#0f2850'));
  frame.position.y = -0.36;
  frame.receiveShadow = true;
  frame.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(frame.geometry),
      new THREE.LineBasicMaterial({ color: '#5cc8ff', transparent: true, opacity: 0.55 }),
    ),
  );
  scene.add(frame);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 0.42),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
  );
  plate.position.set(0, -0.36, 4.506);
  scene.add(plate);
  const lettering = "700 74px 'IBM Plex Sans Condensed'";
  void document.fonts.load(lettering).finally(() => {
    const sheet = document.createElement('canvas');
    sheet.width = 2048;
    sheet.height = 96;
    const g = sheet.getContext('2d');
    if (!g) return;
    g.fillStyle = '#e8d9b5';
    g.textBaseline = 'middle';
    g.font = lettering;
    g.fillText(options.name, 26, 50);
    g.font = "500 52px 'IBM Plex Sans Condensed'";
    g.textAlign = 'right';
    g.fillText(options.role, 2022, 52);
    const map = new THREE.CanvasTexture(sheet);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    plate.material.map = map;
    plate.material.opacity = 1;
    plate.material.needsUpdate = true;
  });

  /* ---------- 64 tiles, each with its piece of the paper underneath ---------- */
  const paper = makePaper();
  const under = new THREE.MeshStandardMaterial({ map: paper.texture, roughness: 0.9 });
  const side = paint('#1b4380');
  const place = (square: number, y = TOP) => new THREE.Vector3(column(square) - 3.5, y, row(square) - 3.5);

  const tiles = Array.from({ length: SQUARES }, (_, square): Tile => {
    const c = column(square);
    const r = row(square);
    const geometry = new THREE.BoxGeometry(0.95, 0.14, 0.95);
    const at = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    // vertices 12 to 15 are the underside, which faces up once the tile has turned
    for (let v = 12; v < 16; v++) {
      uv.setXY(v, (c + at.getX(v) + 0.5) / SIZE, 1 - (r - at.getZ(v) + 0.5) / SIZE);
    }
    const top = paint((c + r) % 2 ? '#0f2850' : '#16386d');
    top.emissive.set('#5cc8ff');
    top.emissiveIntensity = 0;
    const mesh = new THREE.Mesh(geometry, [side, side, top, under, side, side]);
    mesh.receiveShadow = true;
    const pivot = new THREE.Group();
    pivot.position.copy(place(square, 0));
    pivot.add(mesh);
    scene.add(pivot);
    return { pivot, top, turned: false, base: 0, lift: 0, hover: 0 };
  });

  /* ---------- pieces, knight and route ---------- */
  const pieces = new Map<PlaceId, Piece>();
  for (const { id, square } of options.pieces) {
    if (id === 'chess') continue;
    const group = new THREE.Group();
    const idle = PIECES[id](group, paints);
    group.visible = false;
    group.position.copy(place(square));
    scene.add(group);
    pieces.set(id, { group, idle, square, grow: 0 });
  }

  const knight = makeKnight(paints);
  scene.add(knight);
  let knightOn = 0;

  const routePoints = new THREE.BufferAttribute(new Float32Array(SQUARES * 3), 3);
  const routeGeometry = new THREE.BufferGeometry();
  routeGeometry.setAttribute('position', routePoints);
  routeGeometry.setDrawRange(0, 0);
  const routePaint = new THREE.LineBasicMaterial({ color: '#e8d9b5', transparent: true, opacity: 0.9 });
  const route = new THREE.Line(routeGeometry, routePaint);
  route.frustumCulled = false;
  scene.add(route);
  let steps = 0;

  /* ---------- time ---------- */
  interface Tween {
    t: number;
    ms: number;
    update: (k: number) => void;
    done: () => void;
  }
  let tweens: Tween[] = [];
  /** Runs `update` from 0 to 1. Without motion it goes straight to the end. */
  const tween = (ms: number, update: (k: number) => void) =>
    new Promise<void>((done) => {
      if (calm) {
        update(1);
        done();
      } else tweens.push({ t: 0, ms, update, done });
    });

  /* ---------- camera ---------- */
  const view = { angle: LOW, distance: 1, x: 0, z: 0, lean: 0 };
  const goal = { ...view };
  let width = 0;
  let height = 0;
  let above = 0;
  let below = 0;

  function aim(): void {
    // far enough to fit the board in the room between the menu and the words
    const half = 2 * Math.tan((FOV * Math.PI) / 360);
    const room = Math.max(0.3, (height - above - below) / height);
    const fit = Math.max(10.4 / (half * (width / height)), 8.6 / (half * room)) + 1.7;
    const d = fit * view.distance;
    const flat = d * Math.cos(view.angle);
    camera.position.set(
      view.x + Math.sin(view.lean) * flat,
      Math.sin(view.angle) * d,
      view.z + Math.cos(view.lean) * flat,
    );
    camera.lookAt(view.x, 0, view.z);
  }

  const point = new THREE.Vector3();
  const screen = (x: number, y: number, z: number): [number, number] => {
    point.set(x, y, z).project(camera);
    return [(point.x * 0.5 + 0.5) * width, (-point.y * 0.5 + 0.5) * height];
  };

  /* ---------- pointer ---------- */
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const table = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1);
  let hovered = -1;
  const squareAt = (event: MouseEvent): number => {
    const box = canvas.getBoundingClientRect();
    mouse.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    ray.setFromCamera(mouse, camera);
    if (!ray.ray.intersectPlane(table, point)) return -1;
    const c = Math.floor(point.x + SIZE / 2);
    const r = Math.floor(point.z + SIZE / 2);
    return c < 0 || r < 0 || c >= SIZE || r >= SIZE ? -1 : r * SIZE + c;
  };
  canvas.addEventListener('pointermove', (event) => {
    hovered = event.pointerType === 'mouse' ? squareAt(event) : -1;
  });
  canvas.addEventListener('pointerleave', () => (hovered = -1));
  canvas.addEventListener('click', (event) => {
    const square = squareAt(event);
    if (square >= 0) options.onPick(square);
  });

  /* ---------- the loop, which rests while nobody can see it ---------- */
  let raf = 0;
  let last = 0;
  let clock = 0;
  let onScreen = true;
  let resting = false;

  function draw(now: number): void {
    raf = 0;
    if (!onScreen || resting || !width) return;
    const ms = Math.min(60, Math.max(0, now - last));
    last = now;
    if (!calm) clock += ms / 1000;

    const running = tweens;
    tweens = [];
    for (const it of running) {
      it.t += ms;
      const k = Math.min(1, it.t / it.ms);
      it.update(k);
      if (k < 1) tweens.push(it);
      else it.done();
    }

    const follow = calm ? 1 : 1 - Math.exp(-ms / 260);
    view.angle += (goal.angle - view.angle) * follow;
    view.distance += (goal.distance - view.distance) * follow;
    view.x += (goal.x - view.x) * follow;
    view.z += (goal.z - view.z) * follow;
    view.lean += (goal.lean - view.lean) * follow * 0.25;
    aim();

    const usable = hovered >= 0 && options.canUse(hovered);
    canvas.style.cursor = usable ? 'pointer' : '';
    tiles.forEach((tile, square) => {
      tile.hover += (Number(usable && square === hovered) - tile.hover) * Math.min(1, ms / 70);
      tile.pivot.position.y = tile.base + tile.lift + tile.hover * 0.16;
    });
    for (const piece of pieces.values()) {
      if (!piece.group.visible) continue;
      piece.group.position.y = TOP + tiles[piece.square]!.pivot.position.y;
      piece.group.scale.setScalar(Math.max(0.001, piece.grow));
      piece.idle?.(clock + piece.square);
    }
    renderer.render(scene, camera);
    options.onFrame();
    raf = requestAnimationFrame(draw);
  }
  const wake = () => {
    if (raf || !onScreen || resting || !width) return;
    last = performance.now();
    raf = requestAnimationFrame(draw);
  };
  const sight = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? false;
    wake();
  });
  sight.observe(host);

  return {
    tween,

    /** `top` and `bottom` are the parts of the view that the menu and the words cover. */
    resize(top: number, bottom: number): void {
      width = host.clientWidth;
      height = host.clientHeight;
      above = top;
      below = bottom;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.setViewOffset(width, height, 0, (below - above) / 2, width, height);
      wake();
    },

    /** Puts the knight down without a jump. */
    stand(square: number): void {
      knightOn = square;
      knight.position.copy(place(square));
    },

    async hop(to: number, ms: number): Promise<void> {
      const a = knight.position.clone();
      const b = place(to);
      const from = knight.rotation.y;
      // it faces where it goes, and turns the short way around
      const turn = Math.atan2(b.z - a.z, a.x - b.x) - from;
      const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
      knightOn = to;
      await tween(ms, (k) => {
        knight.position.set(lerp(a.x, b.x, k), TOP + Math.sin(k * Math.PI) * 1.05, lerp(a.z, b.z, k));
        knight.rotation.y = from + angle * Math.min(1, k * 1.8);
        const squash = k > 0.88 ? 1 - Math.sin(((k - 0.88) / 0.12) * Math.PI) * 0.16 : 1;
        knight.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      });
    },

    /** Adds a square to the route and turns its tile over. */
    land(square: number): void {
      const at = place(square, 0.11);
      routePoints.setXYZ(steps, at.x, at.y, at.z);
      routePoints.needsUpdate = true;
      routeGeometry.setDrawRange(0, ++steps);
      const tile = tiles[square]!;
      if (tile.turned) return;
      tile.turned = true;
      void tween(420, (k) => {
        tile.pivot.rotation.x = Math.PI * ease(k);
        tile.lift = Math.sin(k * Math.PI) * 0.45;
        tile.top.emissiveIntensity = 1 - k;
      });
    },

    showPiece(id: PlaceId): void {
      const piece = pieces.get(id);
      if (!piece || piece.group.visible) return;
      const tile = tiles[piece.square]!;
      piece.group.visible = true;
      void tween(520, (k) => {
        tile.base = RAISED * ease(k);
        piece.grow = k < 0.7 ? (k / 0.7) * 1.15 : lerp(1.15, 1, (k - 0.7) / 0.3);
      });
    },

    /** The camera rises, the route fades and the paper gets signed. */
    async finish(): Promise<void> {
      goal.angle = HIGH;
      goal.lean = 0;
      void tween(1200, (k) => (routePaint.opacity = lerp(0.9, 0, k)));
      await tween(700, () => undefined);
      await tween(1500, (k) => paper.sign(k));
    },

    toggleRoute(): void {
      routePaint.opacity = routePaint.opacity > 0.5 ? 0 : 1;
    },

    leanIn(): void {
      // a tall screen has no width to spare for a turned board
      goal.lean = width < height ? 0.12 : 0.35;
    },

    /** Back to 64 untouched tiles. */
    clear(): void {
      steps = 0;
      routeGeometry.setDrawRange(0, 0);
      routePaint.opacity = 0.9;
      goal.angle = LOW;
      goal.lean = 0;
      for (const tile of tiles) {
        if (!tile.turned) continue;
        tile.turned = false;
        const late = Math.random() * 0.4;
        void tween(700, (k) => {
          tile.pivot.rotation.x = Math.PI * (1 - ease(Math.max(0, (k - late) / (1 - late))));
        });
      }
      for (const piece of pieces.values()) {
        void tween(300, (k) => {
          piece.grow = 1 - k;
          tiles[piece.square]!.base = RAISED * (1 - k);
          if (k === 1) piece.group.visible = false;
        });
      }
      void tween(700, () => undefined).then(() => paper.sign(0));
    },

    /** Flies to a square, or back over the whole board. */
    lookAt(square: number | null): void {
      const at = square === null ? null : place(square);
      goal.x = at?.x ?? 0;
      goal.z = at?.z ?? 0;
      goal.distance = at ? 0.42 : 1;
    },

    /** Stops drawing while something covers the board. */
    rest(on: boolean): void {
      resting = on;
      wake();
    },

    get hovered() {
      return hovered;
    },
    get knightOn() {
      return knightOn;
    },

    /** A square's edges, in pixels from each side of the view. */
    boxOf(square: number): Box {
      const at = place(square);
      const [x1, y1] = screen(at.x - 0.5, 0.1, at.z - 0.5);
      const [x2, y2] = screen(at.x + 0.5, 0.1, at.z + 0.5);
      return {
        top: Math.max(0, Math.min(y1, y2)),
        right: Math.max(0, width - Math.max(x1, x2)),
        bottom: Math.max(0, height - Math.max(y1, y2)),
        left: Math.max(0, Math.min(x1, x2)),
      };
    },

    /** Where a label goes: the middle of a square, or this far from it in squares. */
    spot(square: number, dx = 0, dz = 0): [number, number] {
      const at = place(square);
      return screen(at.x + dx, 0.1, at.z + dz);
    },

    dispose(): void {
      cancelAnimationFrame(raf);
      sight.disconnect();
      onScreen = false;
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Line)) return;
        (object.geometry as THREE.BufferGeometry).dispose();
        for (const material of [object.material].flat() as THREE.Material[]) material.dispose();
      });
      paper.texture.dispose();
      plate.material.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
