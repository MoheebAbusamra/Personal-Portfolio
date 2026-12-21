---
title: Census Income Classifier
pair: tables
order: 1
track: data
summary: Finds the 1 in 12 adults who earn over $50k, and picks the model by what its mistakes cost.
metric:
  value: '-56%'
  label: cost of mistakes compared with contacting nobody
stack: [Python, scikit-learn, imbalanced-learn, MLflow, KMeans]
year: 2026
links:
  repo: https://github.com/MoheebAbusamra/Census-Income-Classifier
accent: '#0F766E'
---

## The problem

A bank wants to offer a premium product to high earners. Only 8.6% of adults in the census data earn more than $50k, so a model that says "nobody" is right 91.4% of the time and is useless. A missed high earner is a lost sale and costs five times a wasted call. Every model is judged by that cost.

## What I built

A seven stage pipeline. Stratified split first, with the test part touched once at the end. Cleaning took 40 raw features down to 21 without leakage. KMeans added a customer segment feature that every final model chose to keep. Undersampling at 1 to 2 gave the lowest cost for every model. Each model got its own grid search and forward or backward feature selection, and every run went to MLflow. Bagging, Random Forest, AdaBoost and Stacking were built on top and checked with a bias and variance breakdown.

## The result

An RBF SVM on 10 features finds 75% of high earners. 44% of the people it flags really are high earners, five times the base rate. It cuts the cost of mistakes by 56% against contacting nobody and 79% against contacting everyone. ROC-AUC is 0.916.
