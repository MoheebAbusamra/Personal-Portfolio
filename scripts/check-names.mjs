#!/usr/bin/env node
/**
 * Windows and macOS do not tell Scan.tsx and scan.ts apart when a file imports
 * './Scan', so the wrong one loads there while everything works on Linux.
 * No two scripts in a folder may share a name that differs only in its case.
 *
 * Stylesheets in .css files reach every page, so two of them may not style the
 * same class either: the last one loaded would change the other one's part.
 * Sheets in one folder may, because they belong together, and so may
 * src/styles/global.css, because it sets rules for the whole site.
 *
 * Exit code 1 lists every pair.
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** What an import finds without naming the extension. */
const SCRIPT = new Set(['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx']);

const seen = new Map();
const pairs = [];

for (const entry of await readdir(join(ROOT, 'src'), { withFileTypes: true, recursive: true })) {
  const ext = extname(entry.name);
  if (!entry.isFile() || !SCRIPT.has(ext)) continue;
  const path = relative(ROOT, join(entry.parentPath, entry.name));
  const key = path.slice(0, -ext.length).toLowerCase();
  if (seen.has(key)) pairs.push(`${seen.get(key)}  and  ${path}`);
  seen.set(key, path);
}

if (pairs.length) {
  console.error(`File names that Windows mixes up:\n  ${pairs.join('\n  ')}`);
  process.exit(1);
}
console.log('File names pass: none differ only in upper and lower case.');

const owner = new Map();
const shared = new Set();
for (const entry of await readdir(join(ROOT, 'src'), { withFileTypes: true, recursive: true })) {
  if (!entry.isFile() || extname(entry.name) !== '.css' || entry.name === 'global.css') continue;
  const path = join(entry.parentPath, entry.name);
  const css = (await readFile(path, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [name] of css.matchAll(/\.[a-z][\w-]*/gi)) {
    const first = owner.get(name) ?? path;
    owner.set(name, first);
    if (dirname(first) !== dirname(path)) shared.add(`${name}  in  ${relative(ROOT, first)}  and  ${relative(ROOT, path)}`);
  }
}

if (shared.size) {
  console.error(`Classes styled by two stylesheets:\n  ${[...shared].join('\n  ')}`);
  process.exit(1);
}
console.log('Class names pass: no two stylesheets style the same class.');
