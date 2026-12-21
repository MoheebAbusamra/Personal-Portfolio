/**
 * The cutoff decision from the Census project, small enough to play with.
 *
 * The people are made up. Their scores come from two bell curves placed so that
 * the best cutoff gives the project's real test result: 28,778 people, 2,475 of
 * them high earners, and mistakes that cost 5,468. The game and the case study
 * both use this file.
 */

/** A missed high earner costs five wasted contacts. That is the project's own assumption. */
export const MISS = 5;
export const TEST = { people: 28778, high: 2475, cost: 5468 };
export const TEST_POINTS = TEST.high * MISS - TEST.cost;

/** How far apart the two groups are, in widths of the curve. */
const APART = 2.012;

/** The share of a normal distribution below x. */
export function below(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const poly =
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const tail = Math.exp((-x * x) / 2) * 0.3989422804 * poly;
  return x > 0 ? 1 - tail : tail;
}

/** The other way around, close enough by halving. */
export function quantile(p: number): number {
  let low = -5;
  let high = 5;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (below(mid) < p) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export interface Outcome {
  /** High earners who got a call, and those who did not. */
  found: number;
  missed: number;
  /** Calls to people who are not. */
  wasted: number;
  cost: number;
  /** The same trade counted upwards: five for a high earner reached, minus one for a wasted call. */
  points: number;
  accuracy: number;
}

export function outcome(people: number, high: number, missed: number, wasted: number): Outcome {
  return {
    found: high - missed,
    missed,
    wasted,
    cost: missed * MISS + wasted,
    points: (high - missed) * MISS - wasted,
    accuracy: 1 - (missed + wasted) / people,
  };
}

/** What a cutoff would do to everyone in the project's test. */
export function onTest(cutoff: number): Outcome {
  const missed = Math.round(TEST.high * below(cutoff - APART));
  const wasted = Math.round((TEST.people - TEST.high) * (1 - below(cutoff)));
  return outcome(TEST.people, TEST.high, missed, wasted);
}

/** Calling nobody at all. */
export const NOBODY = outcome(TEST.people, TEST.high, TEST.high, 0);

export interface Person {
  score: number;
  high: boolean;
}

/** A crowd with the right shape however small it is, in a random order. */
export function crowd(size: number, high: number, random = Math.random): Person[] {
  const spread = (count: number, shift: number, isHigh: boolean) =>
    Array.from({ length: count }, (_, i): Person => {
      const jitter = 0.5 + (random() - 0.5) * 0.7;
      return { score: quantile((i + jitter) / count) + shift, high: isHigh };
    });
  const all = [...spread(size - high, 0, false), ...spread(high, APART, true)];
  for (let i = all.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [all[i], all[k]] = [all[k]!, all[i]!];
  }
  return all;
}

/** The scale the visitor sees: 21 steps from calling everyone to calling nobody. */
export const STEPS = 21;
export const cutoffAt = (step: number) => -1.55 + step * 0.245;
/** The step a score falls on. */
export const stepOf = (score: number) =>
  Math.max(0, Math.min(STEPS - 1, Math.floor((score - cutoffAt(0)) / 0.245)));
