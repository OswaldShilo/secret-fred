import { describe, expect, it } from 'vitest';
import { inviteMessage, joinLink, pairChoices } from '../src/lib/invite';

describe('joinLink', () => {
  it('uses the configured site url', () => {
    expect(joinLink('ABC123', 'https://secretfredrick.example', 'http://localhost:4321')).toBe('https://secretfredrick.example/join/ABC123');
  });
  it('drops a trailing slash', () => {
    expect(joinLink('ABC123', 'https://secretfredrick.example/', 'http://localhost')).toBe('https://secretfredrick.example/join/ABC123');
  });
  it('falls back to the origin when the site url is empty or missing', () => {
    expect(joinLink('ABC123', '', 'http://localhost:4321')).toBe('http://localhost:4321/join/ABC123');
    expect(joinLink('ABC123', undefined, 'http://localhost:4321')).toBe('http://localhost:4321/join/ABC123');
  });
});

describe('inviteMessage', () => {
  it('has the link, code, budget and swap day', () => {
    const m = inviteMessage({ name: 'Office', budgetInr: 500, exchangeDate: 'Fri 25 Dec', code: 'ABC123' }, 'https://x.test/join/ABC123');
    expect(m).toContain('https://x.test/join/ABC123');
    expect(m).toContain('code ABC123');
    expect(m).toContain('₹500');
    expect(m).toContain('swap day Fri 25 Dec');
  });
});

describe('pairChoices', () => {
  const ms = [
    { sub: 'a', name: 'Aditi' },
    { sub: 'b', name: 'Rohan' },
    { sub: 'c', name: 'Meera' },
  ];
  it('never offers the skipped person', () => {
    for (const m of ms) expect(pairChoices(ms, m.sub).some((x) => x.sub === m.sub)).toBe(false);
    expect(pairChoices(ms, 'a').map((x) => x.sub)).toEqual(['b', 'c']);
  });
  it('an empty skip keeps everyone', () => {
    expect(pairChoices(ms, '')).toHaveLength(3);
  });
});

describe('inviteMessage (free budget)', () => {
  it('says it is a free gift instead of ₹0', () => {
    const m = inviteMessage({ name: 'Office', budgetInr: 0, budgetType: 'free', exchangeDate: 'Fri 25 Dec', code: 'ABC123' }, 'https://x.test/join/ABC123');
    expect(m).toContain('Free gift: a letter, note or voice message, swap day Fri 25 Dec');
    expect(m).not.toContain('₹0');
  });
});
