/** The scanner challenge as it stands in the hall: belt, people, the cubes they become, and the scale to shoot. */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MathUtils,
  Object3D,
  type Group,
  type InstancedMesh,
  type Mesh,
} from 'three';
import { STEPS } from '@/lib/cutoff';
import { foes, type Foe } from '../combat';
import { COLORS } from '../config';
import { Flat, LAYER, ON_FLOOR } from '../Floor';
import { FONT_DISPLAY, FONT_MONO } from '../fonts';
import { MovingPieces, Piece } from '../models';
import { player, time } from '../play';
import { Upright } from '../Upright';
import { STAGE } from './layout';
import {
  ARCH,
  belt,
  BELT_TOP,
  DECIDE,
  lies,
  PEOPLE,
  setCutoff,
  size,
  stepX,
  tickScan,
  useScan,
  type Verdict,
} from './scan';

const { clamp, damp, lerp, smoothstep } = MathUtils;
const dummy = new Object3D();

/** People as they are before the scanner, and what it found out. */
const LOOK: Record<Verdict | 'new', Color> = {
  new: new Color(1, 1, 1),
  found: new Color(1.9, 1.6, 0.95),
  missed: new Color(1.7, 0.32, 0.28),
  wasted: new Color(0.5, 0.95, 1.9),
  fine: new Color(0.42, 0.46, 0.55),
};
const CUBE_HIGH = new Color('#ffcf6b').multiplyScalar(1.15);
const CUBE_LOW = new Color('#2f6db3');
/** Before the call nobody knows what this one earns. */
const CUBE_OPEN = new Color('#c9d3e3');
export const RIVAL = '#ff8a7d';

const near = () => player.x < -24;
/** While nothing runs, a few people ride past anyway. */
const IDLE = 11;

function ride(i: number, o: Object3D) {
  const { stage } = useScan.getState();
  const r = belt.riders[i];
  let x = 99;
  let hop = 0;
  let turn = Math.PI / 2;
  if (stage === 'off') {
    if (i < IDLE) x = ((time.now * 1.3 + (i * 17.2) / IDLE) % 17.2) - 8.6;
  } else if (r) {
    x = r.x;
    const since = r.since - DECIDE;
    if (r.verdict === 'found') {
      hop = Math.abs(Math.sin(since * 9)) * 0.7 * Math.max(0, 1 - since / 1.6);
      turn = lerp(Math.PI / 2, 0, Math.min(1, since * 5));
    } else if (r.verdict === 'missed')
      turn = Math.PI / 2 + Math.sin(since * 22) * 0.3 * Math.max(0, 1 - since);
    else if (r.verdict === 'wasted') turn = lerp(Math.PI / 2, 0, Math.min(1, since * 5));
  }
  const shown = clamp((8.6 - Math.abs(x)) * 2.4, 0, 1);
  o.position.set(STAGE.x + x, BELT_TOP + hop + Math.abs(Math.sin(x * 3 + i)) * 0.05, STAGE.belt);
  o.rotation.set(0, turn, Math.sin(x * 3 + i) * 0.05);
  o.scale.setScalar(Math.max(0.0001, shown));
}

function tintRider(i: number, c: Color) {
  c.copy(LOOK[(useScan.getState().stage !== 'off' && belt.riders[i]?.verdict) || 'new']);
}

export function Scanner() {
  useFrame(() => tickScan(time.dt));
  return (
    <>
      <group position={[STAGE.x + ARCH, 0, STAGE.belt]}>
        <Piece name="scanner" drawn />
      </group>
      <Beam />
      <MovingPieces name="person" count={PEOPLE} place={ride} tint={tintRider} seen={near} />
      <Cubes />
      <Scale />
      <Notes />
    </>
  );
}

