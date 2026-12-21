/** The scanner's panels and its running count. */
import { useEffect } from 'react';
import { cutoffAt, MISS, NOBODY, onTest, TEST, TEST_POINTS } from '@/lib/cutoff';
import { CaseStudy, LeaveButton, Panel } from '../Panel';
import type { WorldProject } from '../types';
import { HIGH, PEOPLE, scanAgain, startRound, useScan } from './scan';

const percent = (k: number) => `${Math.round(k * 100)}%`;
const number = (n: number) => n.toLocaleString('en-US').replace('-', '−');
const points = (n: number) => `${number(n)} ${Math.abs(n) === 1 ? 'point' : 'points'}`;
const Leave = () => <LeaveButton>Leave</LeaveButton>;

export function ScanHud({ census }: { census: WorldProject | undefined }) {
  const { stage, round, practice, note } = useScan();

  // Enter or E presses the panel's main button
  useEffect(() => {
    if (stage !== 'brief') return;
    const onKey = (e: KeyboardEvent) => {
      const focused = document.activeElement instanceof HTMLButtonElement;
      if (e.repeat || (e.code !== 'KeyE' && (e.code !== 'Enter' || focused))) return;
      startRound();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  if (stage === 'off') return null;
  return (
    <>
      {stage === 'run' && (
        <>
          <Count />
          <p className="hud__tip" role="status">
            {note}
          </p>
        </>
      )}

      {stage === 'brief' && round === 0 && (
        <Panel aside kicker="practice" title="Who gets the call?">
          <p>
            A bank wants to call people who earn over $50k. It can’t see what they earn, so a model guesses
            how likely it is. You draw the line, and everyone right of it gets a call.{' '}
            <span className="hud__keyboard-only">Shoot a plate to move the line there.</span>
            <span className="hud__touch-only">Tap a plate to move the line there.</span>
          </p>
          <Rules />
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={startRound} autoFocus>
              Start the practice
            </button>
            <Leave />
          </div>
        </Panel>
      )}

      {stage === 'brief' && round === 1 && (
        <Panel aside kicker={`practice done, ${points(practice)}`} title={`Now ${PEOPLE} people.`}>
          <p>
            Only {HIGH} of them earn a lot. Watch where the gold cubes land and move your line whenever you
            like. Make as many points as you can.
          </p>
          <Rules />
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={startRound} autoFocus>
              Start the belt
            </button>
            <Leave />
          </div>
        </Panel>
      )}

      {stage === 'end' && <End census={census} />}
    </>
  );
}

function Rules() {
  return (
    <ul className="scan__rules">
      <li data-kind="high">
        a call to a high earner <strong>+{MISS}</strong>
      </li>
      <li data-kind="low">
        a call to anyone else <strong>−1</strong>
      </li>
    </ul>
  );
}

function End({ census }: { census: WorldProject | undefined }) {
  const { result, best, cutoff } = useScan();
  if (!result || !best) return null;
  const rows = [
    { who: 'call nobody', right: 1 - HIGH / PEOPLE, points: 0 },
    { who: 'call everyone', right: HIGH / PEOPLE, points: HIGH * MISS - (PEOPLE - HIGH) },
    { who: 'you', right: result.accuracy, points: result.points },
    { who: 'the best single line', right: best.accuracy, points: best.points },
  ];
  return (
    <Panel
      wide
      kicker={`you reached ${result.found} of ${HIGH} high earners`}
      title={`You made ${points(result.points)}.`}
    >
      <table className="race__table">
        <thead>
          <tr>
            <th scope="col">with these {PEOPLE} people</th>
            <th scope="col">right decisions</th>
            <th scope="col">points</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.who}>
              <th scope="row">{r.who}</th>
              <td>{percent(r.right)}</td>
              <td data-won={r.who === 'you'}>{number(r.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <strong>What it means:</strong> calling nobody is right {percent(1 - HIGH / PEOPLE)} of the time and
        makes nothing. So being right often is the wrong goal. Moheeb chose the model by what its calls are
        worth.
      </p>
      <p className="race__small">
        On the project’s {number(TEST.people)} test people your last line would make about{' '}
        {number(onTest(cutoffAt(cutoff)).points)} points, calling nobody {number(NOBODY.points)}, and Moheeb’s
        model made {number(TEST_POINTS)}. The people on the belt are made up to match it.
      </p>
      <div className="race__actions">
        {census && <CaseStudy project={census} />}
        <button type="button" className="hud__btn" onClick={scanAgain}>
          Play again
        </button>
        <Leave />
      </div>
    </Panel>
  );
}

function Count() {
  const { round, scanned, found, missed, wasted } = useScan();
  const made = found * MISS - wasted;
  return (
    <div className="race__clock scan__clock">
      <dl className="race__times">
        <div>
          <dt>points</dt>
          <dd>{number(made)}</dd>
        </div>
        <div>
          <dt>gold reached</dt>
          <dd>
            {found} of {found + missed}
          </dd>
        </div>
      </dl>
      <ul className="scan__key">
        <li data-kind="high">earns a lot</li>
        <li data-kind="low">doesn’t</li>
      </ul>
      {round > 0 && <p className="race__small">{PEOPLE - scanned} people left</p>}
      <Leave />
    </div>
  );
}
