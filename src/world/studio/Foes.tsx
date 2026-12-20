/**
 * The three problems in front of the Product Studio. Each one acts out its name.
 *
 * Bug splits in two when it is hit carelessly, a strong shot ends it cleanly.
 * Race Condition is two at once, and both have to be down at the same time.
 * No-show appears where it was booked, waits a little and is gone.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, type Group, type Mesh, type Object3D } from 'three';
import { foes, hurtPlayer, setTip, type Foe } from '../combat';
import { COLORS } from '../config';
import { LAYER } from '../Floor';
import { explode, PAINT, spawnBurst, spawnRing } from '../fx';
import { MovingPieces, Piece } from '../models';
import { kick, player, time, wrapAngle } from '../play';
import {
  angleTo,
  distanceTo,
  keepIn,
  Label,
  Problems,
  useBody,
  volley,
  type Body,
  type ProblemProps,
} from '../problem';
import { sound } from '../sound';
import { HOMES, YARD } from './layout';

const { clamp, damp, lerp } = MathUtils;

export const StudioFoes = () => (
  <Problems zone="products" list={[Bug, RaceCondition, NoShow]} homes={HOMES} />
);

// ---------- Bug ----------

/** Big, middle, small: how large, how fast, and how many quick hits until it splits or ends. */
const SIZES = [
  { scale: 1.15, radius: 1.15, speed: 2.3, quick: 4 },
  { scale: 0.78, radius: 0.82, speed: 2.9, quick: 3 },
  { scale: 0.52, radius: 0.62, speed: 3.4, quick: 2 },
] as const;
/** One big bug becomes four small ones at worst. */
const BUGS = 4;
/** What is left of the problem, in small bugs. */
const WORTH = [4, 2, 1] as const;

interface Beetle extends Foe {
  size: 0 | 1 | 2;
  hits: number;
  strong: number;
  yaw: number;
  back: number;
  sinceHit: number;
  pushX: number;
  pushZ: number;
  walked: number;
}

