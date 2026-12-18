import type { Exclusion, Pairs, Rng } from '../src/types';
import { makeAllowed } from '../src/draw';

/** Small deterministic PRNG so failures are reproducible. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomGroup(rng: Rng, minN = 3, maxN = 40) {
  const n = minN + Math.floor(rng() * (maxN - minN + 1));
  const ids = Array.from({ length: n }, (_, i) => `u${i}`);
  // Mix sparse and very dense exclusion sets so both outcomes (valid / Hall witness) appear.
  const density = rng() < 0.25 ? 0.6 + rng() * 0.35 : rng() * 0.4;
  const exclusions: Exclusion[] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) if (rng() < density) exclusions.push([ids[i], ids[j]]);
  return { ids, exclusions };
}

/** Throws unless `pairs` is a derangement of `ids` that respects every exclusion. */
export function assertValidDraw(ids: string[], exclusions: Exclusion[], pairs: Pairs) {
  const allowed = makeAllowed(exclusions);
  const givers = Object.keys(pairs).sort();
  if (givers.join() !== ids.slice().sort().join()) throw new Error('givers are not exactly the members');
  const receivers = Object.values(pairs).sort();
  if (receivers.join() !== ids.slice().sort().join()) throw new Error('receivers are not a permutation');
  for (const [g, r] of Object.entries(pairs)) if (!allowed(g, r)) throw new Error(`${g} -> ${r} not allowed`);
}

/** N(S) computed independently of the algorithm. */
export function neighbourhood(ids: string[], exclusions: Exclusion[], S: string[]) {
  const allowed = makeAllowed(exclusions);
  const N = new Set<string>();
  for (const g of S) for (const r of ids) if (allowed(g, r)) N.add(r);
  return N;
}
