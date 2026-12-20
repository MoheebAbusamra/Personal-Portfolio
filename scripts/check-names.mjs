#!/usr/bin/env node
/**
 * Windows and macOS do not tell Scan.tsx and scan.ts apart when a file imports
 * './Scan', so the wrong one loads there while everything works on Linux.
 * No two scripts in a folder may share a name that differs only in its case.
 *
 * Exit code 1 lists every pair.
 */
import { readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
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
