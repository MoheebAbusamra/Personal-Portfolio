/**
 * The test scores of all 96 PPO runs, and what is needed to draw them. The
 * numbers come from the project's own logs (tools/evidence/ppo.py collects them).
 */
import data from '@/data/ppo-runs.json';

export const ROBOTS = [
  { id: 'Hopper', name: 'Hopper', what: 'one leg that hops' },
  { id: 'Walker2d', name: 'Walker2d', what: 'two legs that walk' },
  { id: 'HalfCheetah', name: 'HalfCheetah', what: 'a flat cheetah that runs' },
  { id: 'InvertedPendulum', name: 'Pendulum', what: 'a pole on a cart' },
] as const;

export type Robot = (typeof ROBOTS)[number]['id'];

export const SETTINGS = [
  { id: 'clip_0.3', name: 'Bigger steps', change: 'clip 0.3', found: 'Fast on some seeds, stuck on others.' },
  {
    id: 'clip_0.1',
    name: 'Smaller steps',
    change: 'clip 0.1',
    found: 'Too careful to learn in the time it had.',
  },
  {
    id: 'iter_1024',
    name: 'Update twice as often',
    change: '1,024 steps',
    found: 'More updates helped more than the extra noise hurt.',
  },
  {
    id: 'iter_4096',
    name: 'Update half as often',
    change: '4,096 steps',
    found: 'Only 73 updates in the whole run, which is too few.',
  },
  {
    id: 'epochs_20',
    name: 'Learn longer per batch',
    change: '20 epochs',
    found: 'The policy gets sure of itself too early.',
  },
  {
    id: 'epochs_5',
    name: 'Learn shorter per batch',
    change: '5 epochs',
    found: 'It takes less from every batch.',
  },
  {
    id: 'no_norm',
    name: 'Raw numbers',
    change: 'no normalization',
    found: 'The critic has to guess huge raw scores, and the policy suffers for it.',
  },
] as const;

export type Setting = (typeof SETTINGS)[number]['id'];

/** The chart's limits for each robot. Every run got 300,000 steps, the pendulum 50,000. */
export const AXES: Record<Robot, { top: number; every: number; steps: number }> = {
  Hopper: { top: 3500, every: 1000, steps: 300_000 },
  Walker2d: { top: 3500, every: 1000, steps: 300_000 },
  HalfCheetah: { top: 2500, every: 1000, steps: 300_000 },
  InvertedPendulum: { top: 1100, every: 500, steps: 50_000 },
};

export interface Run {
  steps: number[];
  /** Test score at each step, one row for each of the three seeds. */
  seeds: number[][];
  /** The score each seed ended on, their mean and their standard deviation. */
  final: number[];
  mean: number;
  spread: number;
}

export const run = (robot: Robot, setting: Setting | 'baseline'): Run => data.robots[robot][setting];

export interface Curve {
  /** The mean of the three seeds. */
  line: string;
  /** From the worst seed to the best one. */
  band: string;
  mean: number[];
}

/** Paths in a box of 100 by 100, stretched by the page. */
export function curve(robot: Robot, { steps, seeds }: Run): Curve {
  const { top, steps: end } = AXES[robot];
  const x = (i: number) => ((steps[i]! / end) * 100).toFixed(2);
  const y = (score: number) => (100 - (Math.max(0, Math.min(top, score)) / top) * 100).toFixed(2);
  const at = steps.map((_, i) => seeds.map((seed) => seed[i]!));
  const mean = at.map((scores) => scores.reduce((sum, s) => sum + s, 0) / scores.length);
  const high = at.map((scores, i) => `${x(i)},${y(Math.max(...scores))}`);
  const low = at.map((scores, i) => `${x(i)},${y(Math.min(...scores))}`).reverse();
  return {
    line: `M${mean.map((m, i) => `${x(i)},${y(m)}`).join('L')}`,
    band: `M${[...high, ...low].join('L')}Z`,
    mean,
  };
}
