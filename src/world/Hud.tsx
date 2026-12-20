/**
 * The HTML layer over the canvas: intro card, zone status, nearby project,
 * exit, and a touch joystick. Everything here is real DOM, so it stays
 * keyboard and screen reader friendly.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { RaceHud } from './bay/RaceHud';
import { challengeOf, openChallenge, useChallenge } from './challenge';
import { useCombat } from './combat';
import { startEnding, useEnding } from './ending';
import { EndingHud } from './EndingHud';
import { ScanHud } from './lab/ScanHud';
import { ZONES } from './config';
import { input, setJoystick } from './input';
import { markLeavingForProject } from './save';
import { sound, useMuted } from './sound';
import { useGame } from './store';
import { BookingHud } from './studio/BookingHud';
import type { WorldProject } from './types';

export function Hud({ projects, onExit }: { projects: WorldProject[]; onExit: () => void }) {
  const phase = useGame((s) => s.phase);
  const unlocked = useGame((s) => s.unlocked);
  const destroyed = useGame((s) => s.destroyed);
  const nearId = useGame((s) => s.nearProject);
  const results = useGame((s) => s.results);
  const lastUnlocked = useGame((s) => s.lastUnlocked);
  const start = useGame((s) => s.start);
  const reset = useGame((s) => s.reset);
  const form = useGame((s) => s.form);
  const nearZone = useChallenge((s) => s.near);
  const challenge = challengeOf(nearZone);
  const challenged = useChallenge((s) => s.active !== null);
  const ending = useEnding((s) => s.stage !== 'off');
  const busy = challenged || ending;
  const finished = useGame((s) => s.finished);
  const muted = useMuted();

  const near = projects.find((p) => p.id === nearId) ?? null;
  const total = ZONES.reduce((n, z) => n + z.targets.length, 0);
  const solved = destroyed.size;
  const lastZone = ZONES.find((z) => z.id === lastUnlocked);

  // sound may only start with a click, and stops with the tab
  useEffect(() => {
    if (phase !== 'playing') return;
    const wake = () => sound.start();
    const onHide = () => sound.pause(document.hidden);
    wake();
    window.addEventListener('pointerdown', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat) sound.toggle();
      if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat && nearZone && !busy)
        openChallenge(nearZone);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nearZone, busy]);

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
    <div className="hud" data-racing={busy}>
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
                <span className="hud__zone-state">
                  {results[zone.id] ? 'built' : open ? 'open' : `${cleared}/${zone.targets.length}`}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="hud__bar-end">
          <button
            type="button"
            className="hud__btn hud__sound"
            aria-label={muted ? 'Turn the sound on' : 'Turn the sound off'}
            onClick={sound.toggle}
          >
            <SoundIcon muted={muted} />
            <kbd>M</kbd>
          </button>
          <a className="hud__btn" href="/work" data-astro-reload>
            skip the game
          </a>
        </div>
      </header>

      {phase === 'playing' && finished && !busy && (
        <button type="button" className="hud__btn hud__card" onClick={startEnding}>
          Your results
        </button>
      )}

      {phase === 'playing' && !busy && <Combo />}

      <p className="hud__toast" role="status" aria-live="polite">
        {phase === 'playing' && lastZone && !results[lastZone.id]
          ? `The ${lastZone.name} is open. Finish the challenge inside to build it.`
          : ''}
      </p>

      {nearZone && challenge && !busy && (
        <aside className="hud__project">
          <p className="hud__project-kicker">{challenge.kicker}</p>
          <h2 className="hud__project-title">{challenge.title}</h2>
          <p className="hud__project-metric">{challenge.line}</p>
          <button type="button" className="hud__start" onClick={() => openChallenge(nearZone)}>
            Start <kbd>E</kbd>
          </button>
        </aside>
      )}

      <RaceHud fleet={projects.find((p) => p.id === 'factory-fleet')} />
      <BookingHud office={projects.find((p) => p.id === 'officeours')} />
      <EndingHud projects={projects} />
      <ScanHud census={projects.find((p) => p.id === 'census-income')} />

      {near && !busy && (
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
                : 'Each zone holds its projects behind a gate, and three problems guard it. Beat them to get in, then walk up to a project to read it. Your robot also turns into a car. Nothing can end your game, so try things.'}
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
                <dt>shoot</dt>
                <dd>click, hold for a strong shot</dd>
              </div>
              <div>
                <dt>open</dt>
                <dd>
                  <kbd>E</kbd>
                </dd>
              </div>
              <div>
                <dt>turn into a car</dt>
                <dd>
                  <kbd>Q</kbd>
                </dd>
              </div>
              <div>
                <dt>go faster</dt>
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
                <dd>tap a problem, hold for a strong shot</dd>
              </div>
              <div>
                <dt>transform</dt>
                <dd>tap the robot button</dd>
              </div>
              <div>
                <dt>go faster</dt>
                <dd>hold the run button</dd>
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

      {phase === 'playing' && !ending && (
        <button
          type="button"
          className="hud__faster"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            input.sprint = true;
          }}
          onPointerUp={() => (input.sprint = false)}
          onPointerCancel={() => (input.sprint = false)}
        >
          {form === 'car' ? 'boost' : 'run'}
        </button>
      )}

      {phase === 'playing' && !busy && (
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

      {phase === 'playing' && !ending && <Joystick />}
    </div>
  );
}

/** Hits in a row, the power they build up, and one line of help. */
function Combo() {
  const { combo, meter, powered, scrambled, tip } = useCombat();
  const shown = combo > 1 || meter > 0 || scrambled;
  return (
    <>
      {shown && (
        <div className="combo" data-powered={powered} data-scrambled={scrambled}>
          <p className="combo__count">{scrambled ? 'NaN' : `x${combo}`}</p>
          <div
            className="combo__bar"
            role="meter"
            aria-label="Blaster power"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(meter * 100)}
          >
            <span style={{ scale: `${scrambled && !powered ? 0.5 : meter} 1` }} />
          </div>
          <p className="combo__label">
            {powered ? 'blaster at full power' : scrambled ? 'undefined' : 'hits in a row fill the blaster'}
          </p>
        </div>
      )}
      <p className="hud__tip" role="status">
        {tip}
      </p>
    </>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" strokeLinejoin="round" />
      {muted ? (
        <path d="M13 8l4 4m0-4l-4 4" strokeLinecap="round" />
      ) : (
        <path d="M13 7.5a3.6 3.6 0 010 5M15.3 5.2a7 7 0 010 9.6" strokeLinecap="round" />
      )}
    </svg>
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
