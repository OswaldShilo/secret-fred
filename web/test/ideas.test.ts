import { describe, expect, it } from 'vitest';
import { LIMITS } from '@secret-fredrick/shared';
import { ALL_IDEAS, ideaPool, pickIdeas } from '../src/lib/ideas';
import { BIG, FREE, MID, SMALL } from '../src/lib/ideaPool';

describe('gift ideas', () => {
  it('has 500 different ideas, each one fits in a wish', () => {
    expect(ALL_IDEAS).toHaveLength(500);
    expect(new Set(ALL_IDEAS.map((i) => i.toLowerCase())).size).toBe(500);
    for (const i of ALL_IDEAS) expect(i.length).toBeLessThanOrEqual(LIMITS.wish);
    expect([FREE.length, SMALL.length, MID.length, BIG.length]).toEqual([100, 150, 150, 100]);
  });

  it('free groups get made-by-you ideas; paid ones everything up to the budget', () => {
    expect(ideaPool(0, 'free')).toEqual(FREE);
    expect(ideaPool(500)).toContain('Scented candle');
    expect(ideaPool(500)).not.toContain('Wireless earbuds');
    expect(ideaPool(1000)).toContain('Board game for two');
    expect(ideaPool(3000)).toHaveLength(500);
  });

  it('picks a random set, skipping wished-for ideas and the set already on screen', () => {
    const pool = ideaPool(3000);
    const first = pickIdeas(pool, ['scented CANDLE'], 8);
    expect(first).toHaveLength(8);
    expect(first).not.toContain('Scented candle');
    const next = pickIdeas(pool, ['scented CANDLE'], 8, first);
    expect(next.some((i) => first.includes(i))).toBe(false);
  });

  it('is different each time (not a fixed order)', () => {
    const pool = ideaPool(3000);
    const sets = new Set(Array.from({ length: 5 }, () => pickIdeas(pool, [], 8).join('|')));
    expect(sets.size).toBeGreaterThan(1);
  });

  it('is deterministic with an injected random source, and empty when everything is wished for', () => {
    const r = () => 0;
    expect(pickIdeas(['A', 'B', 'C'], [], 2, [], r)).toEqual(['A', 'B']);
    expect(pickIdeas(['A', 'B'], ['a', 'b'])).toEqual([]);
  });
});
