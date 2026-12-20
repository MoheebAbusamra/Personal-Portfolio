/** The race's panels and clock, in HTML over the canvas. */
import { useEffect, useRef, type ReactNode } from 'react';
import { player } from '../play';
import { markLeavingForProject, pose } from '../save';
import type { WorldProject } from '../types';
import { COURSE, SHELVES, WALLS, type Box } from './course';
import { RACE_PAD } from './layout';
import {
  leaveRace,
  nextRound,
  openRace,
  placeWall,
  ROUNDS,
  run,
  startRound,
  turnGhost,
  undoWall,
  useRace,
  type Result,
} from './race';

const TEXT = [
  {
    name: 'Open floor',
    brief: 'You and the delivery robot each carry a crate to the same spot. Nothing is in the way.',
    drive: 'You drive from behind the car. Hold shift to boost.',
    driveTouch: 'The stick drives. Hold boost to go faster.',
  },
  {
    name: 'Shelves',
    brief:
      'You have the map in the corner. The robot does not. It feels 24 distances around it, drawn as thin lines, and has to find the way with those.',
    drive: 'Same car, same keys. Go around the shelves.',
    driveTouch: 'Same car, same stick. Go around the shelves.',
  },
  {
    name: 'Your walls',
    brief: `Put ${WALLS} walls anywhere to slow the robot down, then race it through them. It is weakest behind a long or bent wall.`,
    drive: 'Click to place a wall, R turns it.',
    driveTouch: 'Tap to place a wall.',
  },
] as const;

const seconds = (t: number) => `${t.toFixed(2)} s`;
const won = (r: Result) => r.robot === null || r.you < r.robot;