function Bug({ id, home }: ProblemProps) {
  // one body for the wake-up, the label and the end, the beetles do the rest
  const { body, damage, live } = useBody(id, home, { radius: 0.01, hp: 4, y: -9 });
  const note = useRef({ text: '' });
  const beetles = useMemo(
    () =>
      Array.from({ length: BUGS }, (_, i): Beetle => {
        const b: Beetle = {
          x: home[0],
          z: home[1],
          y: 0.7,
          radius: SIZES[0].radius,
          alive: i === 0,
          awake: false,
          group: id,
          size: 0,
          hits: 0,
          strong: 0,
          yaw: Math.PI / 2,
          back: 0,
          sinceHit: 9,
          pushX: 0,
          pushZ: 0,
          walked: 0,
          hit: () => 'hit',
        };
        return b;
      }),
    // they live and end with the problem
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const end = (b: Beetle) => {
    b.alive = false;
    explode(b, SIZES[b.size].scale * 0.8);
    sound.explode();
    kick(0.3);
    damage(WORTH[b.size]);
  };

  const split = (b: Beetle, dx: number, dz: number) => {
    const other = beetles.find((o) => !o.alive);
    if (!other || b.size === 2) return end(b);
    b.size = (b.size + 1) as 1 | 2;
    Object.assign(b, { hits: 0, strong: 0, back: 0.5, radius: SIZES[b.size].radius });
    Object.assign(other, { ...b, hit: other.hit, x: b.x, z: b.z });
    // to both sides of the shot
    for (const [o, s] of [
      [b, 1],
      [other, -1],
    ] as const) {
      o.pushX = dz * s * 7;
      o.pushZ = -dx * s * 7;
      o.yaw = Math.atan2(o.pushX, o.pushZ);
    }
    spawnBurst({ ...b, y: 0.8 }, 18, 5, { color: PAINT.sand, size: 0.15, life: 0.6 });
    spawnRing(b.x, b.z, 2.4, 0.35);
    sound.pop();
    setTip('It split. Hold the trigger: a strong shot ends a bug without splitting it.');
  };

  for (const b of beetles) {
    b.hit = (hit) => {
      body.awake = true;
      b.sinceHit = 0;
      b.pushX += hit.dx * 1.5;
      b.pushZ += hit.dz * 1.5;
      if (hit.kind === 'quick') {
        b.hits += hit.damage;
        if (b.hits >= SIZES[b.size].quick) {
          if (b.size === 2) end(b);
          else split(b, hit.dx, hit.dz);
        }
        return 'hit';
      }
      // the biggest one takes two, everything smaller ends at once
      b.strong += 1;
      if (b.size > 0 || b.strong > 1) end(b);
      else setTip('One more strong shot.');
      return 'hit';
    };
  }

  useEffect(() => {
    // the body itself is never hit
    foes.delete(body);
    for (const b of beetles) foes.add(b);
    return () => {
      for (const b of beetles) foes.delete(b);
    };
  }, [body, beetles]);

  useFrame(() => {
    const dt = time.dt;
    if (!body.alive) return;
    const alive = beetles.filter((b) => b.alive);
    const head = alive.reduce((a, b) => (b.size < a.size ? b : a), alive[0]!);
    body.x = head.x;
    body.z = head.z;
    const fighting = live(
      dt,
      'Quick shots split the bug in two. Hold the trigger to end it with a strong shot.',
    );
    const text = alive.length > 1 ? `${alive.length} left` : '';
    if (note.current.text !== text) note.current.text = text;
    for (const b of alive) {
      // the others count as part of the same fight
      b.awake = body.awake;
      b.sinceHit += dt;
      b.back -= dt;
      const before = { x: b.x, z: b.z };
      if (fighting) {
        const away = b.back > 0;
        // scuttles in a zigzag
        const wish =
          angleTo(b) + (away ? Math.PI : Math.sin(time.now * 2.6 + b.size * 2 + b.radius * 9) * 0.75);
        b.yaw = wrapAngle(b.yaw + clamp(wrapAngle(wish - b.yaw), -5 * dt, 5 * dt));
        const speed = SIZES[b.size].speed * (away ? 1.3 : 1);
        b.x += Math.sin(b.yaw) * speed * dt;
        b.z += Math.cos(b.yaw) * speed * dt;
        if (distanceTo(b) < b.radius + 0.75 && player.y < 1 && b.back <= 0) {
          b.back = 1.5;
          hurtPlayer(b.x, b.z, 5);
        }
      }
      for (const o of alive) {
        const gap = Math.hypot(b.x - o.x, b.z - o.z);
        const room = b.radius + o.radius;
        if (o === b || gap >= room || gap < 0.001) continue;
        b.x += ((b.x - o.x) / gap) * dt * 3;
        b.z += ((b.z - o.z) / gap) * dt * 3;
      }
      b.x += b.pushX * dt;
      b.z += b.pushZ * dt;
      b.pushX *= Math.exp(-6 * dt);
      b.pushZ *= Math.exp(-6 * dt);
      keepIn(YARD, b);
      b.walked += Math.hypot(b.x - before.x, b.z - before.z) / SIZES[b.size].scale;
    }
  });

  const place = (legs: -1 | 0 | 1) => (i: number, o: Object3D) => {
    const b = beetles[i]!;
    const scale = b.alive ? SIZES[b.size].scale : 0.0001;
    const swing = Math.sin(b.walked * 5.5) * legs;
    o.position.set(
      b.x,
      (legs ? Math.max(0, swing) * 0.12 : Math.abs(Math.sin(b.walked * 5.5)) * 0.05) * scale,
      b.z,
    );
    o.rotation.set(0, b.yaw + swing * 0.2, 0);
    o.scale.setScalar(scale);
  };
  const flash = (i: number, c: Color) => {
    c.setScalar(1 + Math.max(0, 1 - beetles[i]!.sinceHit / 0.1) * 5);
  };
  return (
    <>
      <MovingPieces name="bug" count={BUGS} place={place(0)} tint={flash} />
      <MovingPieces name="bugLegsA" count={BUGS} place={place(1)} tint={flash} />
      <MovingPieces name="bugLegsB" count={BUGS} place={place(-1)} tint={flash} />
      <Label body={body} height={2.4} name="bug" note={note} />
    </>
  );
}

// ---------- Race Condition ----------

const PAIR = { hp: 8, again: 4, wait: 6, circle: 4.6, turn: 0.75, fire: 2.8 };

function RaceCondition({ id, home }: ProblemProps) {
  const { body, damage, live, paint } = useBody(id, home, { radius: 0.01, hp: 1, y: -9 });
  const twins = useMemo(
    () =>
      [-1, 1].map((side) => ({
        x: home[0],
        z: home[1] + side * 1.7,
        y: 1.2,
        radius: 0.85,
        yaw: -Math.PI / 2,
        alive: true,
        awake: false,
        group: id,
        hp: PAIR.hp,
        full: PAIR.hp,
        /** Seconds until a fallen one gets up again. */
        down: 0,
        sinceHit: 9,
        lean: 0,
        side,
        hidden: false,
        hit: (() => 'hit') as Foe['hit'],
      })),
    // they live and end with the problem
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const notes = [useRef({ text: '' }), useRef({ text: '' })];
  const groups = useRef<(Group | null)[]>([]);
  const clocks = useRef<(Mesh | null)[]>([]);
  const mind = useRef({ angle: 0, x: home[0], z: home[1], fire: 1.6, turn: 0 });

  twins.forEach((t, i) => {
    const other = twins[1 - i]!;
    t.hit = (hit) => {
      if (t.down > 0) return 'dodged';
      body.awake = true;
      t.sinceHit = 0;
      t.hp -= hit.damage;
      if (t.hp > 0) return 'hit';
      t.hp = 0;
      if (other.down > 0) {
        // both at once
        for (const o of twins) explode(o, 0.9);
        t.alive = other.alive = false;
        damage(1);
        return 'hit';
      }
      t.down = PAIR.wait;
      spawnBurst(t, 20, 5, { color: PAINT.steel, size: 0.16 });
      sound.shieldBreak();
      kick(0.25);
      setTip('One is down. Get the other before the ring closes.');
      return 'hit';
    };
  });

  useEffect(() => {
    foes.delete(body);
    for (const t of twins) foes.add(t);
    return () => {
      for (const t of twins) foes.delete(t);
    };
  }, [body, twins]);

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    if (!body.alive) return;
    const [one, two] = twins as [(typeof twins)[0], (typeof twins)[0]];
    body.x = (one.x + two.x) / 2;
    body.z = (one.z + two.z) / 2;
    const fighting = live(dt, 'Two at once. Weaken both first, then bring them down together.');
    if (fighting) {
      m.angle += PAIR.turn * dt;
      // around the visitor, on opposite sides
      m.x = damp(m.x, clamp(player.x, YARD.minX + 3.4, YARD.maxX - 3.4), 0.9, dt);
      m.z = damp(m.z, clamp(player.z, YARD.minZ + 3.4, YARD.maxZ - 3.4), 0.9, dt);
      m.fire -= dt;
      if (m.fire <= 0) {
        m.fire = PAIR.fire;
        m.turn = 1 - m.turn;
        const t = twins[m.turn]!;
        if (t.down <= 0) volley(t, angleTo(t), [0], 9);
      }
    }
    twins.forEach((t, i) => {
      t.awake = body.awake;
      t.sinceHit += dt;
      const g = groups.current[i];
      const clock = clocks.current[i];
      if (t.down > 0) {
        t.down -= dt;
        if (t.down <= 0) {
          t.hp = PAIR.again;
          spawnRing(t.x, t.z, 2.4, 0.4);
          sound.rise();
          setTip('Too slow, it is up again, but weaker than before.');
        }
      } else if (fighting) {
        const a = m.angle + (t.side > 0 ? 0 : Math.PI);
        const dx = m.x + Math.sin(a) * PAIR.circle - t.x;
        const dz = m.z + Math.cos(a) * PAIR.circle - t.z;
        const d = Math.hypot(dx, dz);
        const step = Math.min(d, 5 * dt);
        if (d > 0.01) {
          t.x += (dx / d) * step;
          t.z += (dz / d) * step;
          t.yaw += wrapAngle(Math.atan2(dx, dz) - t.yaw) * Math.min(1, dt * 7);
        }
        keepIn(YARD, t);
        if (distanceTo(t) < 1.5 && player.y < 1.2) hurtPlayer(t.x, t.z, 5);
      }
      const note = notes[i]!.current;
      const text = t.down > 0 ? `up again in ${Math.ceil(t.down)}` : '';
      if (note.text !== text) note.text = text;
      if (!g || !clock) return;
      t.lean = damp(t.lean, t.down > 0 ? 1.25 : fighting ? 0.16 : 0, 7, dt);
      const jolt = Math.max(0, 1 - t.sinceHit / 0.15) * 0.18;
      g.position.set(t.x, t.down > 0 ? 0.28 : Math.abs(Math.sin(time.now * 7 + i)) * 0.04, t.z);
      g.rotation.set(t.lean - jolt, t.yaw, t.down > 0 ? 0.5 : 0, 'YXZ');
      clock.visible = t.down > 0;
      clock.position.set(t.x, 0.06, t.z);
      clock.scale.setScalar(0.35 + (t.down / PAIR.wait) * 1.6);
    });
  });

  return (
    <>
      {twins.map((t, i) => (
        <group key={t.side}>
          <group
            ref={(g) => {
              groups.current[i] = g;
            }}
            position={[t.x, 0, t.z]}
            rotation-y={t.yaw}
          >
            <Piece name="runner" material={paint} />
          </group>
          <mesh
            ref={(c) => {
              clocks.current[i] = c;
            }}
            rotation-x={-Math.PI / 2}
            renderOrder={LAYER.signal}
            visible={false}
          >
            <ringGeometry args={[0.9, 1, 48]} />
            <meshBasicMaterial color={COLORS.sand} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          <Label body={t} height={2.85} name="race condition" note={notes[i]!} />
        </group>
      ))}
    </>
  );
}

