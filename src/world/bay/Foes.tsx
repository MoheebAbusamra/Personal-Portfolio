/**
 * The three problems in front of the Robotics Bay. Each one acts out its name.
 *
 * Collision charges in a straight line and only gets hurt when it hits a wall,
 * or from the side. NaN Reward hides in a cage and makes the score unreadable.
 * Overfit learns what hit it and dodges exactly that, so the pattern has to
 * change. Their minds are simple: a state, a timer and a few numbers.
 */
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { useRapier } from '@react-three/rapier';
import { MathUtils, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { foes, hurtPlayer, scramblers, setTip, throwBolt, type Foe, type Hit } from '../combat';
import { COLORS } from '../config';
import { LAYER } from '../Floor';
import { FONT_MONO } from '../fonts';
import { explode, PAINT, spawnBurst, spawnRing } from '../fx';
import { kick, player, time, wrapAngle } from '../play';
import { sound } from '../sound';
import { targetId, useGame } from '../store';
import type { BodyTag } from '../types';
import { Upright } from '../Upright';
import { pushOut } from './course';
import { HOMES, YARD, YARD_BOXES } from './layout';
import { Piece, usePaint } from './models';

const { clamp, damp } = MathUtils;

/** They start to fight when the visitor comes this close, and give up further away. */
const WAKE = 8.5;
const LOSE = 20;

export function Foes() {
  const destroyed = useGame((s) => s.destroyed);
  const respawns = useGame((s) => s.respawns);
  const list = [Collision, NanReward, Overfit];
  return (
    <>
      {list.map((Problem, i) => {
        const id = targetId('robots', i);
        return destroyed.has(id) ? null : <Problem key={`${id} ${respawns}`} id={id} home={HOMES[i]!} />;
      })}
    </>
  );
}

interface Body extends Foe {
  yaw: number;
  hp: number;
  full: number;
  /** Seconds since the last hit, for the white flash. */
  sinceHit: number;
  wait: number;
}

const distanceTo = (b: { x: number; z: number }) => Math.hypot(player.x - b.x, player.z - b.z);
const angleTo = (b: { x: number; z: number }) => Math.atan2(player.x - b.x, player.z - b.z);

function keepInYard(b: Body) {
  const [x, z] = pushOut(YARD_BOXES, b.x, b.z, b.radius);
  b.x = clamp(x, YARD.minX, YARD.maxX);
  b.z = clamp(z, YARD.minZ, YARD.maxZ);
}

/** What all three share: a place in the fight, health, the flash and the end. */
function useBody(id: string, home: [number, number], setup: { radius: number; hp: number; y: number }) {
  const shared = usePaint();
  const paint = useMemo(() => shared.clone(), [shared]);
  const body = useMemo<Body>(
    () => ({
      x: home[0],
      z: home[1],
      y: setup.y,
      radius: setup.radius,
      yaw: 0,
      hp: setup.hp,
      full: setup.hp,
      sinceHit: 9,
      wait: 0,
      alive: true,
      awake: false,
      hit: () => 'hit',
    }),
    // a new life starts with a new component
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    foes.add(body);
    return () => {
      foes.delete(body);
      scramblers.delete(body);
      paint.dispose();
    };
  }, [body, paint]);

  /** Takes damage. Breaks apart at zero. */
  const damage = (amount: number) => {
    if (!body.alive) return;
    body.awake = true;
    body.hp -= amount;
    body.sinceHit = 0;
    if (body.hp > 0) return;
    body.alive = false;
    explode(body, 1.15);
    sound.explode();
    kick(0.6);
    setTip('');
    useGame.getState().hitTarget(id);
  };

  /** Once a frame. Returns false while it waits for someone to come close. */
  const live = (dt: number, tip: string) => {
    body.sinceHit += dt;
    paint.color.setScalar(1 + Math.max(0, 1 - body.sinceHit / 0.1) * 5);
    const playing = useGame.getState().phase === 'playing';
    const d = distanceTo(body);
    // one fight at a time, unless the visitor starts another
    const busy = [...foes].some((f) => f.awake && f !== body);
    if (!body.awake && playing && !busy && d < WAKE) {
      body.awake = true;
      sound.warn();
      spawnRing(body.x, body.z, 3, 0.5);
      setTip(tip);
    }
    if (body.awake && d > LOSE) {
      body.awake = false;
      setTip('');
    }
    return body.awake && playing;
  };

  return { body, paint, damage, live };
}

