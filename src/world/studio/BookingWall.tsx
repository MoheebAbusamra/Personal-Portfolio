/** The booking wall: the slots to press, and the requests that stick or bounce off. */
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { Color, MathUtils, Object3D, type Group, type InstancedMesh, type Mesh } from 'three';
import { foes, type Foe } from '../combat';
import { COLORS } from '../config';
import { FONT_DISPLAY, FONT_MONO } from '../fonts';
import { Piece } from '../models';
import { player, time } from '../play';
import { Upright } from '../Upright';
import {
  CARDS,
  FACE,
  press,
  progress,
  show,
  slotX,
  SOON,
  timeOf,
  tickBooking,
  TIMES,
  useBooking,
  wall,
  type SlotState,
  type Who,
} from './booking';
import { KIOSKS, STAGE } from './layout';

const { damp } = MathUtils;
const dummy = new Object3D();
const CYAN = new Color(COLORS.cyan);
const GREY = new Color('#8fa0b8');
/** The requests of the visitor and of the two others. */
const PAPER: Record<Who, Color> = {
  you: new Color('#ffdf9a').multiplyScalar(1.3),
  red: new Color('#ff6f61'),
  blue: new Color('#4f9dff'),
};
/** The slots lean back, so the camera above can read them. */
const LEAN = -MathUtils.degToRad(14);
const near = () => player.x > 24;

const RED = '#ff8a7d';
const BLUE = '#8fc4ff';
const SAYS: Record<SlotState, readonly [words: string, color: string]> = {
  closed: ['closed', COLORS.muted],
  soon: ['opens...', COLORS.ink],
  open: ['book', COLORS.ink],
  saving: ['saving...', COLORS.cyan],
  double: ['2 students', RED],
  you: ['yours', COLORS.sand],
  red: ['red’s', RED],
  blue: ['blue’s', BLUE],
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
        hit: () => {
          press(i);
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
      <Name who="red" color={RED} />
      <Name who="blue" color={BLUE} />
    </>
  );
}

function Slot({ index }: { index: number }) {
  const group = useRef<Group>(null);
  const bar = useRef<Mesh>(null);
  const glow = useRef<Mesh>(null);
  const running = useBooking((s) => s.stage !== 'off');
  const state = useBooking((s) => (s.stage === 'off' ? 'open' : (s.slots[index] ?? 'closed')));
  const double = useBooking((s) => s.worth[index] === 2);
  // the first part is about the middle slot, the others wait in the dark
  const active = useBooking((s) => s.stage === 'off' || s.round > 0) || index === (show.count - 1) / 2;
  const rise = useRef(1);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const there = index < show.count && active;
    rise.current = damp(rise.current, there ? 1 : 0, 5, time.dt);
    const timer = wall.slots[index]!;
    const shake = running ? Math.max(0, 1 - timer.shake / 0.25) : 0;
    if (bar.current) {
      const done = state === 'soon' ? Math.min(1, timer.age / SOON) : state === 'saving' ? progress() : 0;
      bar.current.visible = done > 0;
      bar.current.scale.x = Math.max(0.001, done);
      bar.current.position.x = -0.9 + done * 0.9;
    }
    // an open slot lights up, brightest in the first moment
    if (glow.current) glow.current.visible = running && state === 'open';
    g.visible = near() && rise.current > 0.02;
    g.position.set(slotX(index), (rise.current - 1) * 3.4, STAGE.wall - shake * 0.12);
    g.rotation.x = -shake * 0.06;
  });
  const [words, color] = SAYS[state];
  const counts = double && (state === 'soon' || state === 'open');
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
          {timeOf(index)}
        </Text>
        <Text
          font={FONT_MONO}
          position={[0, -0.82, 0.23]}
          fontSize={0.32}
          color={color}
          anchorX="center"
          anchorY="middle"
        >
          {words}
        </Text>
        <mesh ref={glow} position={[0, -0.16, 0.2]} visible={false}>
          <planeGeometry args={[1.98, 1.66]} />
          <meshBasicMaterial color={counts ? '#b98a2e' : '#1f7fd1'} toneMapped={false} />
        </mesh>
        {counts && (
          <Text
            font={FONT_DISPLAY}
            position={[0, 0, 0.23]}
            fontSize={0.95}
            color={COLORS.sand}
            anchorX="center"
            anchorY="middle"
          >
            x2
          </Text>
        )}
        <mesh ref={bar} position={[0, -0.54, 0.23]} visible={false}>
          <planeGeometry args={[1.8, 0.12]} />
          <meshBasicMaterial color={COLORS.cyan} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Where the nth card sits on a slot, in the slot's own leaning plane. */
function seat(place: number, alone: boolean): [x: number, y: number] {
  return alone ? [0, 0] : [place === 0 ? -0.48 : 0.48, 0.1];
}

function Cards() {
  const ref = useRef<InstancedMesh>(null);
  useEffect(() => {
    // the colours have to exist from the start, or the material is built twice
    for (let i = 0; i < CARDS; i++) ref.current?.setColorAt(i, PAPER.you);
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
        const size = (alone ? 2.4 : 1.6) * (1 + Math.max(0, 0.4 - c.age) * 1.4);
        const lift = 0.2 + (c.state === 'saving' ? 0.25 + Math.sin(c.age * 24) * 0.05 : 0);
        dummy.position.set(
          slotX(c.slot) + sx,
          1.62 + sy * Math.cos(LEAN) - lift * Math.sin(LEAN),
          STAGE.wall + sy * Math.sin(LEAN) + lift * Math.cos(LEAN),
        );
        dummy.rotation.set(LEAN, 0, Math.sin(i * 7) * 0.08);
        dummy.scale.setScalar(size);
        mesh.setColorAt(i, c.state === 'saving' && c.who === 'you' ? CYAN : PAPER[c.who]);
      } else {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(c.age * 8 + i, c.age * 6, i);
        if (c.state === 'refused') dummy.scale.setScalar(Math.max(0.001, Math.min(1, (1.5 - c.age) * 2.5)));
        else dummy.scale.setScalar(1.6);
        mesh.setColorAt(i, c.state === 'fly' ? PAPER[c.who] : GREY);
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

/** Who sends from this side. */
function Name({ who, color }: { who: 'red' | 'blue'; color: string }) {
  const on = useBooking((s) => s.stage !== 'off');
  const [x, z] = KIOSKS[who === 'red' ? 0 : 1]!;
  if (!on) return null;
  return (
    <Upright position={[x + Math.sign(STAGE.x - x) * 1.1, 2.7, z]}>
      <Text font={FONT_DISPLAY} fontSize={0.62} color={color} anchorX="center" anchorY="middle">
        {who}
      </Text>
    </Upright>
  );
}