// ---------- No-show ----------

const SHOW = { here: 4.8, gone: 1.5 };

function NoShow({ id, home }: ProblemProps) {
  const { body, paint, damage, live } = useBody(id, home, { radius: 1, hp: 15, y: 1.4 });
  const group = useRef<Group>(null);
  const hand = useRef<Group>(null);
  const spot = useRef<Mesh>(null);
  const note = useRef({ text: '' });
  const mind = useRef({ left: SHOW.here, gone: 0, size: 1, warned: false });

  body.hit = (hit) => {
    if (mind.current.gone > 0) return 'dodged';
    damage(hit.damage);
    return 'hit';
  };

  /** Books the next place, not too far and not on top of the visitor. */
  const book = (b: Body) => {
    for (let i = 0; i < 20; i++) {
      const next = {
        x: lerp(YARD.minX, YARD.maxX, Math.random()),
        z: lerp(YARD.minZ, YARD.maxZ, Math.random()),
        radius: b.radius,
      };
      keepIn(YARD, next);
      const jump = Math.hypot(next.x - b.x, next.z - b.z);
      const near = distanceTo(next);
      if (jump < 4 || near < 3.5 || near > 11) continue;
      b.x = next.x;
      b.z = next.z;
      return;
    }
  };

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    const g = group.current;
    if (!g || !hand.current || !spot.current || !body.alive) return;
    const fighting = live(
      dt,
      'The no-show leaves when its clock runs out. The ring shows where it is booked next.',
    );
    if (m.gone > 0) {
      m.gone -= dt;
      if (m.gone <= 0) {
        m.left = SHOW.here;
        m.warned = false;
        spawnRing(body.x, body.z, 2.4, 0.35);
        sound.place();
      }
    } else if (fighting) {
      m.left -= dt;
      if (m.left < 1.2 && !m.warned) {
        m.warned = true;
        sound.warn();
      }
      if (m.left <= 0) {
        // an empty seat costs somebody something
        volley(body, angleTo(body), [-0.28, 0, 0.28], 8);
        spawnBurst(body, 26, 4, { color: PAINT.steel, size: 0.15, life: 0.6, weight: 0 });
        sound.dash();
        m.gone = SHOW.gone;
        book(body);
      }
    } else m.left = Math.min(SHOW.here, m.left + dt);
    const here = m.gone <= 0;
    body.hidden = !here;
    const text = here && body.awake ? `leaves in ${Math.max(1, Math.ceil(m.left))}` : '';
    if (note.current.text !== text) note.current.text = text;

    m.size = damp(m.size, here ? 1 : 0, here ? 9 : 16, dt);
    body.yaw += wrapAngle(angleTo(body) - body.yaw) * Math.min(1, dt * 5);
    g.visible = m.size > 0.05 && here;
    g.scale.set(m.size, m.size * (1 + (1 - m.size) * 0.6), m.size);
    const shiver = here && m.left < 1.2 && body.awake ? Math.sin(time.now * 60) * 0.03 : 0;
    g.position.set(body.x + shiver, 0.14 + Math.sin(time.now * 2.1) * 0.07, body.z);
    g.rotation.y = body.yaw;
    hand.current.rotation.z = -(1 - m.left / SHOW.here) * Math.PI * 2;
    spot.current.visible = !here;
    spot.current.position.set(body.x, 0.06, body.z);
    spot.current.scale.setScalar(1.2 + (m.gone / SHOW.gone) * 0.9);
  });

  return (
    <>
      <group ref={group} position={[home[0], 0.14, home[1]]}>
        <Piece name="noShow" material={paint} />
        <group ref={hand} position={[0, 1.96, 0.16]}>
          <Piece name="clockHand" />
        </group>
      </group>
      <mesh ref={spot} rotation-x={-Math.PI / 2} renderOrder={LAYER.signal} visible={false}>
        <ringGeometry args={[0.86, 1, 48]} />
        <meshBasicMaterial color={COLORS.cyan} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <Label body={body} height={3.1} name="no-show" note={note} />
    </>
  );
}
