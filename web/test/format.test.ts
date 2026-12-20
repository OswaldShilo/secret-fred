import { describe, expect, it } from 'vitest';
import { FREE_GIFT, budgetLabel, budgetText, defaultCity, drawBlocker, exchangeTime, inr, inviteKicker, joinedOf, people, plural } from '../src/lib/format';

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

describe('inr (Indian digit grouping)', () => {
  it('groups thousands, lakhs and crores', () => {
    expect(inr(500)).toBe('₹500');
    expect(inr(1000)).toBe('₹1,000');
    expect(inr(150000)).toBe('₹1,50,000');
    expect(inr(12345678)).toBe('₹1,23,45,678');
  });
  it('rounds and survives junk', () => {
    expect(inr(799.6)).toBe('₹800');
    expect(inr(Number.NaN)).toBe('₹0');
  });
});

describe('invite preview kicker', () => {
  it('uses the host name, or "Your host" when there is none', () => {
    expect(inviteKicker('Priya')).toBe('Priya invited you to');
    expect(inviteKicker('  ')).toBe('Your host invited you to');
    expect(inviteKicker('')).not.toMatch(/You invited you/);
  });
});

describe('default city on /join', () => {
  const CITIES = ['Pune', 'Mumbai', 'Kochi'];
  it('prefers your own city, then the host city', () => {
    expect(defaultCity('Kochi', 'Mumbai', CITIES)).toBe('Kochi');
    expect(defaultCity('', 'Mumbai', CITIES)).toBe('Mumbai');
    expect(defaultCity(undefined, 'Mumbai', CITIES)).toBe('Mumbai');
  });
  it('is empty (nothing preselected) when neither is a known city — never silently the first one', () => {
    expect(defaultCity('', undefined, CITIES)).toBe('');
    expect(defaultCity('Atlantis', 'Gotham', CITIES)).toBe('');
  });
});

describe('free budget', () => {
  it('shows the free-gift line wherever the budget shows', () => {
    expect(FREE_GIFT).toBe('Free gift: a letter, note or voice message');
    expect(budgetText(0, 'free')).toBe('Free gift');
    expect(budgetLabel(0, 'free')).toBe('Free gift');
    expect(budgetText(800, 'inr')).toBe(inr(800));
    expect(budgetLabel(800)).toBe(`Budget ${inr(800)}`); // older groups have no type
  });
});
