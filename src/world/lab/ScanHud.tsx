/** The scanner's panels and its running count. */
import { useEffect } from 'react';
import { NOBODY, onTest, cutoffAt, TEST } from '@/lib/cutoff';
import { CaseStudy, LeaveButton, Panel } from '../Panel';
import type { WorldProject } from '../types';
import { HIGH, nextRound, PEOPLE, ROUNDS, scanAgain, startRound, useScan } from './scan';

const TEXT = [
  {
    name: 'Be right',
    brief: `${PEOPLE} people ride past a scanner that gives each one a score. From your cutoff on, they get a call. Only ${HIGH} of them earn more than $50k, and those are the ones to reach. This round counts how often you decide right.`,
  },
  {
    name: 'Count the cost',
    brief:
      'A new crowd and a new rule. A missed high earner costs 5, a wasted call costs 1. Keep the total as low as you can.',
  },
] as const;

const percent = (k: number) => `${(k * 100).toFixed(1)}%`;
const number = (n: number) => n.toLocaleString('en-US');
const Leave = () => <LeaveButton>Leave</LeaveButton>;

export function ScanHud({ census }: { census: WorldProject | undefined }) {
  const { stage, round, results } = useScan();
  const text = TEXT[round]!;

  // Enter or E presses the panel's main button
  useEffect(() => {
    if (stage !== 'brief' && stage !== 'result') return;
    const onKey = (e: KeyboardEvent) => {
      const focused = document.activeElement instanceof HTMLButtonElement;
      if (e.repeat || (e.code !== 'KeyE' && (e.code !== 'Enter' || focused))) return;
      if (stage === 'brief') startRound();
      else nextRound();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  if (stage === 'off') return null;
  const last = results[round];
  const mine = onTest(cutoffAt(results[ROUNDS - 1]?.cutoff ?? 0));

  return (
    <>
      {stage === 'run' && <Count />}

      {stage === 'brief' && (
        <Panel aside kicker={`round ${round + 1} of ${ROUNDS}`} title={text.name}>
          <p>{text.brief}</p>
          <p className="race__small">
            <span className="hud__keyboard-only">Shoot a plate on the scale to move the cutoff there.</span>
            <span className="hud__touch-only">Tap a plate on the scale to move the cutoff there.</span>
          </p>
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={startRound} autoFocus>
              Start the belt
            </button>
            <Leave />
          </div>
        </Panel>
      )}

      {stage === 'result' && last && (
        <Panel
          low
          kicker={`round ${round + 1} of ${ROUNDS}: ${text.name.toLowerCase()}`}
          title={
            round === 0
              ? `You were right ${percent(last.outcome.accuracy)} of the time.`
              : `Your mistakes cost ${last.outcome.cost}.`
          }
        >
          <p>
            {round === 0
              ? `You reached ${last.outcome.found} of the ${HIGH} high earners. Calling nobody is right ${percent(1 - HIGH / PEOPLE)} of the time and reaches none of them.`
              : `You missed ${last.outcome.missed} and wasted ${last.outcome.wasted} calls. Calling nobody costs ${HIGH * 5}, calling everyone costs ${PEOPLE - HIGH}.`}
          </p>
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={nextRound} autoFocus>
              {round + 1 < ROUNDS ? 'Next round' : 'See the result'}
            </button>
            <Leave />
          </div>
        </Panel>
      )}

      {stage === 'end' && (
        <Panel wide kicker={`your cutoff on ${number(TEST.people)} people`} title={verdict(mine.cost)}>
          <table className="race__table">
            <thead>
              <tr>
                <th scope="col">who decides</th>
                <th scope="col">right</th>
                <th scope="col">cost</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">call nobody</th>
                <td>{percent(NOBODY.accuracy)}</td>
                <td>{number(NOBODY.cost)}</td>
              </tr>
              <tr>
                <th scope="row">you</th>
                <td>{percent(mine.accuracy)}</td>
                <td data-won="true">{number(mine.cost)}</td>
              </tr>
              <tr>
                <th scope="row">Moheeb’s model</th>
                <td>89.7%</td>
                <td>{number(TEST.cost)}</td>
              </tr>
            </tbody>
          </table>
          <p>
            Calling nobody is right more often than the model and costs more than twice as much. That is why
            the model was chosen by the cost of its mistakes.
          </p>
          <p className="race__small">
            The people on the belt are made up. The last row is the project’s real test result, and the scores
            here are shaped to match it.
          </p>
          <div className="race__actions">
            {census && <CaseStudy project={census} />}
            <button type="button" className="hud__btn" onClick={scanAgain}>
              Play again
            </button>
            <Leave />
          </div>
        </Panel>
      )}
    </>
  );
}

function verdict(cost: number) {
  const more = cost / TEST.cost - 1;
  if (more < 0.01) return 'You found the model’s own cutoff.';
  if (more < 0.1) return `Only ${Math.round(more * 100)}% more expensive than the model.`;
  return 'Accuracy was the wrong goal.';
}

function Count() {
  const { round, scanned, found, missed, wasted } = useScan();
  const right = scanned ? 1 - (missed + wasted) / scanned : 1;
  return (
    <div className="race__clock">
      <dl className="race__times">
        {round === 0 ? (
          <div>
            <dt>right</dt>
            <dd>{(right * 100).toFixed(0)}%</dd>
          </div>
        ) : (
          <div>
            <dt>cost</dt>
            <dd key={missed} className="race__hit">
              {missed * 5 + wasted}
            </dd>
          </div>
        )}
        <div data-who="robot">
          <dt>reached</dt>
          <dd>
            {found} of {found + missed}
          </dd>
        </div>
      </dl>
      <p className="race__small">
        {PEOPLE - scanned} people left, {missed} missed, {wasted} wasted
      </p>
      <Leave />
    </div>
  );
}
