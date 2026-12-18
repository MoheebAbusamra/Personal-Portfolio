/**
 * The HTML layer over the canvas: intro card, zone status, nearby project,
 * exit, and a touch joystick. Everything here is real DOM, so it stays
 * keyboard and screen reader friendly.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { ZONES } from './config';
import { input, setJoystick } from './input';
import { markLeavingForProject } from './save';
import { useGame } from './store';
import type { WorldProject } from './types';

export function Hud({ projects, onExit }: { projects: WorldProject[]; onExit: () => void }) {
  const phase = useGame((s) => s.phase);
  const unlocked = useGame((s) => s.unlocked);
  const destroyed = useGame((s) => s.destroyed);
  const nearId = useGame((s) => s.nearProject);
  const lastUnlocked = useGame((s) => s.lastUnlocked);
  const start = useGame((s) => s.start);
  const reset = useGame((s) => s.reset);
  const form = useGame((s) => s.form);

  const near = projects.find((p) => p.id === nearId) ?? null;
  const allOpen = unlocked.size === ZONES.length;
  const total = ZONES.reduce((n, z) => n + z.targets.length, 0);
  const solved = destroyed.size;
  const lastZone = ZONES.find((z) => z.id === lastUnlocked);

  // E or Enter opens the project in reach
  useEffect(() => {
    if (!near) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) {
        markLeavingForProject();
        window.location.assign(near.href);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [near]);

  return (
    <div className="hud">
      <header className="hud__bar">
        <button type="button" className="hud__btn" onClick={onExit}>
          exit <kbd>esc</kbd>
        </button>
        <ol className="hud__zones" aria-label="Zones">
          {ZONES.map((zone, i) => {
            const open = unlocked.has(zone.id);
            const cleared = zone.targets.filter((_, t) => destroyed.has(`${zone.id}:${t}`)).length;
            return (
              <li key={zone.id} className="hud__zone" data-open={open}>
                <span className="hud__zone-index">0{i + 1}</span>
                <span className="hud__zone-name">{zone.name.toLowerCase()}</span>
                <span className="hud__zone-short" aria-hidden="true">
                  {zone.short}
                </span>
                <span className="hud__zone-state">{open ? 'open' : `${cleared}/${zone.targets.length}`}</span>
              </li>
            );
          })}
        </ol>
        <a className="hud__btn" href="/work" data-astro-reload>
          skip the game
        </a>
      </header>

      <p className="hud__toast" role="status" aria-live="polite">
        {phase === 'playing' && lastZone
          ? allOpen
            ? 'All three zones are open. Walk up to any project to read it.'
            : `${lastZone.name} is open.`
          : ''}
      </p>

      {near && (
        <aside className="hud__project" style={{ '--accent': near.accent } as React.CSSProperties}>
          <p className="hud__project-kicker">in reach</p>
          <h2 className="hud__project-title">{near.title}</h2>
          <p className="hud__project-metric">
            <strong>{near.metric.value}</strong> {near.metric.label}
          </p>
          <a className="hud__project-open" href={near.href} data-astro-reload onClick={markLeavingForProject}>
            Open case study <kbd>E</kbd>
          </a>
        </aside>
      )}

      {phase !== 'playing' && (
        <div className="hud__intro" role="dialog" aria-modal="true" aria-labelledby="hud-intro-title">
          <div className="hud__intro-card">
            <p className="hud__intro-kicker">sheet 00 / game mode</p>
            <h1 id="hud-intro-title" className="hud__intro-title">
              {solved > 0 ? 'Welcome back.' : 'Three zones. Nine problems.'}
            </h1>
            <p className="hud__intro-text">
              {solved > 0
                ? `You solved ${solved} of ${total} problems and opened ${unlocked.size} of ${ZONES.length} zones. Continue from the same spot, or start over.`
                : 'Each zone holds its projects behind a wall. Shoot the bugs and problems outside it to open the gate, then walk up to a project to read it. Your robot also turns into a car, for driving between zones.'}
            </p>
            <dl className="hud__keys">
              <div>
                <dt>move</dt>
                <dd>
                  <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd>
                </dd>
              </div>
              <div>
                <dt>aim</dt>
                <dd>mouse</dd>
              </div>
              <div>
                <dt>fire</dt>
                <dd>
                  click or <kbd>space</kbd>
                </dd>
              </div>
              <div>
                <dt>open</dt>
                <dd>
                  <kbd>E</kbd>
                </dd>
              </div>
              <div>
                <dt>transform</dt>
                <dd>
                  <kbd>Q</kbd>
                </dd>
              </div>
              <div>
                <dt>sprint</dt>
                <dd>
                  <kbd>shift</kbd>
                </dd>
              </div>
            </dl>
            <dl className="hud__keys hud__keys--touch">
              <div>
                <dt>move</dt>
                <dd>drag the left stick</dd>
              </div>
              <div>
                <dt>shoot</dt>
                <dd>tap a problem</dd>
              </div>
              <div>
                <dt>transform</dt>
                <dd>tap the robot button</dd>
              </div>
              <div>
                <dt>open</dt>
                <dd>walk up, tap its card</dd>
              </div>
            </dl>
            <div className="hud__intro-actions">
              <button
                type="button"
                className="hud__start"
                disabled={phase === 'loading'}
                onClick={start}
                autoFocus
              >
                {phase === 'loading' ? 'loading world' : solved > 0 ? 'Continue' : 'Start'}
              </button>
              {solved > 0 && (
                <button type="button" className="hud__btn" disabled={phase === 'loading'} onClick={reset}>
                  Start over
                </button>
              )}
              <a className="hud__btn" href="/work" data-astro-reload>
                Skip to the work
              </a>
            </div>
          </div>
        </div>
      )}

      {phase === 'playing' && (
        <button
          type="button"
          className="hud__transform"
          aria-pressed={form === 'car'}
          onClick={() => (input.transformQueued = true)}
        >
          {form === 'car' ? 'car' : 'robot'}
          <span className="hud__transform-hint">
            <span className="hud__keyboard-only">
              {form === 'car' ? 'W S drive, A D steer, mouse looks' : 'transform'} <kbd>Q</kbd>
            </span>
            <span className="hud__touch-only">{form === 'car' ? 'stick drives' : 'transform'}</span>
          </span>
        </button>
      )}

      {phase === 'playing' && <Joystick />}
    </div>
  );
}

const STICK = 44;

/** Left-thumb joystick, shown on coarse pointers only (CSS). */
function Joystick() {
  const knob = useRef<HTMLSpanElement>(null);
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);

  const moveKnob = (dx: number, dy: number) => {
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, id: e.pointerId };
    onMove(e);
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const o = origin.current;
    if (!o || o.id !== e.pointerId) return;
    let dx = e.clientX - o.x;
    let dy = e.clientY - o.y;
    const len = Math.hypot(dx, dy);
    if (len > STICK) [dx, dy] = [(dx / len) * STICK, (dy / len) * STICK];
    moveKnob(dx, dy);
    setJoystick(dx / STICK, dy / STICK);
  };

  const onUp = () => {
    origin.current = null;
    moveKnob(0, 0);
    setJoystick(0, 0);
  };

  useEffect(() => () => setJoystick(0, 0), []);

  return (
    <div
      className="hud__stick"
      aria-hidden="true"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <span ref={knob} className="hud__stick-knob" />
    </div>
  );
}
