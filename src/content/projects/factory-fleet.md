---
title: Factory Delivery Fleet
pair: robots
order: 2
track: ai
summary: Two robots deliver parts across a simulated factory, first with a map, then with a learned policy.
metric:
  value: '68%'
  label: validation success after PSO tuning, up from 30%
card:
  line: Two robots deliver parts through narrow factory aisles.
  unit: success, up from 30%
stack: [ROS 2, Gazebo, Python, C, Rust, PyQt5]
year: 2026
links:
  repo: https://github.com/MoheebAbusamra/Multi-Robot-Factory-Delivery-ROS2
accent: '#0369A1'
---

## The problem

A factory needs parts delivered by two robots that share narrow aisles, handle urgent jobs and avoid each other.

## What I built

Phase one is classic robotics in ROS 2 Jazzy and Gazebo Harmonic. ICP localization, A* planning, Pure Pursuit and PID control, a priority-based fleet manager, a traffic manager and a PyQt5 operator dashboard. Phase two drops the map. Double DQN and PPO policies, with the same weights running bit for bit in Python, C and Rust, and particle swarm optimization to tune them.

## The result

PSO tuning lifted validation success from 30% to 68%, measured over 5 seeds with 95% confidence intervals. The compiled policies decide in 5 to 8 microseconds.
