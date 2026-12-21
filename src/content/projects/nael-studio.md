---
title: Nael Yafi Studio
pair: products
order: 3
track: fullstack
summary: The website of an award winning interior design studio in Canada. Rooms you can look around in 360 degrees, and portfolio decks you swipe like cards.
metric:
  value: '360°'
  label: panorama of a finished room, rendered with Three.js
card:
  line: The site of an award winning interior design studio.
  unit: room panoramas
stack: [Next.js, React, TypeScript, Three.js, GSAP, Framer Motion, Tailwind]
year: 2026
links:
  repo: https://github.com/MoheebAbusamra/NaelYafiStudioPortfolio
  live: https://naelyafistudio.ca
accent: '#EBC71D'
decision:
  title: 'Shrink the photos before the site is built'
  choice: 'A script turns the studio’s photos, up to 20 MB each, into WebP files in two sizes with a tiny blurred preview. The gallery reads a typed list of them.'
  over: 'Resizing photos while a visitor waits, or shipping them as they are.'
  last: 'The catch'
  fails: 'A new photo needs a new run of the script and a new release. The studio can’t add one alone.'
---

## The problem

An interior design studio sells a feeling of space, and flat photos lose most of it. The studio needed a site that shows its rooms the way a client would walk through them, and that stays fast with full resolution photography.

## What I built

A Next.js and React site with a 360 degree panorama viewer built on Three.js, so visitors can drag around a finished room. Interiors and exteriors sit in two swipeable decks of cards, with arrow buttons so the decks also work from a keyboard. A slow Three.js scene of drifting light sits behind the hero, and GSAP with smooth scrolling paces the rest. A build step turns 20 MB source photos into small WebP files with blur placeholders and a typed manifest the gallery reads.

## The result

The site is live on the studio's own domain and presents the Oakville residence behind its 2026 Canadian Choice Award.