type ProblemProps = { id: string; home: [number, number] };

// ---------- Collision ----------

const RAM = { aim: 1.15, lock: 0.5, speed: 13, reach: 24, stunned: 3.4, crash: 4 };

function Collision({ id, home }: ProblemProps) {
  const { world, rapier } = useRapier();
  const { body, paint, damage, live } = useBody(id, home, { radius: 1.2, hp: 11, y: 0.8 });
  const group = useRef<Group>(null);
  const lane = useRef<Mesh>(null);
  const mind = useRef({
    state: 'rest' as 'rest' | 'aim' | 'charge' | 'stunned',
    timer: 0.6,
    gone: 0,
    tilt: 0,
  });

  body.hit = (hit) => {
    const m = mind.current;
    const facing = hit.dx * Math.sin(body.yaw) + hit.dz * Math.cos(body.yaw);
    body.awake = true;
    // the plate in front stops everything small
    if (m.state !== 'stunned' && facing < -0.45 && (hit.kind === 'quick' || hit.kind === 'ram'))
      return 'blocked';
    damage(hit.damage * (m.state === 'stunned' ? 1.6 : 0.7));
    return 'hit';
  };

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    const g = group.current;
    if (!g || !body.alive) return;
    const fighting = live(dt, 'Collision only drives straight. Step aside and let it hit a wall.');
    m.timer -= dt;
    let lift = 0;

    if (!fighting && m.state !== 'charge') {
      m.state = 'rest';
      m.timer = Math.max(m.timer, 0.5);
      keepSoft(body, dt);
    } else if (m.state === 'rest') {
      body.yaw += clamp(wrapAngle(angleTo(body) - body.yaw), -2.6 * dt, 2.6 * dt);
      // backs off a little to get a run-up
      if (distanceTo(body) < 6) {
        body.x -= Math.sin(body.yaw) * 2.6 * dt;
        body.z -= Math.cos(body.yaw) * 2.6 * dt;
        keepInYard(body);
      }
      keepSoft(body, dt);
      if (m.timer <= 0) {
        m.state = 'aim';
        m.timer = RAM.aim;
        sound.warn();
      }
    } else if (m.state === 'aim') {
      // stops turning at the end, which is the moment to move
      if (m.timer > RAM.lock) body.yaw += clamp(wrapAngle(angleTo(body) - body.yaw), -3.4 * dt, 3.4 * dt);
      lift = -0.12;
      if (Math.random() < dt * 40) {
        const back = { x: body.x - Math.sin(body.yaw) * 1.4, y: 0.4, z: body.z - Math.cos(body.yaw) * 1.4 };
        spawnBurst(back, 1, 3, { color: PAINT.steel, size: 0.16, life: 0.5, weight: 0 });
      }
      if (m.timer <= 0) {
        m.state = 'charge';
        m.gone = 0;
        sound.dash();
      }
    } else if (m.state === 'charge') {
      const step = RAM.speed * dt;
      const dir = { x: Math.sin(body.yaw), y: 0, z: Math.cos(body.yaw) };
      const wall = world.castRay(
        new rapier.Ray({ x: body.x, y: 0.55, z: body.z }, dir),
        1.5 + step,
        true,
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        undefined,
        (c) => (c.parent()?.userData as BodyTag | undefined)?.kind === 'static',
      );
      body.x += dir.x * step;
      body.z += dir.z * step;
      m.gone += step;
      if (distanceTo(body) < 1.8 && player.y < 1.2) hurtPlayer(body.x - dir.x * 2, body.z - dir.z * 2, 11);
      const outside = Math.abs(body.x) > YARD.maxX + 1 || body.z < YARD.minZ - 1 || body.z > YARD.maxZ + 9;
      if (wall) {
        m.state = 'stunned';
        m.timer = RAM.stunned;
        const nose = { x: body.x + dir.x * 1.4, y: 0.8, z: body.z + dir.z * 1.4 };
        spawnBurst(nose, 30, 8, { color: PAINT.hot, size: 0.1, life: 0.6 });
        spawnRing(nose.x, nose.z, 2.6, 0.3);
        kick(0.6);
        sound.crash();
        setTip('It is stunned. Shoot it now.');
        damage(RAM.crash);
      } else if (outside || m.gone > RAM.reach) {
        m.state = 'rest';
        m.timer = 1.7;
      }
    } else if (m.timer <= 0) {
      m.state = 'rest';
      m.timer = 0.4;
    }

    m.tilt = damp(m.tilt, m.state === 'stunned' ? 0.16 : lift, 9, dt);
    const shiver = m.state === 'aim' ? Math.sin(time.now * 70) * 0.03 : 0;
    const wobble = m.state === 'stunned' ? Math.sin(time.now * 5) * 0.09 : 0;
    g.position.set(body.x + shiver, 0, body.z);
    g.rotation.set(m.tilt, body.yaw + wobble, wobble * 0.6, 'YXZ');
    if (lane.current) {
      lane.current.visible = m.state === 'aim';
      (lane.current.material as MeshBasicMaterial).opacity = 0.14 + (1 - m.timer / RAM.aim) * 0.34;
    }
  });

  return (
    <>
      <group ref={group} position={[home[0], 0, home[1]]}>
        <Piece name="collision" material={paint} />
        {/* where it is about to go */}
        <mesh
          ref={lane}
          position={[0, 0.06, 7.4]}
          rotation-x={-Math.PI / 2}
          renderOrder={LAYER.signal}
          visible={false}
        >
          <planeGeometry args={[2.1, 12]} />
          <meshBasicMaterial color={COLORS.sand} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      <Label body={body} height={2.1} name="collision" />
    </>
  );
}

