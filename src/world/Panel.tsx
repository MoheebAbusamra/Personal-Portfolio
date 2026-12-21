/** The panels of a challenge, in HTML over the canvas. */
import type { ReactNode } from 'react';
import { behindPad, challengeOf, leaveChallenge, useChallenge } from './challenge';
import { markLeavingForProject, pose } from './save';
import type { WorldProject } from './types';

export function Panel({
  kicker,
  title,
  low = false,
  aside = false,
  wide = false,
  children,
}: {
  kicker: string;
  title: string;
  /** A little narrower, so the floor behind it can be seen. */
  low?: boolean;
  /** Moves to the right on wide screens, clear of the middle. */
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

export function LeaveButton({ children }: { children: ReactNode }) {
  return (
    <button type="button" className="hud__btn" onClick={leaveChallenge}>
      {children}
    </button>
  );
}

/** The next visit continues beside the ring, not in the middle of the challenge. */
export function CaseStudy({ project, quiet = false }: { project: WorldProject; quiet?: boolean }) {
  const go = () => {
    const challenge = challengeOf(useChallenge.getState().active);
    leaveChallenge();
    if (challenge) Object.assign(pose, behindPad(challenge), { yaw: Math.PI });
    markLeavingForProject();
  };
  return (
    <a className={quiet ? 'hud__btn' : 'hud__start'} href={project.href} data-astro-reload onClick={go}>
      Open the case study
    </a>
  );
}
