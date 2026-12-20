/**
 * The race: three short rounds against the delivery robot, both with a crate on
 * the back, both to the same delivery point. The store holds what the panels
 * show, `run` holds what changes every frame.
 */
import { create } from 'zustand';
import { leaveChallenge, register } from '../challenge';
import { PAINT, spawnBurst, spawnRing } from '../fx';
import { kick, mode, orders, player, wrapAngle } from '../play';
import { sound } from '../sound';
import { useGame } from '../store';
import { boxesFor, COURSE, passable, WALLS, type Box } from './course';
import { RACE_PAD } from './layout';
import { bumpRival, carBox, createRival, parkRival, SKILL, stepRival, type Rival } from './rival';

export type Stage =
  | 'off'
  /** What this round is about, before it starts. */
  | 'brief'
  /** Round three: the visitor puts up walls. */
  | 'build'
  | 'countdown'
  | 'run'
  /** Both paths on the floor and the two times. */
  | 'result'
  /** All three rounds together. */
  | 'end';

export interface Result {
  you: number;
  /** null when it was still looking for the way. */
  robot: number | null;
}

interface RaceState {
  stage: Stage;
  round: number;
  /** 3, 2, 1 during the countdown. */
  count: number;
  results: Result[];
  walls: Box[];
  /** Why a wall can not go there, or what to do next. */
  note: string;
}

export const ROUNDS = 3;

export const useRace = create<RaceState>()(() => ({
  stage: 'off',
  round: 0,
  count: 3,
  results: [],
  walls: [],
  note: '',
}));

export const run = {
  t: 0,
  rival: createRival() as Rival,
  boxes: [] as Box[],
  you: [] as [number, number][],
  robot: [] as [number, number][],
  youTime: null as number | null,
  robotTime: null as number | null,
  /** Seconds until the next countdown step, or until the result shows. */
  timer: 0,
  sample: 0,
  /** Seconds until the next bump may make a noise. */
  bumped: 0,
};

/** The wall the visitor is about to place. */
export const ghost = { x: 0, z: COURSE.z, yaw: Math.PI / 2 };

/** After the visitor delivered, the robot gets this long to finish too. */
const PATIENCE = 7;
/** A wall may not stand on the start or the delivery point. */
const CLEAR = 5;
/** Half the width a car needs. */
const CAR_WIDTH = 1.05;

/** From above, only to place walls and to show both paths afterwards. */
const VIEW = { x: 0, z: COURSE.z, width: COURSE.halfX * 2 + 2, depth: COURSE.halfZ * 2 + 2, room: 0 };
const VIEW_PANEL = { ...VIEW, room: 0.36 };
const VIEW_BUILD = { ...VIEW, room: 0.14 };

function lineUp() {
  const { round, walls } = useRace.getState();
  Object.assign(run, {
    t: 0,
    rival: createRival(),
    boxes: boxesFor(round, walls),
    you: [],
    robot: [],
    youTime: null,
    robotTime: null,
    sample: 0,
  });
  orders.place = { x: COURSE.start, z: COURSE.z + COURSE.lane, yaw: Math.PI / 2, car: true };
  mode.control = 'still';
  mode.cargo = true;
  // every round is driven from behind the car
  mode.overhead = null;
}

function openRace() {
  useRace.setState({ stage: 'brief', round: 0, results: [], walls: [], note: '' });
  lineUp();
}

register('robots', {
  pad: RACE_PAD,
  title: 'Race the delivery robot',
  kicker: 'three short rounds',
  line: 'Same crate, same delivery point. You see everything, it does not.',
  open: openRace,
  leave: () => useRace.setState({ stage: 'off', round: 0, results: [], walls: [], note: '' }),
});

export const raceAgain = openRace;
export const leaveRace = leaveChallenge;

export function startRound() {
  const { round, walls, stage } = useRace.getState();
  if (round === 2 && stage === 'brief') {
    ghost.x = 0;
    ghost.z = COURSE.z;
    mode.overhead = VIEW_BUILD;
    useRace.setState({ stage: 'build', walls: [], note: '' });
    return;
  }
  if (round === 2 && walls.length < WALLS) return;
  lineUp();
  run.timer = 0.75;
  useRace.setState({ stage: 'countdown', count: 3, note: '' });
  sound.count(false);
}

export function nextRound() {
  const { round } = useRace.getState();
  if (round + 1 >= ROUNDS) {
    const { results } = useRace.getState();
    const won = results.filter((r) => r.robot === null || r.you < r.robot).length;
    useGame.getState().finishChallenge({ robots: { won, rounds: ROUNDS } });
    useRace.setState({ stage: 'end' });
    return;
  }
  useRace.setState({ stage: 'brief', round: round + 1, walls: [], note: '' });
  lineUp();
  sound.rise();
}

