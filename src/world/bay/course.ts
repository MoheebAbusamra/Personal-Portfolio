/**
 * The race course and what stands on it, as plain numbers. The delivery robot
 * thinks with these, the scene draws them and Rapier gets the same boxes, so
 * all three always agree. No three.js in here, which keeps it easy to test.
 */

/** A box on the floor, turned around the vertical axis like three.js does. */
export interface Box {
  x: number;
  z: number;
  /** Half sizes along its own x and z. */
  hx: number;
  hz: number;
  yaw: number;
}

export const COURSE = {
  start: -16.5,
  finish: 19,
  z: -40,
  halfX: 22,
  halfZ: 11,
  /** How close to the delivery point counts as delivered. */
  reach: 2.3,
  /** How far each racer starts from the middle line. */
  lane: 2.4,
};

export const RAIL = { hx: 1.5, hz: 0.38 };
export const SHELF = { hx: 2.1, hz: 0.55 };
/** The walls the visitor places in round three. Two barriers end to end. */
export const WALL = { hx: 3, hz: 0.38 };
export const WALLS = 3;

const QUARTER = Math.PI / 2;

/** Round two: rows of shelves across the way, open at the sides, then in the middle, then at the sides. */
const ROWS: readonly [x: number, z: readonly number[]][] = [
  [-10, [-2.1, 2.1]],
  [0, [-8.9, -4.7, 4.7, 8.9]],
  [10, [-2.1, 2.1]],
];

export const SHELVES: readonly Box[] = ROWS.flatMap(([x, zs]) =>
  zs.map((z) => ({ x, z: COURSE.z + z, ...SHELF, yaw: QUARTER })),
);

/** What closes the course on all sides. */
const EDGES: readonly Box[] = [
  { x: 0, z: COURSE.z - COURSE.halfZ, hx: COURSE.halfX, hz: RAIL.hz, yaw: 0 },
  { x: 0, z: COURSE.z + COURSE.halfZ, hx: COURSE.halfX, hz: RAIL.hz, yaw: 0 },
  { x: -COURSE.halfX, z: COURSE.z, hx: COURSE.halfZ, hz: RAIL.hz, yaw: QUARTER },
  { x: COURSE.halfX, z: COURSE.z, hx: COURSE.halfZ, hz: RAIL.hz, yaw: QUARTER },
];

/** Everything solid in a round. */
export function boxesFor(round: number, placed: readonly Box[]): Box[] {
  return [...EDGES, ...(round === 1 ? SHELVES : []), ...(round === 2 ? placed : [])];
}

/** Into the box's own axes. */
function local(box: Box, x: number, z: number): [number, number] {
  const c = Math.cos(box.yaw);
  const s = Math.sin(box.yaw);
  return [x * c - z * s, x * s + z * c];
}

/** Distance from a point along a direction to the first box, or `max`. */
export function rayDistance(
  boxes: readonly Box[],
  x: number,
  z: number,
  dx: number,
  dz: number,
  max: number,
): number {
  let best = max;
  for (const box of boxes) {
    const [ox, oz] = local(box, x - box.x, z - box.z);
    const [vx, vz] = local(box, dx, dz);
    let near = 0;
    let far = best;
    for (const [o, v, h] of [
      [ox, vx, box.hx],
      [oz, vz, box.hz],
    ] as const) {
      if (Math.abs(v) < 1e-9) {
        if (Math.abs(o) > h) far = -1;
        continue;
      }
      const a = (-h - o) / v;
      const b = (h - o) / v;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near <= far) best = Math.min(best, near);
  }
  return best;
}

/** Moves a circle out of the boxes it touches. */
export function pushOut(boxes: readonly Box[], x: number, z: number, radius: number): [number, number] {
  for (const box of boxes) {
    const [ox, oz] = local(box, x - box.x, z - box.z);
    const cx = Math.max(-box.hx, Math.min(box.hx, ox));
    const cz = Math.max(-box.hz, Math.min(box.hz, oz));
    const gap = Math.hypot(ox - cx, oz - cz);
    if (gap >= radius || gap < 1e-9) continue;
    const k = (radius - gap) / gap;
    const mx = (ox - cx) * k;
    const mz = (oz - cz) * k;
    const c = Math.cos(box.yaw);
    const s = Math.sin(box.yaw);
    x += mx * c + mz * s;
    z += -mx * s + mz * c;
  }
  return [x, z];
}

const CELL = 0.5;

/** Whether something this wide can still get from the start to the delivery point. */
export function passable(boxes: readonly Box[], radius: number): boolean {
  const cols = Math.round((COURSE.halfX * 2) / CELL);
  const rows = Math.round((COURSE.halfZ * 2) / CELL);
  const seen = new Uint8Array(cols * rows);
  const at = (c: number, r: number): [number, number] => [
    -COURSE.halfX + (c + 0.5) * CELL,
    COURSE.z - COURSE.halfZ + (r + 0.5) * CELL,
  ];
  const free = (c: number, r: number) => {
    const [x, z] = at(c, r);
    const [px, pz] = pushOut(boxes, x, z, radius);
    return px === x && pz === z && !boxes.some((b) => inside(b, x, z));
  };
  const queue = [Math.round((COURSE.start + COURSE.halfX) / CELL) + Math.floor(rows / 2) * cols];
  seen[queue[0]!] = 1;
  while (queue.length > 0) {
    const cell = queue.pop()!;
    const c = cell % cols;
    const r = (cell - c) / cols;
    if (at(c, r)[0] >= COURSE.finish) return true;
    for (const [nc, nr] of [
      [c + 1, r],
      [c - 1, r],
      [c, r + 1],
      [c, r - 1],
    ] as const) {
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const next = nr * cols + nc;
      if (seen[next] || !free(nc, nr)) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return false;
}

function inside(box: Box, x: number, z: number) {
  const [ox, oz] = local(box, x - box.x, z - box.z);
  return Math.abs(ox) < box.hx && Math.abs(oz) < box.hz;
}
