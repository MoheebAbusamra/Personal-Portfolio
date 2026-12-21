---
title: Census Income Classifier
pair: tables
order: 1
track: data
summary: Finds the 1 in 12 adults who earn over $50k, and picks the model by what its mistakes cost.
metric:
  value: '-56%'
  label: cost of mistakes compared with contacting nobody
card:
  line: Finds the 1 in 12 adults who earn over $50k.
  unit: cost of mistakes
stack: [Python, scikit-learn, imbalanced-learn, mlxtend, MLflow]
year: 2026
links:
  repo: https://github.com/MoheebAbusamra/Census-Income-Classifier
accent: '#0F766E'
decision:
  title: 'Judge models by cost, not by accuracy'
  choice: 'Every model and every cutoff is picked by what its mistakes cost. A missed high earner counts five times a wasted contact.'
  over: 'Accuracy. Saying “no” to everyone already scores 91.4%. The untuned Decision Tree found almost half of the high earners and still scored lower, at 90.6%.'
  last: 'What didn’t work'
  fails: 'Class weights. They found the most high earners, about 85%, but with so many false alarms that simply leaving out part of the majority was cheaper for every model.'
---

## The problem

Picture a bank with a premium product to offer and census-style facts about each person. It has to decide whom to contact. Only 8.6% of the 143,531 adults in the data earn more than $50k, so a model that always says "no" is right 91.4% of the time and finds nobody.

The two mistakes are not equal either. I assumed a missed high earner costs five times a wasted contact, and judged every model by that cost.

## What I built

A seven stage pipeline on the 1994 and 1995 US census surveys. The data was split first and the test part was used once, at the end. Cleaning took 40 raw features down to 21, with every rule decided on the training part only.

KMeans then sorted people into six segments by the kind of income they have. It never saw the answer, yet the feature selection of all three base models chose to keep the segment.

I compared class weights, undersampling and SMOTE-NC. Undersampling to one high earner for every two others gave the lowest cost for every base model. Logistic Regression, a Decision Tree and an SVM each got their own tuning and their own features. Bagging, Random Forest, AdaBoost and Stacking were built on top of them. MLflow holds 209 tuning runs.

## The result

An SVM on 10 features finds 75% of the high earners in 28,778 people it never saw. 44% of the people it flags really are high earners, five times the base rate. It cuts the cost of mistakes by 56% against contacting nobody and by 79% against contacting everyone.

SVM, Stacking and AdaBoost finish within 2% of each other. SVM won by a rule I fixed before looking at the test data.

## What I learned

Handling the imbalance mattered more than the choice of model. Undersampling cut the cost by up to 36%, while tuning, feature selection and ensembles together added about 0.015 PR-AUC to the strong models. Very different models ended up with almost the same score, so the limit is the information in the data.

The incomes are from the nineties and the five to one cost is my assumption, so this shows a method. It is not a model for today.
