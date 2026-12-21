---
title: OfficeOurs
pair: products
order: 1
track: fullstack
summary: Office hours without the hallway queue. Book a slot, join a live queue, check in with a QR code.
metric:
  value: '136'
  label: passing tests across a 37 endpoint API
card:
  line: Office hours without the hallway queue.
  unit: passing tests
stack: [React, Express, Supabase, PostgreSQL, AWS Lambda, Gemini]
year: 2026
team: Team of 3
links:
  repo: https://github.com/MoheebAbusamra/OfficeOurs
  live: https://officeours.vercel.app
accent: '#590A1C'
decision:
  title: 'Let the database refuse duplicates'
  choice: 'A partial unique index in PostgreSQL allows one open request for each student and slot. The API turns the refusal into a clear message.'
  over: 'Checking first and saving after. Two presses at the same moment can both pass the check before either one is saved.'
  last: 'The catch'
  fails: 'An index like this can’t compare times that overlap. So the API checks those, once when a student picks a time and again when the instructor confirms.'
---

## The problem

Students wait in hallways for office hours that run late or never happen. Instructors have no view of who is coming or why.

## What I built

Conflict-free booking, a live queue ordered by booked time, QR code check-in, meeting history and an instructor dashboard. An AI FAQ check with Gemini answers common questions before a student books. The API has 37 endpoints documented with OpenAPI over a 14 table PostgreSQL schema that keeps rules in the database, like one open request for each student and slot.

## The result

The same codebase deploys two ways. Vercel serverless for the live demo, and AWS Lambda, API Gateway, SNS, SQS, DynamoDB and S3, emulated locally with Floci in Docker. 136 Jest and Supertest tests pass.
