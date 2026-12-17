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
---

## The problem

PPO is the default algorithm for teaching simulated robots to move, but its settings are often copied without checking what each one does.

## What I built

A PPO implementation with separate actor and critic networks, trained on InvertedPendulum, Hopper, Walker2d and HalfCheetah. Eight experiments each change one setting from a published baseline: clip range, update epochs, steps per iteration and normalization. Three seeds each, with TensorBoard logs, saved models and PPO diagnostics.

## The result

InvertedPendulum is solved at 1000. Hopper reaches 2532 ± 481. No single setting won everywhere, and the clip limit was not strictly enforced, with probability ratios reaching 7.8 against limits of 1.3.
