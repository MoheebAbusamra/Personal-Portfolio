/** The booking challenge's panels and its running count. */
import { useEffect } from 'react';
import { CaseStudy, LeaveButton, Panel } from '../Panel';
import type { WorldProject } from '../types';
import { bookAgain, nextRound, ROUNDS, RUSH, startRound, useBooking } from './booking';

const TEXT = [
  {
    name: 'A simple page',
    brief:
      'This booking page looks if the slot is free, then saves the booking half a second later. Get two students into the same slot.',
    keys: 'Click fast, or hold for a strong shot that sends five requests at once.',
    touch: 'Tap fast, or hold for a strong shot that sends five requests at once.',
  },
  {
    name: 'The database holds the rule',
    brief: `Now the storage itself allows one booking for each slot, whoever asks first. You have ${RUSH} seconds, and two kiosks fire with you. Cancelled slots open again. Try to book one twice.`,
    keys: 'Shoot the slots as fast as you can.',
    touch: 'Tap the slots as fast as you can.',
  },
] as const;

const Leave = () => <LeaveButton>Leave</LeaveButton>;

export function BookingHud({ office }: { office: WorldProject | undefined }) {
  const { stage, round, sent, refused, booked, most, broke, note, left } = useBooking();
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

  return (
    <>
      {stage === 'run' && (
        <>
          <div className="race__clock">
            <dl className="race__times">
              <div>
                <dt>requests</dt>
                <dd>{sent}</dd>
              </div>
              <div data-who="robot">
                <dt>{round === 0 ? 'in the slot' : 'refused'}</dt>
                <dd>{round === 0 ? most : refused}</dd>
              </div>
              {round > 0 && (
                <div data-who="robot">
                  <dt>seconds</dt>
                  <dd>{left}</dd>
                </div>
              )}
            </dl>
            <Leave />
          </div>
          <p className="hud__tip" role="status">
            {note}
          </p>
        </>
      )}

      {stage === 'brief' && (
        <Panel aside kicker={`round ${round + 1} of ${ROUNDS}`} title={text.name}>
          <p>{text.brief}</p>
          <p className="race__small">
            <span className="hud__keyboard-only">{text.keys}</span>
            <span className="hud__touch-only">{text.touch}</span>
          </p>
          <div className="race__actions">
            <button type="button" className="hud__start" onClick={startRound} autoFocus>
              Open the bookings
            </button>
            <Leave />
          </div>
        </Panel>
      )}

      {stage === 'result' && (
        <Panel
          low
          kicker={`round ${round + 1} of ${ROUNDS}: ${text.name.toLowerCase()}`}
          title={
            round === 0
              ? `You broke it. ${broke} students, one slot.`
              : `${sent} requests. No slot was booked twice.`
          }
        >
          <p>
            {round === 0
              ? 'Every request looked before the first one was saved, so all of them saw a free slot.'
              : `${booked} bookings went through and ${refused} requests bounced off.`}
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
        <Panel wide kicker={`you sent ${sent} requests`} title="Two students can’t take the same slot.">
          <table className="race__table">
            <thead>
              <tr>
                <th scope="col">who holds the rule</th>
                <th scope="col">students in one slot</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">the page</th>
                <td>{broke}</td>
              </tr>
              <tr>
                <th scope="row">the database</th>
                <td data-won="true">1</td>
              </tr>
            </tbody>
          </table>
          {office && (
            <p>
              {office.title} uses the same idea. There a PostgreSQL index refuses a second open request from
              the same student for a slot, however fast they press. The real project has{' '}
              <strong>{office.metric.value}</strong> {office.metric.label}.
            </p>
          )}
          <div className="race__actions">
            {office && <CaseStudy project={office} />}
            <button type="button" className="hud__btn" onClick={bookAgain}>
              Play again
            </button>
            <Leave />
          </div>
        </Panel>
      )}
    </>
  );
}
