/**
 * The three problems in front of the Data Science Lab. Each one acts out its name.
 *
 * Outlier keeps away from everyone and jumps further when somebody comes close.
 * Null Value can not be seen until a shot flies past it. Data Leak never stops
 * dripping copies until its source is sealed.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group, type Object3D } from 'three';
import { foes, hurtPlayer, setTip, type Foe } from '../combat';
import { PAINT, spawnBurst, spawnRing } from '../fx';
import { MovingPieces, Piece } from '../models';
import { kick, player, time, wrapAngle } from '../play';
import { angleTo, distanceTo, keepIn, Label, Problems, useBody, volley, type ProblemProps } from '../problem';
import { sound } from '../sound';
import { targetId, useGame } from '../store';
import { HOMES, YARD } from './layout';

const { clamp, damp, lerp } = MathUtils;

export const LabFoes = () => (
  <>
    <Problems zone="tables" list={[Outlier, NullValue, DataLeak]} homes={HOMES} />
    <Crowd />
  </>
);

// ---------- the crowd the outlier does not belong to ----------

const CROWD = 11;
const HERD = { x: -23.4, z: 6.8 };

/** Well behaved data points that stay together. They only watch, and hop once the outlier is gone. */
function Crowd() {
  const calm = useGame((s) => s.destroyed.has(targetId('tables', 0)));
  const place = (i: number, o: Object3D) => {
    const a = i * 2.4;
    const r = 0.5 * Math.sqrt(i) + Math.sin(time.now * 0.9 + i) * 0.08;
    const hop = Math.abs(Math.sin(time.now * (calm ? 6 : 2.2) + i * 1.3)) * (calm ? 0.7 : 0.12);
    o.position.set(HERD.x + Math.cos(a) * r, 0.3 + hop, HERD.z + Math.sin(a) * r);
    o.rotation.set(time.now * 0.6 + i, i, 0);
    o.scale.setScalar(1);
  };
  return (
    <MovingPieces name="point" count={CROWD} place={place} seen={() => player.x < 6 && player.z > -24} />
  );
}

// ---------- Outlier ----------

const JUMP = { close: 5.6, time: 0.62, high: 3.2, far: 11, before: 3, tired: 3.2, fright: 4 };

