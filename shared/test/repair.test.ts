import { describe, expect, it } from 'vitest';
import { makeAllowed, runDraw } from '../src/draw';
import { removeFromDraw, spliceLateJoiner } from '../src/repair';
import type { Pairs } from '../src/types';
import { assertValidDraw, mulberry32, randomGroup } from './helpers';

const diff = (a: Pairs, b: Pairs) => Object.keys(b).filter((g) => a[g] !== b[g]);

describe('dropout repair', () => {
  it('changes 1 slip when G -> R is allowed, else at most 2, else redraws everyone', () => {
    const rng = mulberry32(42);
    const seen = { one: 0, two: 0, full: 0 };
    for (let t = 0; t < 400; t++) {
      const { ids, exclusions } = randomGroup(rng, 4, 30);
      const res = runDraw(ids, exclusions, rng);
      if (!res.ok) continue;
      const leaver = ids[Math.floor(rng() * ids.length)];
      const P = res.pairs;
      const g = Object.keys(P).find((k) => P[k] === leaver)!;
      const r = P[leaver];
      const rest = ids.filter((x) => x !== leaver);
      const restEx = exclusions.filter(([a, b]) => a !== leaver && b !== leaver);
      const out = removeFromDraw(ids, exclusions, P, leaver, rng);
      if (!out.pairs) {
        expect(out.fullRedraw).toBe(true); // no valid draw for the remaining group
        continue;
      }
      assertValidDraw(rest, restEx, out.pairs);
      const remaining = { ...P };
      delete remaining[leaver];
      const changed = diff(remaining, out.pairs);
      const allowed = makeAllowed(restEx);
      if (g !== r && allowed(g, r)) {
        expect(out.fullRedraw).toBe(false);
        expect(changed).toEqual([g]);
        expect(out.changed).toEqual([g]);
        seen.one++;
      } else if (!out.fullRedraw) {
        expect(changed.length).toBeLessThanOrEqual(2);
        expect(out.changed.slice().sort()).toEqual(changed.slice().sort());
        seen.two++;
      } else {
        // A full redraw is only allowed when no 2-slip swap exists.
        const swapExists = Object.keys(remaining)
          .filter((x) => x !== g)
          .some((x) => {
            const y = remaining[x];
            return g === r ? allowed(g, y) && allowed(x, g) : allowed(g, y) && allowed(x, r);
          });
        expect(swapExists).toBe(false);
        expect(out.changed.slice().sort()).toEqual(rest.slice().sort());
        seen.full++;
      }
    }
    expect(seen.one).toBeGreaterThan(50);
    expect(seen.two).toBeGreaterThan(0);
  });

  it('removing Dev from the sample group changes exactly one slip', () => {
    const ids = ['Priya', 'Aditi', 'Rohan', 'Meera', 'Kabir', 'Ananya', 'Arjun', 'Dev'];
    // One loop where Kabir -> Dev -> Ananya, and Kabir -> Ananya is allowed.
    const P: Pairs = {
      Priya: 'Meera',
      Meera: 'Aditi',
      Aditi: 'Kabir',
      Kabir: 'Dev',
      Dev: 'Ananya',
      Ananya: 'Rohan',
      Rohan: 'Arjun',
      Arjun: 'Priya',
    };
    const ex: [string, string][] = [
      ['Aditi', 'Rohan'],
      ['Ananya', 'Arjun'],
    ];
    assertValidDraw(ids, ex, P);
    const out = removeFromDraw(ids, ex, P, 'Dev');
    expect(out.changed).toEqual(['Kabir']);
    expect(out.pairs!.Kabir).toBe('Ananya');
  });

  it('drops the draw when fewer than 3 people remain', () => {
    const out = removeFromDraw(['a', 'b', 'c'], [], { a: 'b', b: 'c', c: 'a' }, 'c');
    expect(out.pairs).toBeNull();
  });
});

describe('late joiner splice', () => {
  it('changes exactly one existing slip when a splice exists', () => {
    const rng = mulberry32(99);
    let spliced = 0;
    for (let t = 0; t < 300; t++) {
      const { ids, exclusions } = randomGroup(rng, 3, 30);
      const res = runDraw(ids, exclusions, rng);
      if (!res.ok) continue;
      const J = 'joiner';
      // Late joiners arrive with no exclusions (exclusions are locked after the draw), but test some anyway.
      const jEx: [string, string][] = ids.filter(() => rng() < 0.3).map((x) => [J, x]);
      const all = [...ids, J];
      const ex = [...exclusions, ...jEx];
      const out = spliceLateJoiner(all, ex, res.pairs, J, rng);
      const allowed = makeAllowed(ex);
      const spliceExists = Object.entries(res.pairs).some(([x, y]) => allowed(x, J) && allowed(J, y));
      if (!out.pairs) {
        expect(spliceExists).toBe(false);
        continue;
      }
      assertValidDraw(all, ex, out.pairs);
      if (spliceExists) {
        expect(out.fullRedraw).toBe(false);
        const changedExisting = diff(res.pairs, out.pairs).filter((g) => g !== J);
        expect(changedExisting).toHaveLength(1);
        expect(out.pairs[changedExisting[0]]).toBe(J);
        expect(out.changed.slice().sort()).toEqual([changedExisting[0], J].sort());
        spliced++;
      } else {
        expect(out.fullRedraw).toBe(true);
      }
    }
    expect(spliced).toBeGreaterThan(100);
  });
});
