/** Everything the race puts on the floor: rails, shelves, walls, the rival with its distances, and the paths. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Line, Text } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineSegments,
  MathUtils,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  type Group,
  type Mesh,
} from 'three';
import { COLORS } from '../config';
import { Flat, LAYER, ON_FLOOR } from '../Floor';
import { FONT_DISPLAY } from '../fonts';
import { input } from '../input';
import { time } from '../play';
import type { BodyTag } from '../types';
import { COURSE, RAIL, SHELF, SHELVES, WALLS, type Box } from './course';
import { Piece, Pieces, type Place } from '../models';
import { ghost, placeWall, run, tickRace, useRace, wallAt } from './race';
import { RAYS, SIGHT } from './rival';

const { damp } = MathUtils;
const STATIC: BodyTag = { kind: 'static' };
const Q = Math.PI / 2;

const span = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + step * (i + 0.5));

const { halfX, halfZ, z: Z } = COURSE;
const SOUTH: Place[] = span(-halfX, halfX, (halfX * 2) / 14).map((x) => [x, Z + halfZ]);
const NORTH: Place[] = span(-halfX, halfX, (halfX * 2) / 14).map((x) => [x, Z - halfZ]);
const ENDS: Place[] = [-halfX, halfX].flatMap((x) =>
  span(-halfZ, halfZ, (halfZ * 2) / 7).map((z): Place => [x, Z + z, Q]),
);
const SHELF_PLACES: Place[] = SHELVES.map((s) => [s.x, s.z, s.yaw]);
const wallPlaces = (walls: readonly Box[]): Place[] =>
  walls.flatMap((w) =>
    [-1.5, 1.5].map((s): Place => [w.x + Math.cos(w.yaw) * s, w.z - Math.sin(w.yaw) * s, w.yaw]),
  );

/** Drives up out of the floor and back into it. Solid only while it is up. */
function Rising({ up, depth, children }: { up: boolean; depth: number; children: ReactNode }) {
  const group = useRef<Group>(null);
  const [there, setThere] = useState(up);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.position.y = damp(g.position.y, up ? 0 : -depth, up ? 5 : 7, time.dt);
    const visible = g.position.y > -depth + 0.05;
    g.visible = visible;
    if (visible !== there) setThere(visible);
  });
  return (
    <group ref={group} position-y={up ? 0 : -depth}>
      {children}
    </group>
  );
}

function Solid({ boxes, height }: { boxes: readonly Box[]; height: number }) {
  return (
    <RigidBody type="fixed" colliders={false} userData={STATIC}>
      {boxes.map((b, i) => (
        <CuboidCollider
          key={i}
          args={[b.hx, height / 2, b.hz]}
          position={[b.x, height / 2, b.z]}
          rotation={[0, b.yaw, 0]}
        />
      ))}
    </RigidBody>
  );
}

const RAILS: Box[] = [
  { x: 0, z: Z + halfZ, hx: halfX, hz: RAIL.hz, yaw: 0 },
  { x: -halfX, z: Z, hx: halfZ, hz: RAIL.hz, yaw: Q },
  { x: halfX, z: Z, hx: halfZ, hz: RAIL.hz, yaw: Q },
];

export function RaceFloor() {
  const stage = useRace((s) => s.stage);
  const round = useRace((s) => s.round);
  const walls = useRace((s) => s.walls);
  const racing = stage !== 'off';
  const shelves = racing && round === 1;

  useFrame(() => tickRace(time.dt));

  return (
    <>
      <CourseLines />
      {/* the rail in front of the machines always stands, the rest closes around a race */}
      <Pieces name="barrier" at={NORTH} />
      <Rising up={racing} depth={1.3}>
        <Pieces name="barrier" at={SOUTH} />
        <Pieces name="barrier" at={ENDS} />
      </Rising>
      <Solid boxes={[{ x: 0, z: Z - halfZ, hx: 24, hz: RAIL.hz, yaw: 0 }]} height={1.1} />
      {racing && <Solid boxes={RAILS} height={1.6} />}

      <Rising up={shelves} depth={3}>
        <Pieces name="shelf" at={SHELF_PLACES} />
      </Rising>
      {shelves && <Solid boxes={SHELVES.map((s) => ({ ...s, ...SHELF }))} height={2.6} />}

      {racing && round === 2 && walls.length > 0 && (
        <>
          <Pieces name="barrier" at={wallPlaces(walls)} />
          <Solid boxes={walls} height={1.6} />
        </>
      )}
      {stage === 'build' && walls.length < WALLS && <Ghost />}
      {racing && <RivalRobot />}
      {(stage === 'result' || stage === 'end') && <Paths key={round} />}
    </>
  );
}