/** After a charge that ended outside, back into the yard without a jump. */
function keepSoft(b: Body, dt: number) {
  const k = Math.min(1, dt * 1.5);
  b.x += (clamp(b.x, YARD.minX, YARD.maxX) - b.x) * k;
  b.z += (clamp(b.z, YARD.minZ, YARD.maxZ) - b.z) * k;
}

// ---------- NaN Reward ----------

/** Quick shots until the cage gives in. */
const CAGE = 8;

function NanReward({ id, home }: ProblemProps) {
  const { body, paint, damage, live } = useBody(id, home, { radius: 1.15, hp: 6, y: 1.5 });
  const group = useRef<Group>(null);
  const core = useRef<Group>(null);
  const cage = useRef<Group>(null);
  const mind = useRef({
    shield: true,
    cracks: 0,
    stunned: 0,
    shoot: 1.6,
    blink: 3,
    twitch: 0,
    around: 1,
    grow: 1,
  });

  useEffect(() => {
    scramblers.add(body);
  }, [body]);

  body.hit = (hit) => {
    const m = mind.current;
    body.awake = true;
    if (m.shield) {
      // one strong shot opens it, and so do enough small ones
      m.cracks += hit.kind === 'quick' ? 1 : CAGE;
      if (m.cracks < CAGE) return 'blocked';
      m.shield = false;
      m.stunned = 3;
      sound.shieldBreak();
      kick(0.35);
      spawnBurst(body, 40, 8, { color: PAINT.steel, size: 0.2 });
      setTip('The cage is gone. Finish it.');
      damage(1);
      return 'hit';
    }
    damage(hit.damage);
    body.x += hit.dx * 0.12;
    body.z += hit.dz * 0.12;
    return 'hit';
  };

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    const g = group.current;
    if (!g || !core.current || !cage.current || !body.alive) return;
    const fighting = live(
      dt,
      'NaN breaks your score. Hold the trigger to charge a shot that breaks its cage.',
    );
    m.stunned -= dt;
    if (fighting && m.stunned <= 0) {
      // circles the visitor and keeps its distance
      const d = distanceTo(body);
      const a = angleTo(body);
      const push = clamp(d - 7, -1, 1) * 3;
      body.x += (Math.sin(a) * push + Math.cos(a) * m.around * 1.7) * dt;
      body.z += (Math.cos(a) * push - Math.sin(a) * m.around * 1.7) * dt;
      m.shoot -= dt;
      m.blink -= dt;
      if (m.shoot <= 0) {
        m.shoot = 3.2;
        m.grow = 1.35;
        sound.glitch();
        for (const spread of [-0.34, 0, 0.34]) {
          const dir = a + spread;
          const at = { x: body.x, y: 1.3, z: body.z, dx: Math.sin(dir), dz: Math.cos(dir) };
          throwBolt({ ...at, speed: 7.5, owner: 'foe', shard: true, damage: 1 });
        }
      }
      if (m.blink <= 0) {
        // changes its mind, but stays in one piece and in sight
        m.blink = 2.6 + Math.random() * 1.6;
        m.around *= -1;
      }
      keepInYard(body);
    }
    // turns in jumps instead of smoothly
    m.twitch -= dt;
    if (m.twitch <= 0) {
      m.twitch = body.awake ? 0.07 + Math.random() * 0.12 : 0.5;
      core.current.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      core.current.position.set((Math.random() - 0.5) * 0.12, 0, (Math.random() - 0.5) * 0.12);
    }
    m.grow = damp(m.grow, m.stunned > 0 ? 0.8 : 1, 8, dt);
    core.current.scale.setScalar(m.grow);
    cage.current.visible = m.shield;
    cage.current.scale.setScalar(1 + m.cracks * 0.03);
    cage.current.rotation.set(time.now * 0.5, time.now * 0.8, 0);
    const y = 1.5 + Math.sin(time.now * 2) * 0.12 - (m.stunned > 0 ? 0.5 : 0);
    body.y = y;
    g.position.set(body.x, y, body.z);
  });

  return (
    <>
      <group ref={group} position={[home[0], 1.5, home[1]]}>
        <group ref={core}>
          <Piece name="nanCore" material={paint} />
        </group>
        <group ref={cage}>
          <Piece name="nanShield" />
        </group>
      </group>
      <Label body={body} height={3.2} name="nan reward" />
    </>
  );
}