/** The light inside the arch, brighter for a moment at each scan. */
function Beam() {
  const ref = useRef<Mesh>(null);
  useFrame(() => {
    if (!ref.current) return;
    const last = belt.riders.reduce((a, r) => (r.scanned ? Math.min(a, r.since) : a), 9);
    ref.current.scale.x = 0.4 + Math.max(0, 1 - last / 0.25) * 1.3;
    ref.current.visible = near();
  });
  return (
    <mesh ref={ref} position={[STAGE.x + ARCH, 1.9, STAGE.belt]}>
      <boxGeometry args={[0.24, 1.95, 1.6]} />
      <meshBasicMaterial
        color={COLORS.cyan}
        transparent
        opacity={0.28}
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

const FLIGHT = 0.55;

/** Everyone who was scanned becomes a cube on the scale, grey until the call is made. */
function Cubes() {
  const ref = useRef<InstancedMesh>(null);
  const scale = useMemo(() => new Float32Array(PEOPLE), []);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = near();
    if (!mesh.visible) return;
    const s = 0.6 * size.k;
    const below = new Map<number, number>();
    for (let i = 0; i < PEOPLE; i++) {
      const r = belt.riders[i];
      const there = !!r && lies(r);
      // the ones that make room shrink away
      const full = (scale[i] = there ? 1 : damp(scale[i]!, 0, 9, time.dt));
      if (!r?.scanned || full < 0.01) {
        dummy.position.set(0, -5, 0);
        dummy.scale.setScalar(0.0001);
      } else {
        const place = below.get(r.step) ?? 0;
        if (there) below.set(r.step, place + 1);
        r.height = r.since < 0.1 ? place : damp(r.height, there ? place : r.height, 9, time.dt);
        const k = smoothstep(r.since / FLIGHT, 0, 1);
        dummy.position.set(
          lerp(STAGE.x + ARCH, stepX(r.step), k),
          lerp(2.1, (r.height + 0.5) * s, k) + Math.sin(k * Math.PI) * 1.6,
          lerp(STAGE.belt, STAGE.stacks, k),
        );
        dummy.rotation.set((1 - k) * 5, (1 - k) * 4, 0);
        // a little jump when the call is made
        const pop = r.verdict ? Math.max(0, 0.3 - (r.since - DECIDE)) : 0;
        dummy.scale.setScalar(s * 0.92 * full * (1 + pop));
        mesh.setColorAt(i, !r.verdict ? CUBE_OPEN : r.high ? CUBE_HIGH : CUBE_LOW);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  // the colours have to exist from the start, or the material is built twice
  useEffect(() => {
    for (let i = 0; i < PEOPLE; i++) ref.current?.setColorAt(i, CUBE_LOW);
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, PEOPLE]} frustumCulled={false} castShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.5} metalness={0.05} />
    </instancedMesh>
  );
}

/** 21 plates to shoot at. The light wall stands where the calls begin. */
function Scale() {
  const stage = useScan((s) => s.stage);
  const group = useRef<Group>(null);
  const wall = useRef<Group>(null);
  const called = useRef<Mesh>(null);
  const marker = useRef<Group>(null);
  const hits = useMemo(() => new Float32Array(STEPS).fill(9), []);
  const on = stage === 'brief' || stage === 'run';

  useEffect(() => {
    if (!on) return;
    const plates = Array.from({ length: STEPS }, (_, step): Foe => {
      return {
        x: stepX(step),
        z: STAGE.scale,
        y: 0.45,
        radius: 0.3 * size.k,
        alive: true,
        awake: false,
        group: 'scale',
        hit: () => {
          hits[step] = 0;
          setCutoff(step);
          return 'hit';
        },
      };
    });
    for (const p of plates) foes.add(p);
    return () => {
      for (const p of plates) foes.delete(p);
    };
  }, [on, hits]);

  useFrame(() => {
    const { cutoff } = useScan.getState();
    const g = group.current;
    if (!g || !wall.current || !called.current || !marker.current) return;
    g.visible = near();
    const edge = stepX(cutoff) - 0.35 * size.k;
    const x = damp(wall.current.position.x || edge, edge, 16, time.dt);
    wall.current.position.x = x;
    const end = stepX(STEPS - 1) + 0.35 * size.k;
    called.current.position.x = (x + end) / 2;
    called.current.scale.x = Math.max(0.001, end - x);
    marker.current.position.set(
      damp(marker.current.position.x || edge, stepX(cutoff), 16, time.dt),
      1.15 + Math.sin(time.now * 4) * 0.06,
      STAGE.scale,
    );
    marker.current.scale.setScalar(size.k);
  });

  const middle = (STAGE.stacks + STAGE.scale) / 2;
  const half = 7.35 * size.k;
  return (
    <group ref={group}>
      <MovingPieces
        name="target"
        count={STEPS}
        seen={near}
        place={(i, o) => {
          hits[i] = Math.min(9, hits[i]! + time.dt);
          const push = Math.max(0, 1 - hits[i]! / 0.3);
          o.position.set(stepX(i), 0, STAGE.scale - push * 0.12);
          o.rotation.set(-push * 0.5, 0, 0);
          o.scale.setScalar(size.k * 1.06);
        }}
      />
      <Flat layer="paint" at={[STAGE.x, middle]}>
        <planeGeometry args={[half * 2, 3]} />
        <meshBasicMaterial color="#0f2850" {...ON_FLOOR} />
      </Flat>
      <mesh
        ref={called}
        position={[STAGE.x, 0.02, middle]}
        rotation-x={-Math.PI / 2}
        renderOrder={LAYER.paintTop}
      >
        <planeGeometry args={[1, 3]} />
        <meshBasicMaterial color="#26558f" {...ON_FLOOR} />
      </mesh>
      <group ref={wall} position={[0, 1.3, middle]}>
        <mesh rotation-y={Math.PI / 2}>
          <planeGeometry args={[3, 2.6]} />
          <meshBasicMaterial
            color={COLORS.sand}
            transparent
            opacity={0.5}
            side={DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0, 1.45]}>
          <boxGeometry args={[0.07, 2.6, 0.07]} />
          <meshBasicMaterial color={COLORS.sand} toneMapped={false} />
        </mesh>
      </group>
      <group ref={marker}>
        <Piece name="marker" />
      </group>
      <ScaleText half={half} />
      <Sides on={stage !== 'off'} half={half} />
      <RivalLine />
    </group>
  );
}

/** What the scale measures. */
function ScaleText({ half }: { half: number }) {
  const text = (x: number, words: string, anchor: 'left' | 'right') => (
    <Text
      renderOrder={LAYER.text}
      font={FONT_MONO}
      position={[STAGE.x + x, 0.03, STAGE.scale + 0.62]}
      rotation-x={-Math.PI / 2}
      fontSize={size.k === 1 ? 0.36 : 0.3}
      color={COLORS.muted}
      anchorX={anchor}
      anchorY="top"
    >
      {words}
    </Text>
  );
  return (
    <>
      {text(-half, 'less likely to earn a lot', 'left')}
      {text(half, 'more likely', 'right')}
    </>
  );
}

/** The other bank's line, thinner and in its own colour. */
function RivalLine() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const { stage, round, rival } = useScan.getState();
    g.visible = stage !== 'off' && round > 0;
    const x = stepX(rival) - 0.35 * size.k;
    g.position.x = damp(g.position.x || x, x, 7, time.dt);
  });
  return (
    <group ref={ref} position={[0, 0, STAGE.stacks - 0.9]} visible={false}>
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[0.08, 1.5, 0.08]} />
        <meshBasicMaterial color={RIVAL} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.05, 1.6]}>
        <boxGeometry args={[0.08, 0.04, 3.2]} />
        <meshBasicMaterial color={RIVAL} toneMapped={false} />
      </mesh>
      <Upright position={[0, 1.75, 0]}>
        <Text
          font={FONT_MONO}
          fontSize={0.4}
          color={RIVAL}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.04}
          outlineColor={COLORS.ground}
        >
          other bank
        </Text>
      </Upright>
    </group>
  );
}

