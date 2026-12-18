// Ported from removeMember() and addMember() in reference/index.html.
import { anyDraw, makeAllowed, shuffle } from './draw';
import type { Exclusion, Pairs, RepairResult, Rng } from './types';

/**
 * Dropout after the draw. Giver G was buying for the leaver D, and D was buying for R.
 *  1. If G -> R is allowed: one slip changes.
 *  2. Else swap with another pair X -> Y where G -> Y and X -> R are allowed: two slips change.
 *  3. Else redraw everyone who is left.
 * `memberIds` and `exclusions` describe the group BEFORE the leaver is removed.
 */
export function removeFromDraw(
  memberIds: string[],
  exclusions: Exclusion[],
  pairs: Pairs,
  leaver: string,
  rng: Rng = Math.random,
): RepairResult {
  const ids = memberIds.filter((x) => x !== leaver);
  const excl = exclusions.filter(([a, b]) => a !== leaver && b !== leaver);
  const allowed = makeAllowed(excl);
  const P: Pairs = { ...pairs };
  const g = Object.keys(P).find((k) => P[k] === leaver);
  const r = P[leaver];
  delete P[leaver];
  if (ids.length < 3) return { pairs: null, changed: [], fullRedraw: false };
  if (g === undefined || r === undefined) {
    // The leaver had no slip (should not happen after a draw): nothing to retie.
    return { pairs: P, changed: [], fullRedraw: false };
  }
  if (g !== r && allowed(g, r)) {
    P[g] = r;
    return { pairs: P, changed: [g], fullRedraw: false };
  }
  // two-slip swap: g takes x's recipient, x takes r
  for (const x of shuffle(
    Object.keys(P).filter((k) => k !== g),
    rng,
  )) {
    const y = P[x];
    if (g === r) {
      if (allowed(g, y) && allowed(x, g)) {
        P[g] = y;
        P[x] = g;
        return { pairs: P, changed: [g, x], fullRedraw: false };
      }
    } else if (allowed(g, y) && allowed(x, r)) {
      P[g] = y;
      P[x] = r;
      return { pairs: P, changed: [g, x], fullRedraw: false };
    }
  }
  const redrawn = anyDraw(ids, excl, rng);
  if (redrawn) return { pairs: redrawn, changed: ids.slice(), fullRedraw: true };
  return { pairs: null, changed: [], fullRedraw: true };
}

/**
 * Late joiner J after the draw: find X -> Y with X -> J and J -> Y allowed, then splice X -> J -> Y.
 * Only X's existing slip changes (J gets a brand-new slip). If no splice exists, redraw everyone.
 * `memberIds` must already include the joiner.
 */
export function spliceLateJoiner(
  memberIds: string[],
  exclusions: Exclusion[],
  pairs: Pairs,
  joiner: string,
  rng: Rng = Math.random,
): RepairResult {
  const allowed = makeAllowed(exclusions);
  const P: Pairs = { ...pairs };
  for (const x of shuffle(Object.keys(P), rng)) {
    const y = P[x];
    if (allowed(x, joiner) && allowed(joiner, y)) {
      P[x] = joiner;
      P[joiner] = y;
      return { pairs: P, changed: [x, joiner], fullRedraw: false };
    }
  }
  const redrawn = anyDraw(memberIds, exclusions, rng);
  if (redrawn) return { pairs: redrawn, changed: memberIds.slice(), fullRedraw: true };
  return { pairs: null, changed: [], fullRedraw: true };
}