export function turnGhost() {
  ghost.yaw = wrapAngle(ghost.yaw + Math.PI / 4);
}

export function placeWall() {
  const { walls } = useRace.getState();
  if (walls.length >= WALLS) return;
  const wall = wallAt(ghost.x, ghost.z, ghost.yaw);
  const near = (x: number) => Math.hypot(wall.x - x, wall.z - COURSE.z) < CLEAR;
  if (near(COURSE.start) || near(COURSE.finish)) {
    useRace.setState({ note: 'Keep the start and the delivery point free.' });
    return;
  }
  const next = [...walls, wall];
  if (!passable(boxesFor(2, next), CAR_WIDTH)) {
    useRace.setState({ note: 'That closes the floor. Leave a gap for your car.' });
    return;
  }
  useRace.setState({ walls: next, note: '' });
  sound.place();
  kick(0.15);
  spawnRing(wall.x, wall.z, 3, 0.35);
}

export function undoWall() {
  useRace.setState((s) => ({ walls: s.walls.slice(0, -1), note: '' }));
}

/** Kept inside the course, whole. */
export function wallAt(x: number, z: number, yaw: number): Box {
  const reachX = Math.abs(Math.cos(yaw)) * 3 + 0.5;
  const reachZ = Math.abs(Math.sin(yaw)) * 3 + 0.5;
  const limitX = COURSE.halfX - reachX;
  const limitZ = COURSE.halfZ - reachZ;
  return {
    x: Math.max(-limitX, Math.min(limitX, x)),
    z: COURSE.z + Math.max(-limitZ, Math.min(limitZ, z - COURSE.z)),
    hx: 3,
    hz: 0.38,
    yaw,
  };
}

/**
 * The two cars bump into each other. Called with the place the car is about to
 * take, it returns how far it has to give way and what that does to its speed.
 */
export function bumpCars(car: { x: number; z: number; yaw: number; vx: number; vz: number }) {
  if (useRace.getState().stage !== 'run') return null;
  const bump = bumpRival(run.rival, run.boxes, car);
  if (!bump) return null;
  if (bump.force > 1.5 && run.bumped <= 0) {
    run.bumped = 0.3;
    const hard = Math.min(1, bump.force / 9);
    kick(0.15 + hard * 0.4);
    sound.bump(hard);
    spawnBurst({ x: bump.atX, y: 0.7, z: bump.atZ }, 6 + Math.round(hard * 16), 3 + hard * 5, {
      color: PAINT.hot,
      size: 0.08,
      life: 0.4,
    });
  }
  return bump;
}

/** Once a frame, in game time. */
export function tickRace(dt: number) {
  const { stage, count, round } = useRace.getState();
  if (stage === 'countdown') {
    run.timer -= dt;
    if (run.timer > 0) return;
    run.timer = 0.75;
    if (count > 1) {
      useRace.setState({ count: count - 1 });
      sound.count(false);
      return;
    }
    mode.control = 'free';
    useRace.setState({ stage: 'run' });
    sound.count(true);
    return;
  }
  if (stage !== 'run') return;
  run.t += dt;

  run.bumped -= dt;
  if (run.robotTime !== null) parkRival(run.rival, run.boxes, dt);
  else if (stepRival(run.rival, run.boxes, SKILL[round]!, dt, [carBox(player.x, player.z, player.yaw)])) {
    run.robotTime = run.t;
    delivered(run.rival.x, run.rival.z);
    if (run.youTime === null) sound.deliver(false);
  }
  if (
    run.youTime === null &&
    Math.hypot(player.x - COURSE.finish, player.z - COURSE.z) < COURSE.reach + 0.4
  ) {
    run.youTime = run.t;
    delivered(player.x, player.z);
    sound.deliver(run.robotTime === null);
    mode.control = 'still';
    // from here the whole floor is worth seeing
    mode.overhead = VIEW_PANEL;
  }

  run.sample -= dt;
  if (run.sample <= 0) {
    run.sample = 0.08;
    if (run.youTime === null) run.you.push([player.x, player.z]);
    if (run.robotTime === null) run.robot.push([run.rival.x, run.rival.z]);
  }

  const waited = run.youTime !== null && run.t > run.youTime + PATIENCE;
  if (run.youTime !== null && (run.robotTime !== null || waited)) {
    run.you.push([player.x, player.z]);
    run.robot.push([run.rival.x, run.rival.z]);
    const result: Result = { you: run.youTime, robot: run.robotTime };
    useRace.setState((s) => ({ stage: 'result', results: [...s.results.slice(0, round), result] }));
  }
}

function delivered(x: number, z: number) {
  spawnRing(COURSE.finish, COURSE.z, 3.4, 0.6);
  spawnBurst({ x, y: 1.2, z }, 40, 8, { color: PAINT.sand, size: 0.16, lift: 1.3 });
}
