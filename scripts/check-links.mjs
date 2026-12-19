// Scans web/dist/**/*.html for same-origin href/src/srcset paths and reports any that don't resolve to a file.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const dist = resolve(process.argv[2] || 'web/dist');
if (!existsSync(dist)) {
  console.error(`No build found at ${dist}. Run: cd web && npx astro build`);
  process.exit(2);
}

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const isFile = (p) => existsSync(p) && statSync(p).isFile();

function resolves(path) {
  if (/^\/join\/[^/]+\/?$/.test(path)) path = '/join/_/';
  const base = join(dist, path);
  if (isFile(base)) return true;
  if (path.endsWith('/')) return isFile(join(base, 'index.html'));
  return isFile(base + '.html') || isFile(join(base, 'index.html'));
}

const bad = new Map();
const files = walk(dist).filter((f) => f.endsWith('.html'));
for (const file of files) {
  const html = readFileSync(file, 'utf8');
  const paths = [];
  for (const m of html.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) paths.push(m[1]);
  for (const m of html.matchAll(/\bsrcset="([^"]*)"/g)) {
    for (const part of m[1].split(',')) {
      const u = part.trim().split(/\s+/)[0];
      if (u.startsWith('/')) paths.push(u);
    }
  }
  for (const raw of paths) {
    if (raw.startsWith('//')) continue;
    const path = raw.split('#')[0].split('?')[0];
    if (!path || resolves(path)) continue;
    const key = `${path}`;
    if (!bad.has(key)) bad.set(key, new Set());
    bad.get(key).add(relative(dist, file));
  }
}

if (bad.size) {
  for (const [p, from] of bad) console.error(`BROKEN ${p}  (in ${[...from].join(', ')})`);
  console.error(`${bad.size} broken link(s) across ${files.length} pages`);
  process.exit(1);
}
console.log(`OK: ${files.length} pages, no broken internal links`);
