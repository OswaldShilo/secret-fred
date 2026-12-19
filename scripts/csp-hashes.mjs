// Print the CSP hashes (sha256-...) of every inline <script> in a build, space-separated and sorted.
//   node scripts/csp-hashes.mjs web/dist
// The web stack's response headers policy allows exactly these (parameter ScriptHashes).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] || 'web/dist';
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.html') ? [join(d, e.name)] : [],
  );
const hashes = new Set();
for (const file of walk(dir))
  for (const m of readFileSync(file, 'utf8').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g))
    if (m[1].trim()) hashes.add('sha256-' + createHash('sha256').update(m[1], 'utf8').digest('base64'));
process.stdout.write([...hashes].sort().join(' '));
