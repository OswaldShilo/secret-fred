import { describe, expect, it } from 'vitest';
import { drawBlocker, exchangeTime, joinedOf, people, plural } from '../src/lib/format';

describe('plurals', () => {
  it('1 person, 0/3 people', () => {
    expect(people(1)).toBe('1 person');
    expect(people(0)).toBe('0 people');
    expect(people(3)).toBe('3 people');
    expect(plural(1, 'exclusion')).toBe('1 exclusion');
    expect(plural(2, 'exclusion')).toBe('2 exclusions');
  });
  it('x of y joined never shows a target below the count', () => {
    expect(joinedOf(1, 10)).toBe('1 of 10 joined');
    expect(joinedOf(4, 3)).toBe('4 of 4 joined');
  });
});

describe('minimum of 3 for the draw', () => {
  it('blocks below 3 with the reason, allows 3+', () => {
    expect(drawBlocker(0)).toBe('Need at least 3 people — 0 joined');
    expect(drawBlocker(1)).toBe('Need at least 3 people — 1 joined');
    expect(drawBlocker(2)).toBe('Need at least 3 people — 2 joined');
    expect(drawBlocker(3)).toBe('');
    expect(drawBlocker(12)).toBe('');
  });
});

describe('exchange date sort key', () => {
  const now = new Date(2026, 11, 19);
  it('reads the formats the wizard produces, in order', () => {
    const order = ['Thu 24 Dec', 'Fri 25 Dec', 'Dec 31', 'Sat 2 Jan'].map((d) => exchangeTime(d, now));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(exchangeTime('Sat 2 Jan', now)).toBe(new Date(2027, 0, 2).getTime());
  });
  it('unreadable dates sort last', () => {
    expect(exchangeTime('soon', now)).toBe(Infinity);
  });
});
