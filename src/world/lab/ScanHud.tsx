/** The scanner's panels and its running count. */
import { useEffect } from 'react';
import { MISS, NOBODY, TEST, TEST_POINTS } from '@/lib/cutoff';
import { CaseStudy, LeaveButton, Panel } from '../Panel';
import type { WorldProject } from '../types';
import { PEOPLE, ROUNDS, scanAgain, startRound, useScan } from './scan';

const number = (n: number) => n.toLocaleString('en-US').replace('-', '−');
const Leave = () => <LeaveButton>Leave</LeaveButton>;

export function ScanHud({ census }: { census: WorldProject | undefined }) {
  const { stage, round, note } = useScan();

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

      {stage === 'brief' && round > 0 && (
        <Panel aside kicker={`${PEOPLE} people in ${ROUNDS} groups`} title="Beat the other bank.">
          <p>
            It calls the same people with a line of its own, the red one. The model guesses too high for one
            group and too low for the next, so keep moving your line to where the gold lands. The other bank
            always notices late.
          </p>
          <Rules />
          <p className="race__small">The most points win.</p>
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={startRound} autoFocus>
              Start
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

function verdict(you: number, rival: number) {
  if (you > rival) return `You won, ${number(you)} to ${number(rival)}.`;
  if (you < rival) return `The other bank won, ${number(rival)} to ${number(you)}.`;
  return `A draw, ${number(you)} each.`;
}

const ABOUT = ['as in the practice', 'guessed too high', 'guessed too low', 'the surprise'];

function End({ census }: { census: WorldProject | undefined }) {
  const { points, groups } = useScan();
  const won = points.you > points.rival;
  return (
    <Panel
      wide
      kicker={won ? 'your line moved first' : 'the other bank was closer'}
      title={verdict(points.you, points.rival)}
    >
      <table className="race__table">
        <thead>
          <tr>
            <th scope="col">group</th>
            <th scope="col">you</th>
            <th scope="col">other bank</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g, i) => (
            <tr key={ABOUT[i]}>
              <th scope="row">
                {i + 1}, {ABOUT[i]}
              </th>
              <td data-won={g.you > g.rival}>{number(g.you)}</td>
              <td data-won={g.rival > g.you}>{number(g.rival)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <strong>What it means:</strong> a model gives a guess, and somebody still has to choose where to act
        on it. The best line moves when the people change.
      </p>
      <p className="race__small">
        This contest is made up. In Moheeb’s project the line was chosen the same way, by what the calls are
        worth: {number(TEST_POINTS)} points on {number(TEST.people)} test people. Calling nobody would be
        right {Math.round(NOBODY.accuracy * 100)}% of the time and make 0.
      </p>
      <div className="race__actions">
        {won && census && <CaseStudy project={census} />}
        <button type="button" className={won ? 'hud__btn' : 'hud__start'} onClick={scanAgain}>
          Play again
        </button>
        {!won && census && <CaseStudy project={census} quiet />}
        <Leave />
      </div>
    </Panel>
  );
}

function Count() {
  const { round, group, points, done } = useScan();
  return (
    <div className="race__clock race__clock--low">
      <dl className="race__times">
        <div>
          <dt>you</dt>
          <dd>{number(points.you)}</dd>
        </div>
        {round > 0 && (
          <div data-who="rival">
            <dt>other bank</dt>
            <dd>{number(points.rival)}</dd>
          </div>
        )}
      </dl>
      <ul className="scan__key">
        <li data-kind="high">earns a lot</li>
        <li data-kind="low">doesn’t</li>
      </ul>
      {round > 0 && (
        <p className="race__small">
          group {group + 1} of {ROUNDS}, {PEOPLE - done} people left
        </p>
      )}
      <Leave />
    </div>
  );
}
