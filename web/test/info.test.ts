import { describe, expect, it } from 'vitest';
import { nextFocus } from '../src/lib/info';

describe('nextFocus', () => {
  const list = ['a', 'b', 'c'];
  it('moves forward and wraps', () => {
    expect(nextFocus(list, 'a', false)).toBe('b');
    expect(nextFocus(list, 'c', false)).toBe('a');
  });
  it('moves back and wraps', () => {
    expect(nextFocus(list, 'b', true)).toBe('a');
    expect(nextFocus(list, 'a', true)).toBe('c');
  });
  it('starts at the ends when nothing in the list has focus', () => {
    expect(nextFocus(list, null, false)).toBe('a');
    expect(nextFocus(list, null, true)).toBe('c');
  });
  it('returns undefined for an empty list', () => {
    expect(nextFocus([], null, false)).toBeUndefined();
  });
});
