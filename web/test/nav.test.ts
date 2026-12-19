import { describe, expect, it } from 'vitest';
import { switchTarget, withGid } from '../src/lib/nav';

describe('withGid', () => {
  it('keeps the hash', () => {
    expect(withGid('/g/home#wishlist', 'X')).toBe('/g/home?gid=X#wishlist');
  });
  it('encodes the gid', () => {
    expect(withGid('/g/home', 'a b&c')).toBe('/g/home?gid=a%20b%26c');
  });
});

describe('switchTarget', () => {
  it('keeps /g/santa', () => {
    expect(switchTarget('/g/santa', 'member')).toBe('/g/santa');
    expect(switchTarget('/g/santa/', 'organizer')).toBe('/g/santa');
  });
  it('sends /g/manage to /g/home for a member group', () => {
    expect(switchTarget('/g/manage', 'member')).toBe('/g/home');
  });
  it('keeps /g/manage for a host group', () => {
    expect(switchTarget('/g/manage', 'organizer')).toBe('/g/manage');
  });
  it('anything else goes to /g/home', () => {
    expect(switchTarget('/groups', 'member')).toBe('/g/home');
    expect(switchTarget('/', 'organizer')).toBe('/g/home');
  });
  it('rewriting every sidebar href with a new gid changes each', () => {
    for (const href of ['/g/home', '/g/santa', '/g/manage']) expect(withGid(href, 'NEW')).toBe(`${href}?gid=NEW`);
  });
});