function Outlier({ id, home }: ProblemProps) {
  const { body, paint, damage, live } = useBody(id, home, { radius: 0.95, hp: 14, y: 1.2 });
  const group = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const note = useRef({ text: '' });
  const mind = useRef({
    from: { x: home[0], z: home[1] },
    to: { x: home[0], z: home[1] },
    air: 1,
    rest: 0.8,
    jumps: 0,
    tired: 0,
    shoot: 1.6,
    squash: 0,
    /** Hits it took since the last jump. Enough of them make it leave too. */
    fright: 0,
  });

  body.hit = (hit) => {
    const m = mind.current;
    damage(hit.damage);
    m.squash = 0.25;
    m.fright += hit.damage;
    return 'hit';
  };

  /** The place in the yard that is furthest from the visitor and from the crowd. */
  const pickSpot = () => {
    let best = { x: body.x, z: body.z };
    let score = -Infinity;
    for (let i = 0; i < 16; i++) {
      const spot = {
        x: lerp(YARD.minX, YARD.maxX, Math.random()),
        z: lerp(YARD.minZ, YARD.maxZ, Math.random()),
        radius: body.radius,
      };
      keepIn(YARD, spot);
      const jump = Math.hypot(spot.x - body.x, spot.z - body.z);
      if (jump < 4 || jump > JUMP.far) continue;
      const value =
        Math.min(12, Math.hypot(spot.x - player.x, spot.z - player.z)) +
        Math.min(6, Math.hypot(spot.x - HERD.x, spot.z - HERD.z)) * 0.5;
      if (value > score) [score, best] = [value, spot];
    }
    return best;
  };

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    const g = group.current;
    if (!g || !spin.current || !body.alive) return;
    const fighting = live(
      dt,
      'The outlier keeps its distance and jumps when you come close. Shoot it from afar.',
    );
    m.rest -= dt;
    m.tired -= dt;
    let height = 0;
    if (m.air < 1) {
      m.air = Math.min(1, m.air + dt / JUMP.time);
      body.x = lerp(m.from.x, m.to.x, m.air);
      body.z = lerp(m.from.z, m.to.z, m.air);
      height = Math.sin(m.air * Math.PI) * JUMP.high;
      if (m.air === 1) {
        m.squash = 0.4;
        m.rest = 0.7;
        spawnRing(body.x, body.z, 2, 0.35);
        spawnBurst({ x: body.x, y: 0.2, z: body.z }, 10, 3, { color: PAINT.steel, size: 0.12, life: 0.5 });
        sound.place();
        if (m.jumps >= JUMP.before) {
          m.jumps = 0;
          m.tired = JUMP.tired;
          setTip('It needs to rest. Now is your chance.');
        }
      }
    } else if (fighting && m.tired <= 0) {
      if ((distanceTo(body) < JUMP.close || m.fright >= JUMP.fright) && m.rest <= 0) {
        m.fright = 0;
        m.from = { x: body.x, z: body.z };
        m.to = pickSpot();
        m.air = 0;
        m.jumps += 1;
        sound.dash();
      }
      m.shoot -= dt;
      if (m.shoot <= 0) {
        m.shoot = 2.7;
        m.squash = 0.2;
        volley(body, angleTo(body), [0], 9);
      }
    }
    // how far it is from the others, in widths of the crowd
    const away = Math.hypot(body.x - HERD.x, body.z - HERD.z) / 2.3;
    const text = body.awake ? (m.tired > 0 ? 'out of breath' : `z = ${away.toFixed(1)}`) : '';
    if (note.current.text !== text) note.current.text = text;

    m.squash = damp(m.squash, 0, 7, dt);
    body.yaw += wrapAngle(angleTo(body) - body.yaw) * Math.min(1, dt * 6);
    const breath = m.tired > 0 ? Math.sin(time.now * 9) * 0.06 : 0;
    const hover = m.tired > 0 ? 0.75 : 1.15 + Math.sin(time.now * 2.2) * 0.1;
    body.y = hover + height;
    g.position.set(body.x, body.y, body.z);
    g.rotation.y = body.yaw;
    g.scale.set(1 + m.squash * 0.5, 1 - m.squash * 0.6 + breath, 1 + m.squash * 0.5);
    spin.current.rotation.z = Math.sin(time.now * 1.4) * 0.2 + height * 0.5;
  });

  return (
    <>
      <group ref={group} position={[home[0], 1.2, home[1]]}>
        <group ref={spin}>
          <Piece name="outlier" material={paint} />
        </group>
      </group>
      <Label body={body} height={3.2} name="outlier" note={note} />
    </>
  );
}

// ---------- Null Value ----------

const NULL = { reveal: 3.4, near: 2.6, speed: 2.7, keep: 5.2, every: 4, warn: 0.95, takes: 3 };

