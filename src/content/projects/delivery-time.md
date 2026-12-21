---
title: Delivery Time Prediction
pair: tables
order: 2
track: data
summary: Predicts how many minutes a food order takes, from 45,593 real deliveries.
metric:
  value: '3.86 min'
  label: RMSE of the final model, with R² of 0.83
stack: [Python, scikit-learn, pandas, MLflow]
year: 2026
team: Team project
links:
  repo: https://github.com/MoheebAbusamra/MachineLearning-RegressionProject-DeliveryTimePrediction
accent: '#C2410C'
---

## The problem

Customers want an honest arrival time. The data had traps: missing values hidden as text, and 3,640 restaurants sitting at latitude 0 and longitude 0.

## What I built

An audit that found and fixed the hidden missing values. Distance and time of day features engineered from raw coordinates and timestamps. A stratified regression split, consensus feature selection across several methods, and grid-searched models, all tracked in MLflow.

## The result

Gradient Boosting predicts delivery time within 3.86 minutes RMSE with R² of 0.83, a 59% lower error than the baseline that always guesses the average.
