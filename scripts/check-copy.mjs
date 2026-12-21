#!/usr/bin/env node
/**
 * House copy rules: no em dashes anywhere in the source, and no semicolons
 * in written copy (Markdown content). Code may use semicolons, prose may not.
 *
 * Exit code 1 lists every offending line.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');

const EM_DASH = /\u2014/;
const PROSE_EXT = new Set(['.md', '.mdx']);
const ALL_EXT = new Set(['.md', '.mdx', '.astro', '.ts', '.tsx', '.css']);

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (ALL_EXT.has(extname(entry.name))) yield path;
  }
}

/** Strip fenced code and inline code so code samples in prose are not flagged. */
const stripCode = (text) => text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');

const problems = [];

for await (const file of walk(SRC)) {
  const raw = await readFile(file, 'utf8');
  const isProse = PROSE_EXT.has(extname(file));
  const text = isProse ? stripCode(raw) : raw;

  text.split('\n').forEach((line, i) => {
    if (EM_DASH.test(line)) problems.push(`${relative(ROOT, file)}:${i + 1}  em dash`);
    if (isProse && line.includes(';')) problems.push(`${relative(ROOT, file)}:${i + 1}  semicolon in copy`);
  });
}

if (problems.length) {
  console.error(`Copy rules broken in ${problems.length} place(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('Copy rules pass: no em dashes, no semicolons in copy.');