// ---------- Overfit ----------

/** What it can remember at once. */
const MEMORY = 3;
/** So many small hits of one kind before it has learned them. */
const LESSON = 3;

/** Names a way of attacking, the way Overfit sees it. */
function patternOf(hit: Hit, foe: Body): string {
  if (hit.kind === 'ram') return 'the car';
  if (hit.kind === 'shock') return 'the landing';
  const shot = hit.kind === 'charged' ? 'strong shots' : 'quick shots';
  const dx = foe.x - player.x;
  const dz = foe.z - player.z;
  const d = Math.hypot(dx, dz) || 1;
  const side = (player.vx * dz - player.vz * dx) / d;
  if (Math.abs(side) < 2) return `${shot}, standing`;
  return `${shot}, moving ${side < 0 ? 'right' : 'left'}`;
}

function Overfit({ id, home }: ProblemProps) {
  const { body, paint, damage, live } = useBody(id, home, { radius: 0.95, hp: 14, y: 1.4 });
  const group = useRef<Group>(null);
  const note = useRef<{ text: string }>({ text: '' });
  const mind = useRef({
    known: [] as string[],
    lessons: new Map<string, number>(),
    dodge: 0,
    dodgeX: 0,
    dodgeZ: 0,
    shoot: 1.2,
    lean: 0,
    around: 1,
    turnBack: 2,
  });

  body.hit = (hit) => {
    const m = mind.current;
    body.awake = true;
    const pattern = patternOf(hit, body);
    if (m.known.includes(pattern)) {
      if (m.dodge <= 0) {
        // to the side of the shot, away from the edges of the yard
        const right = { x: hit.dz, z: -hit.dx };
        const middle = (YARD.minX + YARD.maxX) / 2;
        const way = (middle - body.x) * right.x > 0 ? 1 : -1;
        m.dodge = 0.2;
        m.dodgeX = right.x * way;
        m.dodgeZ = right.z * way;
        // and it answers at once
        m.shoot = Math.min(m.shoot, 0.45);
        sound.dash();
        spawnBurst(body, 8, 2, { size: 0.16, life: 0.3, weight: 0 });
        setTip('It learned that move. Change how you attack.');
      }
      return hit.kind === 'ram' ? 'hit' : 'dodged';
    }
    const seen = (m.lessons.get(pattern) ?? 0) + (hit.kind === 'quick' ? 1 : LESSON);
    m.lessons.set(pattern, seen);
    if (seen >= LESSON) {
      // learning something new pushes the oldest thing out
      m.known.push(pattern);
      m.lessons.delete(pattern);
      if (m.known.length > MEMORY) m.known.shift();
      note.current.text = `knows: ${m.known.join(' + ')}`;
    }
    damage(hit.damage);
    return 'hit';
  };

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    const g = group.current;
    if (!g || !body.alive) return;
    const fighting = live(
      dt,
      'Overfit remembers what hit it and dodges the same move. Mix quick shots, strong shots and the car.',
    );
    let side = 0;
    if (m.dodge > 0) {
      m.dodge -= dt;
      body.x += m.dodgeX * 12 * dt;
      body.z += m.dodgeZ * 12 * dt;
      side = 1;
    } else if (fighting) {
      const a = angleTo(body);
      const d = distanceTo(body);
      m.turnBack -= dt;
      if (m.turnBack <= 0) {
        m.turnBack = 1 + Math.random() * 1.6;
        m.around *= -1;
      }
      const push = clamp(d - 8, -1, 1) * 3.4;
      body.x += (Math.sin(a) * push + Math.cos(a) * m.around * 2.2) * dt;
      body.z += (Math.cos(a) * push - Math.sin(a) * m.around * 2.2) * dt;
      side = m.around * 0.5;
      m.shoot -= dt;
      if (m.shoot <= 0) {
        m.shoot = 2;
        // it assumes the visitor keeps moving exactly like now
        const flight = (d / 10) * 0.7;
        const dir = Math.atan2(
          player.x + player.vx * flight - body.x,
          player.z + player.vz * flight - body.z,
        );
        const at = { x: body.x, y: 1.6, z: body.z, dx: Math.sin(dir), dz: Math.cos(dir) };
        throwBolt({ ...at, speed: 10, owner: 'foe', shard: false, damage: 1 });
        sound.zap();
      }
    }
    keepInYard(body);
    body.yaw += wrapAngle(angleTo(body) - body.yaw) * Math.min(1, dt * (body.awake ? 9 : 2));
    m.lean = damp(m.lean, side * 0.3, 10, dt);
    g.position.set(body.x, 0.1 + Math.sin(time.now * 2.6) * 0.07, body.z);
    g.rotation.set(0, body.yaw, m.lean, 'YXZ');
  });

  return (
    <>
      <group ref={group} position={[home[0], 0, home[1]]}>
        <Piece name="overfit" material={paint} />
      </group>
      <Label body={body} height={3.35} name="overfit" note={note} />
    </>
  );
}