/** Which side of the line gets a call. It moves with the line. */
function Sides({ on, half }: { on: boolean; half: number }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const edge = stepX(useScan.getState().cutoff) - 0.35 * size.k;
    const room = half - 2.6;
    const x = clamp(edge, STAGE.x - room, STAGE.x + room - 0.6);
    ref.current.position.x = damp(ref.current.position.x || x, x, 16, time.dt);
  });
  if (!on) return null;
  const side = (words: string, x: number, anchor: 'left' | 'right', color: string) => (
    <Text
      renderOrder={LAYER.text}
      font={FONT_DISPLAY}
      position={[x, 0, 0]}
      rotation-x={-Math.PI / 2}
      fontSize={0.56}
      color={color}
      anchorX={anchor}
      anchorY="top"
    >
      {words}
    </Text>
  );
  return (
    <group ref={ref} position={[0, 0.03, STAGE.scale + 1.2]}>
      {side('no call', -0.2, 'right', COLORS.muted)}
      {side('gets a call', 0.2, 'left', COLORS.sand)}
    </group>
  );
}

const WORDS = {
  found: { words: '+5', size: 1, color: COLORS.sand },
  wasted: { words: '-1', size: 0.7, color: COLORS.cyan },
  missed: { words: 'missed', size: 0.7, color: '#ff8a7d' },
} as const;
const KINDS = ['found', 'wasted', 'missed'] as const;

/** What a call was worth, rising above the cube. */
function Notes() {
  const groups = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const used = { found: 0, missed: 0, wasted: 0 };
    for (const g of groups.current) if (g) g.visible = false;
    for (const n of belt.notes) {
      const slot = used[n.kind]++;
      const g = groups.current[KINDS.indexOf(n.kind) * 3 + slot];
      if (slot > 2 || !g) continue;
      g.visible = true;
      g.position.set(stepX(n.step) - 0.3, 1.5 + n.age * 1.2, STAGE.stacks + 0.4);
    }
  });
  return Array.from({ length: 9 }, (_, i) => {
    const look = WORDS[KINDS[Math.floor(i / 3)]!];
    return (
      <group
        key={i}
        visible={false}
        ref={(g) => {
          groups.current[i] = g;
        }}
      >
        <Upright>
          <Text
            font={FONT_DISPLAY}
            fontSize={look.size}
            color={look.color}
            anchorX="left"
            outlineWidth={0.04}
            outlineColor={COLORS.ground}
          >
            {look.words}
          </Text>
        </Upright>
      </group>
    );
  });
}
