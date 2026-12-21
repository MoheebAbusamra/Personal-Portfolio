---
title: Delivery Time Prediction
pair: tables
order: 2
track: data
summary: Predicts how many minutes a food order takes, from 45,593 real deliveries.
metric:
  value: '3.86 min'
  label: RMSE of the final model, with R² of 0.83
card:
  line: Predicts how long a food order takes to arrive.
  unit: model error, RMSE
stack: [Python, scikit-learn, pandas, mlxtend, MLflow]
year: 2026
team: Team of 2
links:
  repo: https://github.com/MoheebAbusamra/MachineLearning-RegressionProject-DeliveryTimePrediction
accent: '#1D5FD1'
decision:
  title: 'Drop a feature only when three methods agree'
  choice: 'Mutual information, forward selection and backward selection each vote. A feature goes only when all three reject it, which took out 2 of 17.'
  over: 'Trusting the two selection searches alone. They judge through a straight line, so they would also have dropped the type of order and the city.'
  last: 'What didn’t work'
  fails: 'Tuning the linear model. Every setting we tried ended at the same 5.97 minutes or worse, because a straight line can’t follow times that move in steps.'
---

## The problem

A delivery app has to promise an arrival time before the food leaves the kitchen. The data covers 45,593 orders in 22 Indian cities, taking between 10 and 54 minutes each.

It was messier than it looked. Missing values were stored as text, so pandas reported none. 91 records had drivers that look made up, aged 15 with a rating of 1 or aged 50 with a rating of 6. 3,640 restaurants sat at latitude 0 and longitude 0.

## What we built

An audit came first, and every fix has a reason. The restaurants at zero had their customers shifted the same way, so the distance between the two was still right and the orders could stay. Orders with no festival value all took 10 to 14 minutes, so a missing category became its own category.

From the raw coordinates and timestamps we built distance, order hour, meal period and city. A feature was dropped only when mutual information, forward selection and backward selection all rejected it, which left 15 of 17.

Four models from different families were tuned with 5-fold cross-validation. The split kept short, medium and long deliveries in equal shares on both sides. MLflow holds all 74 runs.

## The result

Gradient Boosting has an RMSE of 3.86 minutes and an R² of 0.83 on 9,119 orders it never saw. 82% of its predictions land within 5 minutes. Its error is 59% lower than always guessing the average.

## What we learned

Delivery time moves in steps, and conditions act together. In sunny weather traffic barely matters. In fog or cloud a traffic jam pushes the average to 37 minutes. Trees can follow those steps and a straight line cannot, which is why Linear Regression came last of the four.

Some patterns look generated, such as times that move in 5 minute steps. Knowing how long the restaurant takes to cook would probably help more than a bigger model.
