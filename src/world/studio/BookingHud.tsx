/** The booking challenge's panels and its running count. */
import { useEffect } from 'react';
import { CaseStudy, LeaveButton, Panel } from '../Panel';
import type { WorldProject } from '../types';
import { bookAgain, nextRound, RACE, ROUNDS, startRound, useBooking } from './booking';

const Leave = () => <LeaveButton>Leave</LeaveButton>;

export function BookingHud({ office }: { office: WorldProject | undefined }) {
  const { stage, round, score, left, note } = useBooking();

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
  const main = (words: string, onClick: () => void) => (
    <div className="race__actions">
      <button type="button" className="hud__start" onClick={onClick} autoFocus>
        {words}
      </button>
      <Leave />
    </div>
  );

  return (
    <>
      {stage === 'run' && (
        <>
          <div className="race__clock race__clock--square">
            {round > 0 && (
              <dl className="race__times">
                <div>
                  <dt>you</dt>
                  <dd>{score.you}</dd>
                </div>
                <div data-who="rival">
                  <dt>red</dt>
                  <dd>{score.red}</dd>
                </div>
                <div data-who="robot">
                  <dt>blue</dt>
                  <dd>{score.blue}</dd>
                </div>
                <div className="race__left">
                  <dt>time</dt>
                  <dd>{left}</dd>
                </div>
              </dl>
            )}
            <Leave />
          </div>
          <p className="hud__tip" role="status">
            {note}
          </p>
        </>
      )}

      {stage === 'brief' && round === 0 && (
        <Panel aside kicker={`part 1 of ${ROUNDS}`} title="One slot, two students.">
          <p>
            You want office hours at 11:00, and so does another student, red. The page checks if the slot is
            free and then takes a moment to save. See what happens when you both press at the same time.
          </p>
          <p className="race__small">
            <span className="hud__keyboard-only">Shooting a slot presses Book.</span>
            <span className="hud__touch-only">Tapping a slot presses Book.</span>
          </p>
          {main('Open the page', startRound)}
        </Panel>
      )}

      {stage === 'result' && (
        <Panel low kicker="the page broke" title="Two students, one chair.">
          <ol className="race__steps">
            <li>You pressed. The slot was free, so the page began to save.</li>
            <li>Red pressed. You weren’t saved yet, so the slot still looked free.</li>
            <li>Both were saved, and both of you show up at 11:00.</li>
          </ol>
          {main('Now with the fix', nextRound)}
        </Panel>
      )}

      {stage === 'brief' && round > 0 && (
        <Panel aside kicker={`part 2 of ${ROUNDS}`} title="First press wins.">
          <p>
            Now the database, the place that keeps the bookings, lets only the first one in. So it’s a race.
            Slots light up when they open. Press Book before red and blue do.
          </p>
          <ul className="booking__rules">
            <li>
              a slot <strong>1</strong>
            </li>
            <li>
              a slot marked x2 <strong>2</strong>
            </li>
            <li>
              pressing too early <strong>you wait</strong>
            </li>
          </ul>
          <p className="race__small">The most points in {RACE} seconds win.</p>
          {main('Start the race', startRound)}
        </Panel>
      )}

      {stage === 'end' && <End office={office} />}
    </>
  );
}

function End({ office }: { office: WorldProject | undefined }) {
  const { score, refused } = useBooking();
  const best = Math.max(score.red, score.blue);
  const won = score.you > best;
  const winner = score.red > score.blue ? 'Red' : 'Blue';
  const title = won
    ? `You won, ${score.you} to ${best}.`
    : score.you === best
      ? `A draw, ${best} each.`
      : `${winner} won, ${best} to ${score.you}.`;
  const rows = [
    ['you', score.you],
    ['red', score.red],
    ['blue', score.blue],
  ] as const;
  return (
    <Panel wide kicker={won ? 'fastest on campus' : 'one more try'} title={title}>
      <table className="race__table">
        <thead>
          <tr>
            <th scope="col">student</th>
            <th scope="col">points</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([who, points]) => (
            <tr key={who}>
              <th scope="row">{who}</th>
              <td data-won={points === Math.max(best, score.you)}>{points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <strong>What it means:</strong>{' '}
        {refused > 0 && `whoever came second was refused, ${refused === 1 ? 'once' : `${refused} times`}. `}
        No slot went to two students, because the database checks and saves in one step.
      </p>
      {office && (
        <p className="race__small">
          The race is made up. {office.title} closes the same gap for a student who presses Book twice: its
          database keeps one open request for each student and slot.
        </p>
      )}
      <div className="race__actions">
        {won && office && <CaseStudy project={office} />}
        <button type="button" className={won ? 'hud__btn' : 'hud__start'} onClick={bookAgain}>
          Play again
        </button>
        {!won && office && <CaseStudy project={office} quiet />}
        <Leave />
      </div>
    </Panel>
  );
}
