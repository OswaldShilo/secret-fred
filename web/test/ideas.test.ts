import { describe, expect, it } from 'vitest';
import { LIMITS } from '@secret-fredrick/shared';
import { ideaPool, pickIdeas } from '../src/lib/ideas';

describe('gift ideas', () => {
  it('free groups get made-by-you ideas; paid ones match the budget', () => {
    expect(ideaPool(0, 'free')).toContain('A handwritten letter');
    expect(ideaPool(500)).toContain('Scented candle');
    expect(ideaPool(500)).not.toContain('Wireless earbuds');
    expect(ideaPool(3000)).toContain('Wireless earbuds');
  });

  it('skips ideas already on the list and rotates with the offset', () => {
    const pool = ideaPool(500);
    const first = pickIdeas(pool, ['scented CANDLE'], 4, 0);
    expect(first).toHaveLength(4);
    expect(first).not.toContain('Scented candle');
    const next = pickIdeas(pool, ['scented CANDLE'], 4, 4);
    expect(next.some((i) => first.includes(i))).toBe(false);
  });

  it('every idea fits in one wish', () => {
    for (const p of [ideaPool(0, 'free'), ideaPool(500), ideaPool(1000), ideaPool(5000)])
      for (const i of p) expect(i.length).toBeLessThanOrEqual(LIMITS.wish);
  });

  it('returns nothing when everything is already wished for', () => {
    const pool = ['A', 'B'];
    expect(pickIdeas(pool, ['a', 'b'])).toEqual([]);
  });
});
