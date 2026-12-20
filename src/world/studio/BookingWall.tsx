/** The booking wall: time slots to shoot at, and the requests that stick or bounce off. */
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { Color, MathUtils, Object3D, type Group, type InstancedMesh } from 'three';
import { foes, type Foe } from '../combat';
import { COLORS } from '../config';
import { FONT_DISPLAY, FONT_MONO } from '../fonts';
import { Piece } from '../models';
import { player, time } from '../play';
import {
  CARDS,
  FACE,
  inPlay,
  request,
  show,
  slotX,
  tickBooking,
  TIMES,
  useBooking,
  wall,
  type SlotState,
} from './booking';
import { STAGE } from './layout';

const { damp } = MathUtils;
const dummy = new Object3D();
const SAND = new Color('#ffdf9a').multiplyScalar(1.3);
const CYAN = new Color(COLORS.cyan);
const RED = new Color('#ff6f61');
const GREY = new Color('#8fa0b8');
/** The slots lean back, so the camera above can read them. */
const LEAN = -MathUtils.degToRad(14);
const near = () => player.x > 24;

const SAYS: Record<SlotState, readonly [words: string, color: string]> = {
  free: ['free', COLORS.cyan],
  saving: ['looks free', COLORS.cyan],
  booked: ['booked', COLORS.sand],
  double: ['double booked', '#ff8a7d'],
};

export function BookingWall() {
  const stage = useBooking((s) => s.stage);
  const on = stage === 'brief' || stage === 'run';
  useFrame(() => tickBooking(time.dt));

  useEffect(() => {
    if (!on) return;
    const slots = Array.from({ length: show.count }, (_, i): Foe => {
      return {
        x: slotX(i),
        z: STAGE.wall + 0.2,
        y: FACE.y,
        radius: 1.15,
        alive: true,
        awake: false,
        group: 'wall',
        hit: (hit) => {
          request(i, hit.kind === 'quick' ? 1 : 5);
          return 'hit';
        },
      };
    });
    for (const s of slots) foes.add(s);
    return () => {
      for (const s of slots) foes.delete(s);
    };
  }, [on]);

  return (
    <>
      {TIMES.map((_, i) => (
        <Slot key={i} index={i} />
      ))}
      <Cards />
    </>
  );
}

function Slot({ index }: { index: number }) {
  const group = useRef<Group>(null);
  const running = useBooking((s) => s.stage !== 'off');
  const state = useBooking((s) => s.slots[index]) ?? 'free';
  // round one is about the middle slot, the others wait in the dark
  const active = useBooking((s) => s.stage === 'off' || s.round > 0) || inPlay(index);
  const rise = useRef(1);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const there = index < show.count && (!running || active);
    rise.current = damp(rise.current, there ? 1 : 0, 5, time.dt);
    const hit = wall.shake[index] ?? 9;
    const shake = running ? Math.max(0, 1 - hit / 0.25) : 0;
    g.visible = near() && rise.current > 0.02;
    g.position.set(slotX(index), (rise.current - 1) * 3.4, STAGE.wall - shake * 0.12);
    g.rotation.x = -shake * 0.06;
  });
  const [words, color] = SAYS[state];
  return (
    <group ref={group}>
      <Piece name="slot" />
      <group position={[0, 1.62, 0]} rotation-x={LEAN}>
        <Text
          font={FONT_DISPLAY}
          position={[0, 0.94, 0.17]}
          fontSize={0.36}
          color={COLORS.ink}
          anchorX="center"
          anchorY="middle"
        >
          {TIMES[index]}
        </Text>
        <Text
          font={FONT_MONO}
          position={[0, -0.94, 0.17]}
          fontSize={0.27}
          color={color}
          anchorX="center"
          anchorY="middle"
        >
          {words}
        </Text>
      </group>
    </group>
  );
}

/** Where the nth card sits on a slot, in the slot's own leaning plane. */
function seat(place: number, alone: boolean): [x: number, y: number] {
  if (alone) return [0, -0.2];
  return [((place % 3) - 1) * 0.6, 0.28 - Math.floor(place / 3) * 0.42];
}

function Cards() {
  const ref = useRef<InstancedMesh>(null);
  useEffect(() => {
    // the colours have to exist from the start, or the material is built twice
    for (let i = 0; i < CARDS; i++) ref.current?.setColorAt(i, SAND);
  }, []);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = near() && useBooking.getState().stage !== 'off';
    if (!mesh.visible) return;
    const { round } = useBooking.getState();
    wall.cards.forEach((c, i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      if (c.state === 'none') dummy.scale.setScalar(0.0001);
      else if (c.state === 'stuck' || c.state === 'saving') {
        const alone = round > 0;
        const [sx, sy] = seat(c.place, alone);
        const size = (alone ? 1.9 : 1) * (1 + Math.max(0, 0.4 - c.age) * 1.4);
        const lift = 0.2 + (c.state === 'saving' ? 0.25 + Math.sin(c.age * 24) * 0.05 : 0);
        dummy.position.set(
          slotX(c.slot) + sx,
          1.62 + sy * Math.cos(LEAN) - lift * Math.sin(LEAN),
          STAGE.wall + sy * Math.sin(LEAN) + lift * Math.cos(LEAN),
        );
        dummy.rotation.set(LEAN, 0, Math.sin(i * 7) * 0.08);
        dummy.scale.setScalar(size);
        mesh.setColorAt(i, c.state === 'saving' ? CYAN : c.place > 0 ? RED : SAND);
      } else {
        dummy.position.set(c.x, c.y, c.z);
        if (c.state === 'fly') dummy.rotation.set(c.age * 9, 0, c.age * 4);
        else {
          dummy.rotation.set(c.age * 8 + i, c.age * 6, i);
          dummy.scale.setScalar(Math.max(0.001, Math.min(1, (1.5 - c.age) * 2.5)));
        }
        mesh.setColorAt(i, c.state === 'fly' ? CYAN : GREY);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, CARDS]} frustumCulled={false} castShadow>
      <boxGeometry args={[0.52, 0.34, 0.05]} />
      <meshStandardMaterial roughness={0.5} metalness={0.05} />
    </instancedMesh>
  );
}