export function RaceHud({ fleet }: { fleet: WorldProject | undefined }) {
  const { stage, round, count, results, walls, note } = useRace();
  const text = TEXT[round]!;

  // Enter or E presses the panel's main button, R turns a wall
  useEffect(() => {
    if (stage === 'off') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyR' && stage === 'build') turnGhost();
      // a focused button already answers Enter by itself
      const focused = document.activeElement instanceof HTMLButtonElement;
      if (e.code !== 'KeyE' && (e.code !== 'Enter' || focused)) return;
      if (stage === 'brief' || stage === 'build') startRound();
      else if (stage === 'result') nextRound();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  if (stage === 'off') return null;
  const last = results[results.length - 1];

  return (
    <>
      {(stage === 'countdown' || stage === 'run') && <Clock />}
      {(stage === 'countdown' || stage === 'run') && <FloorMap round={round} walls={walls} />}
      {stage === 'countdown' && (
        <p className="race__count" key={count} aria-live="assertive">
          {count}
        </p>
      )}

      {stage === 'brief' && (
        <Panel aside kicker={`round ${round + 1} of ${ROUNDS}`} title={text.name}>
          <p>{text.brief}</p>
          <p className="race__small">
            <span className="hud__keyboard-only">{text.drive}</span>
            <span className="hud__touch-only">{text.driveTouch}</span>
          </p>
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={startRound} autoFocus>
              {round === 2 ? 'Place walls' : 'Race'}
            </button>
            <Leave />
          </div>
        </Panel>
      )}

      {stage === 'build' && (
        <div className="race__build">
          <p role="status">
            {note || (walls.length < WALLS ? `Walls left: ${WALLS - walls.length}` : 'All walls stand.')}
          </p>
          <div className="race__actions">
            {walls.length < WALLS ? (
              <>
                <button type="button" className="hud__btn" onClick={turnGhost}>
                  Turn <kbd>R</kbd>
                </button>
                <button type="button" className="hud__btn race__place" onClick={placeWall}>
                  Place here
                </button>
              </>
            ) : (
              <button type="button" className="hud__start" onClick={startRound} autoFocus>
                Race
              </button>
            )}
            {walls.length > 0 && (
              <button type="button" className="hud__btn" onClick={undoWall}>
                Undo
              </button>
            )}
            <Leave />
          </div>
        </div>
      )}

      {stage === 'result' && last && (
        <Panel
          low
          kicker={`round ${round + 1} of ${ROUNDS}: ${text.name.toLowerCase()}`}
          title={verdict(last)}
        >
          <Times result={last} />
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={nextRound} autoFocus>
              {round + 1 < ROUNDS ? 'Next round' : 'See the result'}
            </button>
            <Leave />
          </div>
        </Panel>
      )}

      {stage === 'end' && (
        <Panel wide kicker="all three rounds" title="You saw the whole map. It saw 24 distances.">
          <table className="race__table">
            <thead>
              <tr>
                <th scope="col">round</th>
                <th scope="col">you</th>
                <th scope="col">robot</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr key={i}>
                  <th scope="row">{TEXT[i]!.name.toLowerCase()}</th>
                  <td data-won={won(r)}>{seconds(r.you)}</td>
                  <td data-won={!won(r)}>{r.robot === null ? 'got stuck' : seconds(r.robot)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {fleet && (
            <p>
              This little robot is inspired by {fleet.title}, where two robots learned to deliver with the
              same kind of distances. The real result: <strong>{fleet.metric.value}</strong>{' '}
              {fleet.metric.label}.
            </p>
          )}
          <div className="race__actions">
            {fleet && (
              <a className="hud__start" href={fleet.href} data-astro-reload onClick={toProject}>
                Open the case study
              </a>
            )}
            <button type="button" className="hud__btn" onClick={openRace}>
              Race again
            </button>
            <Leave />
          </div>
        </Panel>
      )}
    </>
  );
}

function toProject() {
  // the next visit continues from the hall, not from the middle of a race
  leaveRace();
  Object.assign(pose, { x: RACE_PAD.x, z: RACE_PAD.z + 3, yaw: Math.PI });
  markLeavingForProject();
}

function verdict(r: Result) {
  if (r.robot === null) return 'The robot got stuck.';
  const gap = Math.abs(r.you - r.robot).toFixed(1);
  return won(r) ? `You won by ${gap} seconds.` : `The robot won by ${gap} seconds.`;
}

function Times({ result }: { result: Result }) {
  return (
    <dl className="race__times">
      <div data-who="you">
        <dt>you</dt>
        <dd>{seconds(result.you)}</dd>
      </div>
      <div data-who="robot">
        <dt>robot</dt>
        <dd>{result.robot === null ? 'stuck' : seconds(result.robot)}</dd>
      </div>
    </dl>
  );
}

function Leave() {
  return (
    <button type="button" className="hud__btn" onClick={leaveRace}>
      Leave the race
    </button>
  );
}

function Panel({
  kicker,
  title,
  low = false,
  aside = false,
  wide = false,
  children,
}: {
  kicker: string;
  title: string;
  /** A little narrower, so the paths on the floor can be seen. */
  low?: boolean;
  /** Moves to the right on wide screens, clear of the car. */
  aside?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className="race__panel"
      data-low={low}
      data-aside={aside}
      data-wide={wide}
      aria-labelledby="race-title"
    >
      <p className="hud__intro-kicker">{kicker}</p>
      <h2 id="race-title" className="race__title">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The whole floor in the corner, which is the visitor's advantage. */
function FloorMap({ round, walls }: { round: number; walls: readonly Box[] }) {
  const you = useRef<SVGGElement>(null);
  const robot = useRef<SVGCircleElement>(null);
  useEffect(() => {
    let frame = 0;
    const show = () => {
      const turn = 180 - (player.yaw * 180) / Math.PI;
      you.current?.setAttribute('transform', `translate(${player.x} ${player.z}) rotate(${turn})`);
      robot.current?.setAttribute('cx', String(run.rival.x));
      robot.current?.setAttribute('cy', String(run.rival.z));
      frame = requestAnimationFrame(show);
    };
    show();
    return () => cancelAnimationFrame(frame);
  }, []);
  const { halfX, halfZ, z, finish, reach } = COURSE;
  const boxes = round === 1 ? SHELVES : round === 2 ? walls : [];
  return (
    <svg
      className="race__map"
      viewBox={`${-halfX - 0.5} ${z - halfZ - 0.5} ${halfX * 2 + 1} ${halfZ * 2 + 1}`}
      aria-hidden="true"
    >
      <rect className="race__map-floor" x={-halfX} y={z - halfZ} width={halfX * 2} height={halfZ * 2} />
      <circle className="race__map-goal" cx={finish} cy={z} r={reach} />
      {boxes.map((b, i) => (
        <rect
          key={i}
          className="race__map-wall"
          x={-b.hx}
          y={-b.hz}
          width={b.hx * 2}
          height={b.hz * 2}
          transform={`translate(${b.x} ${b.z}) rotate(${(-b.yaw * 180) / Math.PI})`}
        />
      ))}
      <circle ref={robot} className="race__map-robot" r={0.95} />
      <g ref={you}>
        <path className="race__map-you" d="M0 -1.7L1.25 1.4L0 0.7L-1.25 1.4Z" />
      </g>
    </svg>
  );
}

/** Both times while they run. Written straight to the DOM, sixty times a second. */
function Clock() {
  const you = useRef<HTMLElement>(null);
  const robot = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    const show = () => {
      if (you.current) you.current.textContent = seconds(run.youTime ?? run.t);
      if (robot.current) robot.current.textContent = seconds(run.robotTime ?? run.t);
      frame = requestAnimationFrame(show);
    };
    show();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="race__clock">
      <dl className="race__times">
        <div data-who="you">
          <dt>you</dt>
          <dd ref={you} />
        </div>
        <div data-who="robot">
          <dt>robot</dt>
          <dd ref={robot} />
        </div>
      </dl>
      <Leave />
    </div>
  );
}
