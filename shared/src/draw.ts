// Ported from reference/index.html: oneLoop(), matchOrExplain(), cyclesOf().
// Behaviour is identical; the only change is that members and exclusions are passed in
// instead of being read from the prototype's global state.
import type { DrawResult, Exclusion, HallWitness, Pairs, Rng } from './types';

export function shuffle<T>(a: T[], rng: Rng = Math.random): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeExcluded(exclusions: Exclusion[]) {
  const set = new Set(exclusions.flatMap(([a, b]) => [`${a}\u0000${b}`, `${b}\u0000${a}`]));
  return (a: string, b: string) => set.has(`${a}\u0000${b}`);
}

export function makeAllowed(exclusions: Exclusion[]) {
  const excluded = makeExcluded(exclusions);
  return (g: string, r: string) => g !== r && !excluded(g, r);
}

/** 1) Try for one loop through everyone (randomised DFS, fewest-options-first, 200k step budget). */
export function oneLoop(list: string[], exclusions: Exclusion[], rng: Rng = Math.random): Pairs | null {
  const allowed = makeAllowed(exclusions);
  const n = list.length;
  if (n < 2) return null;
  const order = shuffle(list.slice(), rng);
  const start = order[0];
  const path = [start];
  const used = new Set([start]);
  let budget = 200000;
  const deg = (x: string) => order.reduce((c, y) => c + (!used.has(y) && allowed(x, y) ? 1 : 0), 0);
  function dfs(): boolean {
    if (--budget < 0) return false;
    const cur = path[path.length - 1];
    if (path.length === n) return allowed(cur, start);
    const cands = shuffle(
      order.filter((x) => !used.has(x) && allowed(cur, x)),
      rng,
    );
    cands.sort((a, b) => deg(a) - deg(b));
    for (const c of cands) {
      path.push(c);
      used.add(c);
      if (dfs()) return true;
      path.pop();
      used.delete(c);
    }
    return false;
  }
  if (!dfs()) return null;
  const pairs: Pairs = {};
  path.forEach((g, i) => (pairs[g] = path[(i + 1) % n]));
  return pairs;
}

/** 2) Fall back to a perfect matching (several loops); if none exists, return Hall's witness. */
export function matchOrExplain(
  list: string[],
  exclusions: Exclusion[],
  rng: Rng = Math.random,
): { pairs: Pairs; hall?: undefined } | { hall: HallWitness; pairs?: undefined } {
  const allowed = makeAllowed(exclusions);
  const matchR = new Map<string, string>();
  function tryG(g: string, seen: Set<string>): boolean {
    for (const r of shuffle(
      list.filter((r) => allowed(g, r)),
      rng,
    )) {
      if (seen.has(r)) continue;
      seen.add(r);
      const holder = matchR.get(r);
      if (holder === undefined || tryG(holder, seen)) {
        matchR.set(r, g);
        return true;
      }
    }
    return false;
  }
  const unmatched = list.filter((g) => !tryG(g, new Set()));
  if (!unmatched.length) {
    const pairs: Pairs = {};
    for (const [r, g] of matchR) pairs[g] = r;
    return { pairs };
  }
  const S = new Set([unmatched[0]]);
  const N = new Set<string>();
  const q = [unmatched[0]];
  while (q.length) {
    const g = q.shift()!;
    for (const r of list)
      if (allowed(g, r) && !N.has(r)) {
        N.add(r);
        const g2 = matchR.get(r);
        if (g2 !== undefined && !S.has(g2)) {
          S.add(g2);
          q.push(g2);
        }
      }
  }
  return { hall: { S: [...S], N: [...N] } };
}

export function cyclesOf(pairs: Pairs): string[][] {
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const s of Object.keys(pairs)) {
    if (seen.has(s)) continue;
    const c: string[] = [];
    let x = s;
    while (!seen.has(x)) {
      seen.add(x);
      c.push(x);
      x = pairs[x];
    }
    out.push(c);
  }
  return out;
}

/** Any valid assignment for `list`: one loop if possible, else a matching, else null. */
export function anyDraw(list: string[], exclusions: Exclusion[], rng: Rng = Math.random): Pairs | null {
  return oneLoop(list, exclusions, rng) ?? matchOrExplain(list, exclusions, rng).pairs ?? null;
}

/** The full draw as the API runs it: oneLoop, then matchOrExplain, then a Hall's-theorem explanation. */
export function runDraw(list: string[], exclusions: Exclusion[], rng: Rng = Math.random): DrawResult {
  const loop = oneLoop(list, exclusions, rng);
  let pairs = loop;
  if (!pairs) {
    const m = matchOrExplain(list, exclusions, rng);
    if (m.hall) {
      const stuckSet = new Set(m.hall.S);
      return {
        ok: false,
        stuck: {
          givers: m.hall.S,
          recipients: m.hall.N,
          suggestions: exclusions.filter(([a, b]) => stuckSet.has(a) || stuckSet.has(b)).slice(0, 4),
        },
      };
    }
    pairs = m.pairs;
  }
  return { ok: true, pairs, cycleLengths: cyclesOf(pairs).map((c) => c.length), oneLoop: !!loop };
}