function NullValue({ id, home }: ProblemProps) {
  const { body, paint, damage, live } = useBody(id, home, { radius: 1.05, hp: 9, y: 1.3 });
  const group = useRef<Group>(null);
  const mind = useRef({
    seen: 0,
    warn: 0,
    attack: 2.6,
    dust: 0,
    around: 1,
    turn: 2,
    flicker: 0,
    taken: 0,
    flee: 0,
  });

  const reveal = (seconds: number) => {
    const m = mind.current;
    if (m.seen <= 0 && body.awake) {
      sound.glitch();
      m.flicker = 0.35;
      spawnRing(body.x, body.z, 2.2, 0.4);
      setTip('There it is. Shoot before it fades again.');
    }
    m.seen = Math.max(m.seen, seconds);
  };

  body.near = (distance) => {
    if (distance < NULL.near) reveal(NULL.reveal);
  };
  body.hit = (hit) => {
    const m = mind.current;
    body.awake = true;
    reveal(NULL.reveal);
    damage(hit.damage);
    // after a few hits it slips away, and has to be found again
    m.taken += hit.kind === 'quick' ? 1 : 2;
    if (m.taken >= NULL.takes && body.alive) {
      Object.assign(m, { taken: 0, seen: 0, warn: 0, flee: 0.9 });
      m.around = Math.random() < 0.5 ? -1 : 1;
      spawnBurst(body, 14, 3, { color: PAINT.steel, size: 0.14, life: 0.6, weight: 0 });
      sound.dash();
      setTip('Gone again. Follow the dust.');
    }
    return 'hit';
  };

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    const g = group.current;
    if (!g || !body.alive) return;
    const fighting = live(dt, 'The null value is invisible. Follow the dust and shoot near it.');
    m.seen -= dt;
    m.flicker -= dt;
    m.flee -= dt;
    body.hidden = body.awake && m.seen <= 0 && m.warn <= 0;

    if (fighting) {
      const a = angleTo(body);
      const push = clamp(distanceTo(body) - NULL.keep, -1, 1);
      m.turn -= dt;
      if (m.turn <= 0) {
        m.turn = 1.4 + Math.random() * 1.6;
        m.around *= -1;
      }
      // slower while somebody can see it
      const speed = m.warn > 0 ? 0 : NULL.speed * (m.flee > 0 ? 2.6 : body.hidden ? 1 : 0.45);
      body.x += (Math.sin(a) * push + Math.cos(a) * m.around * 0.8) * speed * dt;
      body.z += (Math.cos(a) * push - Math.sin(a) * m.around * 0.8) * speed * dt;
      keepIn(YARD, body);

      // it has to show itself to attack
      m.attack -= dt;
      if (m.warn > 0) {
        m.warn -= dt;
        if (m.warn <= 0) {
          m.attack = NULL.every;
          m.seen = Math.max(m.seen, 0.7);
          volley(body, angleTo(body), [-0.3, 0, 0.3], 8);
        }
      } else if (m.attack <= 0) {
        m.warn = NULL.warn;
        m.flicker = 0.3;
        sound.warn();
      }

      if (body.hidden) {
        m.dust -= dt;
        if (m.dust <= 0) {
          m.dust = 0.22;
          const at = { x: body.x, y: 0.12, z: body.z };
          spawnBurst(at, 2, 0.7, { color: PAINT.steel, size: 0.17, life: 1, weight: 0, lift: 0.4 });
        }
      }
    }

    body.yaw += wrapAngle(angleTo(body) - body.yaw) * Math.min(1, dt * 5);
    g.visible = !body.hidden && (m.flicker <= 0 || Math.sin(time.now * 60) > -0.2);
    const grow = m.warn > 0 ? 1.18 : 1;
    g.scale.setScalar(damp(g.scale.x, grow, 9, dt));
    g.position.set(body.x, 1.35 + Math.sin(time.now * 2) * 0.1, body.z);
    g.rotation.set(Math.sin(time.now * 0.9) * 0.2, body.yaw, Math.sin(time.now * 0.7) * 0.2);
  });

  return (
    <>
      <group ref={group} position={[home[0], 1.35, home[1]]}>
        <Piece name="nullBox" material={paint} />
      </group>
      <Label body={body} height={3.1} name="null value" />
    </>
  );
}

// ---------- Data Leak ----------

const DRIPS = 4;
const LEAK = { every: 2.3, speed: 2.3 };

interface Drip extends Foe {
  age: number;
}

