import type { PairId } from '@/data/pairs';

/** What the world needs to know about a project. Serialisable, passed in from Astro. */
export interface WorldProject {
  id: string;
  title: string;
  summary: string;
  pair: PairId;
  accent: string;
  metric: { value: string; label: string };
  href: string;
}

/** userData attached to Rapier bodies so a raycast hit can tell what it hit. */
export type BodyTag =
  { kind: 'target'; id: string } | { kind: 'player' } | { kind: 'ball' } | { kind: 'static' };
