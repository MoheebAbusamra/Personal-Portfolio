---
title: Factory Delivery Fleet
pair: robots
order: 2
track: ai
summary: Two robots deliver parts across a simulated factory, first with a map, then with a learned policy.
metric:
  value: '68%'
  label: success of Double DQN on validation halls after tuning, up from 30%
card:
  line: Two robots deliver parts through narrow factory aisles.
  unit: success, up from 30%
stack: [ROS 2, Gazebo, Python, C, Rust, PyQt5]
year: 2026
links:
  repo: https://github.com/MoheebAbusamra/Multi-Robot-Factory-Delivery-ROS2
accent: '#0369A1'
decision:
  title: 'Train everything with five seeds'
  choice: 'Each learner is trained five times from different seeds and compared by its mean, on 640 trips through halls it has never seen.'
  over: 'My first comparison, with one seed each. It said PPO wins in Python and Double DQN in C. That was luck. With five seeds neither one is clearly better.'
  last: 'What didn’t work'
  fails: 'Beating the map. On the real factory map, A* finishes 81 to 100% of the trips and the best tuned policy 59 to 89%. It sees only the current scan, so it stalls behind long obstacles.'
---

## The problem

A factory needs parts delivered by two robots that share narrow aisles, handle urgent jobs and avoid each other.

## What I built

Phase one is classic robotics in ROS 2 Jazzy and Gazebo Harmonic. ICP localization, A* planning, Pure Pursuit and PID control, a priority-based fleet manager, a traffic manager and a PyQt5 operator dashboard. Phase two drops the map. Double DQN and PPO policies, with the same weights running bit for bit in Python, C and Rust, and particle swarm optimization to tune them.

## The result

Particle swarm tuning lifted Double DQN from 30% to 68% success on the validation halls, the ones used for tuning. Part of that jump is one training seed that failed completely with the default settings.

The fair test is on halls no policy had seen, with five training seeds. There, tuning added 5 to 17 points for three of the four learners and next to nothing for the fourth. The compiled policies decide in 5 to 8 microseconds.
