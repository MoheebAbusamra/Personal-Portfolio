/** The booking challenge's panels and its running count. */
import { useEffect } from 'react';
import { CaseStudy, LeaveButton, Panel } from '../Panel';
import type { WorldProject } from '../types';
import { bookAgain, nextRound, ROUNDS, RUSH, startRound, useBooking } from './booking';

const Leave = () => <LeaveButton>Leave</LeaveButton>;

export function BookingHud({ office }: { office: WorldProject | undefined }) {
  const { stage, round, sent, refused, saved, broke, note, left } = useBooking();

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
          <div className="race__clock">
            <dl className="race__times">
              {round === 0 && (
                <div>
                  <dt>presses</dt>
                  <dd>{sent}</dd>
                </div>
              )}
              <div>
                <dt>saved</dt>
                <dd>{saved}</dd>
              </div>
              {round > 0 && (
                <>
                  <div data-who="robot">
                    <dt>refused</dt>
                    <dd>{refused}</dd>
                  </div>
                  <div data-who="robot">
                    <dt>seconds</dt>
                    <dd>{left}</dd>
                  </div>
                </>
              )}
            </dl>
            <Leave />
          </div>
          <p className="hud__tip" role="status">
            {note}
          </p>
        </>
      )}

      {stage === 'brief' && round === 0 && (
        <Panel aside kicker={`round 1 of ${ROUNDS}`} title="Press Book twice.">
          <p>
            You’re a student booking office hours at 11:00. The page is slow and nothing seems to happen, so
            you press Book again. Can you get the same request in twice?
          </p>
          <p className="race__small">
            <span className="hud__keyboard-only">
              Each shot at the slot is one press. Shoot again before the first one is saved.
            </span>
            <span className="hud__touch-only">
              Each tap on the slot is one press. Tap again before the first one is saved.
            </span>
          </p>
          {main('Open the page', startRound)}
        </Panel>
      )}

      {stage === 'result' && (
        <Panel low kicker="you broke the page" title={`Your request got in ${broke} times.`}>
          <ol className="race__steps">
            <li>You pressed. The page found no earlier request and began to save.</li>
            <li>You pressed again. The first wasn’t saved yet, so the page still found nothing.</li>
            <li>
              {broke === 2 ? 'Both' : `All ${broke}`} were saved, so the instructor gets {broke} copies.
            </li>
          </ol>
          {main('Now with the fix', nextRound)}
        </Panel>
      )}

      {stage === 'brief' && round > 0 && (
        <Panel aside kicker={`round 2 of ${ROUNDS}`} title="Now with one rule.">
          <p>
            The page no longer looks first. The database, the place that keeps the requests, now has a rule:
            one request for each student and time. It checks while it saves, so there’s no gap to slip
            through.
          </p>
          <p className="race__small">Press Book as often as you can for {RUSH} seconds.</p>
          {main('Try it again', startRound)}
        </Panel>
      )}

      {stage === 'end' && (
        <Panel wide kicker="what it means" title="One request, however often you press.">
          <table className="race__table">
            <thead>
              <tr>
                <th scope="col">who checks</th>
                <th scope="col">your request got in</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">the page, before it saves</th>
                <td>{broke} times</td>
              </tr>
              <tr>
                <th scope="row">the database, while it saves</th>
                <td data-won="true">
                  once, in {sent} {sent === 1 ? 'press' : 'presses'}
                </td>
              </tr>
            </tbody>
          </table>
          {office && (
            <p>
              {office.title} works like the second one. A slow connection and an impatient student never fill
              an instructor’s inbox with copies.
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
