import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { PAIR_IDS } from './data/pairs';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    pair: z.enum(PAIR_IDS),
    order: z.number().int(),
    track: z.enum(['ai', 'data', 'fullstack']),
    summary: z.string(),
    metric: z.object({ value: z.string(), label: z.string() }),
    /** The home page card: one line, and a few words under the metric's value. */
    card: z.object({ line: z.string().max(60), unit: z.string().max(24) }),
    stack: z.array(z.string()).min(1),
    year: z.number().int(),
    team: z.string().optional(),
    links: z
      .object({
        repo: z.url().optional(),
        live: z.url().optional(),
      })
      .default({}),
    /** One choice an interviewer can ask about, from the project's own notes and code. */
    decision: z.object({
      title: z.string(),
      choice: z.string(),
      over: z.string(),
      last: z.enum(['What didn’t work', 'The catch']),
      fails: z.string(),
    }),
    /** Per-project accent for its themed case study. */
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
});

export const collections = { projects };
