---
title: PPO on MuJoCo
pair: robots
order: 1
track: ai
summary: A study of how PPO settings change what a simulated robot learns, over 96 training runs.
metric:
  value: '96'
  label: training runs across 4 robots and 3 seeds
card:
  line: How PPO settings change what a simulated robot learns.
  unit: training runs
stack: [Python, PyTorch, Gymnasium, MuJoCo, TensorBoard]
year: 2026
links:
  repo: https://github.com/MoheebAbusamra/PPO-ReinforcementLearning-MuJoCo
accent: '#3D5A80'
decision:
  title: 'Change one setting at a time, three seeds each'
  choice: 'Every experiment differs from the baseline in a single setting and runs with three seeds, so a difference has one possible cause.'
  over: 'Trusting single runs. With bigger steps on Hopper, the three seeds ended at 600, 1,018 and 3,163. One run could have told any story.'
  last: 'What didn’t work'
  fails: 'Updating half as often. That left 73 updates in 300,000 steps, and one HalfCheetah seed never learned to run at all. Three seeds are also few, so small differences stay open.'
---

## The problem

PPO is the default algorithm for teaching simulated robots to move, but its settings are often copied without checking what each one does.

## What I built

A PPO implementation with separate actor and critic networks, trained on InvertedPendulum, Hopper, Walker2d and HalfCheetah. Eight experiments each change one setting from a published baseline: clip range, update epochs, steps per iteration and normalization. Three seeds each, with TensorBoard logs, saved models and PPO diagnostics.

## The result

InvertedPendulum is solved at 1000. Hopper reaches 2,531 ± 481. No single setting won everywhere, and the clip limit was not strictly enforced, with probability ratios reaching 7.8 against limits of 1.3.