function DataLeak({ id, home }: ProblemProps) {
  const { body, paint, damage, live } = useBody(id, home, { radius: 1.35, hp: 18, y: 1.35 });
  const group = useRef<Group>(null);
  const mind = useRef({ drip: 0.6, shake: 0, told: false });
  const drips = useMemo(
    () =>
      Array.from({ length: DRIPS }, (): Drip => {
        const drip: Drip = {
          x: home[0],
          z: home[1],
          y: 0.5,
          radius: 0.5,
          alive: false,
          awake: false,
          group: id,
          age: 0,
          hit: () => {
            pop(drip);
            return 'hit';
          },
        };
        return drip;
      }),
    // they live and end with the leak
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    for (const d of drips) foes.add(d);
    return () => {
      for (const d of drips) foes.delete(d);
    };
  }, [drips]);

  body.hit = (hit) => {
    const m = mind.current;
    m.shake = 0.3;
    // each hit closes the pipe a little, a strong shot closes it for a while
    if (hit.kind !== 'quick') m.drip = Math.max(m.drip, 3);
    damage(hit.damage);
    if (!body.alive) for (const d of drips) if (d.alive) pop(d);
    return 'hit';
  };

  useFrame(() => {
    const dt = time.dt;
    const m = mind.current;
    const g = group.current;
    if (!g) return;
    if (!body.alive) return;
    const fighting = live(dt, 'The leak keeps making copies. Forget the drips and seal the source.');
    body.yaw += clamp(wrapAngle(angleTo(body) - body.yaw), -0.9 * dt, 0.9 * dt);
    const mouth = { x: body.x + Math.sin(body.yaw) * 1.25, z: body.z + Math.cos(body.yaw) * 1.25 };
    if (fighting) {
      m.drip -= dt;
      const free = drips.find((d) => !d.alive);
      if (m.drip <= 0 && free) {
        // slower the more it is sealed
        m.drip = LEAK.every * (1.5 - body.hp / body.full / 2);
        Object.assign(free, { x: mouth.x, z: mouth.z, alive: true, age: 0 });
        m.shake = 0.15;
        sound.drip();
      }
      if (Math.random() < dt * 14) {
        spawnBurst({ ...mouth, y: 0.95 }, 1, 1.4, { size: 0.12, life: 0.5 });
      }
    }
    for (const d of drips) {
      if (!d.alive) continue;
      d.age += dt;
      // they hop, so they move in bursts
      const hop = Math.max(0, Math.sin(d.age * 6));
      const a = angleTo(d);
      d.x += Math.sin(a) * LEAK.speed * hop * 1.6 * dt;
      d.z += Math.cos(a) * LEAK.speed * hop * 1.6 * dt;
      // not all in one spot
      for (const o of drips) {
        const gap = Math.hypot(d.x - o.x, d.z - o.z);
        if (o === d || !o.alive || gap > 0.9 || gap < 0.001) continue;
        d.x += ((d.x - o.x) / gap) * dt;
        d.z += ((d.z - o.z) / gap) * dt;
      }
      if (distanceTo(d) < 1 && player.y < 1.2) {
        hurtPlayer(d.x, d.z, 4);
        pop(d);
      } else if (d.age > 12 || !fighting) pop(d);
    }
    m.shake = damp(m.shake, 0, 6, dt);
    g.position.set(body.x + Math.sin(time.now * 60) * m.shake * 0.12, 0, body.z);
    g.rotation.y = body.yaw;
    g.scale.set(1 + m.shake * 0.1, 1 - m.shake * 0.25, 1 + m.shake * 0.1);
  });

  return (
    <>
      <group ref={group} position={[home[0], 0, home[1]]}>
        <Piece name="leak" material={paint} />
      </group>
      <MovingPieces
        name="drip"
        count={DRIPS}
        place={(i, o) => {
          const d = drips[i]!;
          const hop = Math.max(0, Math.sin(d.age * 6));
          o.position.set(d.x, hop * 0.5, d.z);
          o.rotation.set(0, angleTo(d), 0);
          const size = d.alive ? Math.min(1, 0.3 + d.age * 3) : 0.0001;
          o.scale.set(size, size * (1 + hop * 0.25), size);
        }}
      />
      <Label body={body} height={3.1} name="data leak" />
    </>
  );
}

function pop(d: Drip) {
  if (!d.alive) return;
  d.alive = false;
  spawnBurst(d, 12, 4, { color: PAINT.sand, size: 0.14, life: 0.5 });
  spawnBurst(d, 8, 5, { size: 0.08, life: 0.4 });
  kick(0.06);
  sound.pop();
}