// ---------- name, health and what it knows, above each problem ----------

const BAR = 1.7;

function Label({
  body,
  height,
  name,
  note,
}: {
  body: Body;
  height: number;
  name: string;
  note?: RefObject<{ text: string }>;
}): ReactNode {
  const group = useRef<Group>(null);
  const bar = useRef<Mesh>(null);
  const line = useRef<{ text: string } | null>(null);
  useFrame(() => {
    if (!group.current || !bar.current) return;
    group.current.position.set(body.x, height, body.z);
    const k = Math.max(0.001, body.hp / body.full);
    bar.current.scale.x = k;
    bar.current.position.x = (-(1 - k) * BAR) / 2;
    if (note && line.current && line.current.text !== note.current.text)
      line.current.text = note.current.text;
  });
  return (
    <group ref={group} position={[body.x, height, body.z]}>
      <Upright>
        <Text
          font={FONT_MONO}
          fontSize={0.4}
          color={COLORS.ink}
          anchorX="center"
          anchorY="bottom"
          position={[0, 0.16, 0]}
          outlineWidth={0.035}
          outlineColor={COLORS.ground}
        >
          {name}
        </Text>
        <mesh>
          <planeGeometry args={[BAR + 0.08, 0.17]} />
          <meshBasicMaterial color={COLORS.ground} />
        </mesh>
        <mesh ref={bar} position={[0, 0, 0.01]}>
          <planeGeometry args={[BAR, 0.1]} />
          <meshBasicMaterial color={COLORS.sand} toneMapped={false} />
        </mesh>
        {note && (
          <Text
            ref={line}
            font={FONT_MONO}
            fontSize={0.27}
            maxWidth={6}
            textAlign="center"
            color={COLORS.cyan}
            anchorX="center"
            anchorY="top"
            position={[0, -0.16, 0]}
            outlineWidth={0.025}
            outlineColor={COLORS.ground}
          >
            {' '}
          </Text>
        )}
      </Upright>
    </group>
  );
}
