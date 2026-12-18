import { describe, expect, it } from 'vitest';
import { cyclesOf, matchOrExplain, oneLoop, runDraw } from '../src/draw';
import type { Exclusion } from '../src/types';
import { assertValidDraw, mulberry32, neighbourhood, randomGroup } from './helpers';

// The prototype's sample group of 8 (reference/index.html seed()).
const NAMES = ['Priya', 'Aditi', 'Rohan', 'Meera', 'Kabir', 'Ananya', 'Arjun', 'Dev'];
const BASE_EXCL: Exclusion[] = [
  ['Aditi', 'Rohan'],
  ['Ananya', 'Arjun'],
];

/** loadImpossible(): Meera and Dev may each only give to Kabir. */
function impossibleSetup(): Exclusion[] {
  const ex = BASE_EXCL.slice();
  const has = (a: string, b: string) => ex.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  for (const a of ['Meera', 'Dev']) for (const m of NAMES) if (m !== a && m !== 'Kabir' && !has(a, m)) ex.push([a, m]);
  return ex;
}

describe('the draw', () => {
  it('500 random groups: a valid derangement respecting exclusions, or a Hall witness with |N(S)| < |S|', () => {
    const rng = mulberry32(20261220);
    let valid = 0;
    let stuck = 0;
    for (let t = 0; t < 500; t++) {
      const { ids, exclusions } = randomGroup(rng);
      const res = runDraw(ids, exclusions, rng);
      if (res.ok) {
        assertValidDraw(ids, exclusions, res.pairs);
        expect(res.cycleLengths.reduce((a, b) => a + b, 0)).toBe(ids.length);
        expect(res.cycleLengths.every((l) => l >= 2)).toBe(true);
        valid++;
      } else {
        const S = res.stuck.givers;
        expect(S.length).toBeGreaterThan(0);
        const N = neighbourhood(ids, exclusions, S);
        expect(N.size).toBeLessThan(S.length);
        expect(new Set(res.stuck.recipients)).toEqual(N);
        stuck++;
      }
    }
    // Both branches must actually be exercised.
    expect(valid).toBeGreaterThan(100);
    expect(stuck).toBeGreaterThan(10);
  }, 60_000);

  it('a stuck result really has no valid draw (cross-check with brute force on small groups)', () => {
    const rng = mulberry32(7);
    for (let t = 0; t < 300; t++) {
      const { ids, exclusions } = randomGroup(rng, 3, 7);
      const res = runDraw(ids, exclusions, rng);
      const existsByBruteForce = permutations(ids).some((perm) => {
        const pairs = Object.fromEntries(ids.map((g, i) => [g, perm[i]]));
        try {
          assertValidDraw(ids, exclusions, pairs);
          return true;
        } catch {
          return false;
        }
      });
      expect(res.ok).toBe(existsByBruteForce);
    }
  });

  it('the impossible setup names Meera and Dev, who can only give to Kabir', () => {
    const res = runDraw(NAMES, impossibleSetup());
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.stuck.givers.slice().sort()).toEqual(['Dev', 'Meera']);
    expect(res.stuck.recipients).toEqual(['Kabir']);
    expect(res.stuck.suggestions.length).toBeGreaterThan(0);
    for (const [a, b] of res.stuck.suggestions) expect(['Meera', 'Dev'].includes(a) || ['Meera', 'Dev'].includes(b)).toBe(true);
  });

  it('prefers one loop through everyone', () => {
    const pairs = oneLoop(NAMES, BASE_EXCL)!;
    assertValidDraw(NAMES, BASE_EXCL, pairs);
    expect(cyclesOf(pairs)).toHaveLength(1);
  });

  it('falls back to a matching of smaller loops when one loop is impossible', () => {
    // Two islands: {a,b} can only give to each other, {c,d,e} only among themselves.
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const ex: Exclusion[] = [];
    for (const x of ['a', 'b']) for (const y of ['c', 'd', 'e']) ex.push([x, y]);
    expect(oneLoop(ids, ex)).toBeNull();
    const m = matchOrExplain(ids, ex);
    expect(m.pairs).toBeDefined();
    assertValidDraw(ids, ex, m.pairs!);
    const res = runDraw(ids, ex);
    expect(res.ok && res.cycleLengths.slice().sort()).toEqual([2, 3]);
  });
});

function permutations<T>(a: T[]): T[][] {
  if (a.length <= 1) return [a.slice()];
  return a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
}