/** Painted on the floor: the start, the lanes and the delivery point. */
function CourseLines() {
  return (
    <>
      {span(-3.6, 3.6, 0.72).flatMap((z, i) =>
        [0, 1].map((k) => (
          <Flat key={`${z} ${k}`} layer="paint" at={[COURSE.start + 1.5 + k * 0.72, Z + z]}>
            <planeGeometry args={[0.72, 0.72]} />
            <meshBasicMaterial color={(i + k) % 2 ? COLORS.sand : '#1a2f57'} {...ON_FLOOR} />
          </Flat>
        )),
      )}
      {span(COURSE.start + 5, COURSE.finish - 4, 2.9).map((x) => (
        <Flat key={x} layer="paint" at={[x, Z]}>
          <planeGeometry args={[1.5, 0.14]} />
          <meshBasicMaterial color="#35588f" {...ON_FLOOR} />
        </Flat>
      ))}
      <Flat layer="paint" at={[COURSE.finish, Z]}>
        <circleGeometry args={[COURSE.reach, 48]} />
        <meshBasicMaterial color="#1f4a86" {...ON_FLOOR} />
      </Flat>
      <Flat layer="paintTop" at={[COURSE.finish, Z]}>
        <ringGeometry args={[COURSE.reach - 0.22, COURSE.reach, 48]} />
        <meshBasicMaterial color={COLORS.sand} {...ON_FLOOR} toneMapped={false} />
      </Flat>
      <Text
        renderOrder={LAYER.text}
        font={FONT_DISPLAY}
        position={[COURSE.finish, 0.03, Z]}
        // read from behind the car, which arrives from the left
        rotation={[-Math.PI / 2, 0, -Math.PI / 2]}
        fontSize={0.7}
        color={COLORS.sand}
        anchorX="center"
        anchorY="middle"
      >
        DELIVER
      </Text>
    </>
  );
}

const ndc = new Vector2();
const raycaster = new Raycaster();
const floor = new Plane(new Vector3(0, 1, 0), 0);
const point = new Vector3();

/** The next wall, following the pointer until a click puts it down. */
function Ghost() {
  const camera = useThree((s) => s.camera);
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (input.pointer.active) {
      ndc.set(input.pointer.x, input.pointer.y);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(floor, point)) {
        ghost.x = point.x;
        ghost.z = point.z;
      }
    }
    const w = wallAt(ghost.x, ghost.z, ghost.yaw);
    ref.current?.position.set(w.x, Math.sin(time.now * 5) * 0.05 + 0.1, w.z);
    if (ref.current) ref.current.rotation.y = w.yaw;
    if (input.fireQueued) {
      input.fireQueued = false;
      input.firing = false;
      placeWall();
    }
  }, -1);
  return (
    <group ref={ref}>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[6, 1.1, 0.7]} />
        <meshBasicMaterial
          color={COLORS.cyan}
          transparent
          opacity={0.4}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

const WHEELS = [
  [-0.66, 0.62],
  [0.66, 0.62],
  [-0.66, -0.62],
  [0.66, -0.62],
] as const;

const CLEAR = new Color('#2f7fc4');
const TOUCHED = new Color('#ffe9b0');

/** The delivery robot, and in the rounds with walls the 24 distances it feels. */
function RivalRobot() {
  const group = useRef<Group>(null);
  const wheels = useRef<(Group | null)[]>([]);
  const roll = useRef(0);
  const shown = useRace((s) => s.round > 0 && (s.stage === 'run' || s.stage === 'countdown'));

  const lines = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(RAYS * 6), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(RAYS * 6), 3));
    return new LineSegments(geometry);
  }, []);
  useEffect(() => () => lines.geometry.dispose(), [lines]);
  const dots = useRef<(Mesh | null)[]>([]);

  useFrame(() => {
    const r = run.rival;
    const g = group.current;
    if (!g) return;
    g.position.set(r.x, 0, r.z);
    g.rotation.y = r.yaw;
    roll.current += ((r.speed * time.dt) / 0.3) * (run.robotTime === null ? 1 : 0);
    wheels.current.forEach((w) => {
      if (w) w.rotation.x = roll.current;
    });
    lines.visible = shown;
    const position = lines.geometry.attributes.position as BufferAttribute;
    const color = lines.geometry.attributes.color as BufferAttribute;
    for (let i = 0; i < RAYS; i++) {
      const a = r.yaw + (i / RAYS) * Math.PI * 2;
      const d = r.distances[i]!;
      const hit = d < SIGHT - 0.01;
      const x = r.x + Math.sin(a) * d;
      const z = r.z + Math.cos(a) * d;
      position.setXYZ(i * 2, r.x + Math.sin(a) * 0.5, 0.85, r.z + Math.cos(a) * 0.5);
      position.setXYZ(i * 2 + 1, x, 0.85, z);
      const c = hit ? TOUCHED : CLEAR;
      color.setXYZ(i * 2, CLEAR.r, CLEAR.g, CLEAR.b);
      color.setXYZ(i * 2 + 1, c.r, c.g, c.b);
      const dot = dots.current[i];
      if (dot) {
        dot.visible = shown && hit;
        dot.position.set(x, 0.85, z);
      }
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  });

  return (
    <>
      <group ref={group}>
        <Piece name="rival" />
        {WHEELS.map(([x, z], i) => (
          <group
            key={i}
            ref={(w) => {
              wheels.current[i] = w;
            }}
            position={[x, 0.3, z]}
          >
            <Piece name="rivalWheel" />
          </group>
        ))}
      </group>
      <primitive object={lines} frustumCulled={false}>
        <lineBasicMaterial vertexColors transparent opacity={0.9} toneMapped={false} />
      </primitive>
      {Array.from({ length: RAYS }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            dots.current[i] = m;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.13, 8, 6]} />
          <meshBasicMaterial color="#ffe9b0" toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/** Both ways through the hall, drawn from the start on. */
function Paths() {
  const you = useMemo(() => run.you.map(([x, z]) => new Vector3(x, 0.14, z)), []);
  const robot = useMemo(() => run.robot.map(([x, z]) => new Vector3(x, 0.12, z)), []);
  if (you.length < 2 || robot.length < 2) return null;
  return (
    <>
      <Line points={robot} color={COLORS.cyan} lineWidth={4} toneMapped={false} />
      <Line points={you} color={COLORS.sand} lineWidth={5} toneMapped={false} />
    </>
  );
}
