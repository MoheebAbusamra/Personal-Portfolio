---
title: OpenBook
pair: products
order: 2
track: fullstack
summary: Book thirty minutes with someone who has done it. Payment is held until the session happens.
metric:
  value: '6'
  label: booking states, with expiry and automatic refunds
card:
  line: Thirty minutes with someone who has done it.
  unit: booking states
stack: [SvelteKit 2, Svelte 5, Node.js]
year: 2026
links:
  repo: https://github.com/MoheebAbusamra/OpenBook
  live: https://open-book-kohl.vercel.app
accent: '#2F5D50'
---

## The problem

Paying a stranger for advice needs trust on both sides. Buyers fear paying for a session that never happens. Providers fear no-shows.

## What I built

A two-sided marketplace prototype for Egypt with separate buyer and provider studios behind role-based route guards. A booking state machine moves each session through request, accept, paid and held, completed, refunded and disputed, with time-based expiry. A pricing engine handles fees, commission and weekly payout summaries. Authentication is custom, with scrypt hashing and httpOnly session cookies.

## The result

Form actions with progressive enhancement, so every booking flow works with JavaScript turned off.
