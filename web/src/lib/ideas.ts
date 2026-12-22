// Gift ideas for the wishlist: tap "+" on one and it lands in the wish box, ready to tweak and add.
// 500 ideas (lib/ideaPool.ts); a random 8 each time, never ones already on the list, and "More ideas" never
// repeats the set on screen. Free groups get only made-by-you ideas; paid groups get everything up to their
// budget, plus the made-by-you ones. Pure, unit-tested in web/test.
import { LIMITS } from '@secret-fredrick/shared';
import { BIG, FREE, MID, SMALL } from './ideaPool';

export const ALL_IDEAS = [...FREE, ...SMALL, ...MID, ...BIG];

/** The ideas that fit a group: Free → made-by-you only; else everything up to the budget (₹700 / ₹1500 tiers). */
export function ideaPool(budgetInr: number, budgetType?: string): string[] {
  if (budgetType === 'free') return FREE;
  if (budgetInr < 700) return [...SMALL, ...FREE];
  if (budgetInr < 1500) return [...MID, ...SMALL, ...FREE];
  return ALL_IDEAS;
}

/** `n` random ideas from `pool`, skipping any already wished for (case-insensitive) and, when there are enough
 *  left, the ones in `avoid` (the set on screen). `rand` is injectable for tests. */
export function pickIdeas(pool: string[], have: string[], n = 8, avoid: string[] = [], rand: () => number = Math.random): string[] {
  const taken = new Set(have.map((w) => w.trim().toLowerCase()));
  const fits = pool.filter((i) => !taken.has(i.toLowerCase()) && i.length <= LIMITS.wish);
  const skip = new Set(avoid.map((a) => a.toLowerCase()));
  const fresh = fits.filter((i) => !skip.has(i.toLowerCase()));
  const from = fresh.length >= n ? fresh : fits;
  const out = from.slice();
  // partial Fisher–Yates: the first n are a uniform random sample
  for (let i = 0; i < Math.min(n, out.length); i++) {
    const j = i + Math.floor(rand() * (out.length - i));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, Math.min(n, out.length));
}
