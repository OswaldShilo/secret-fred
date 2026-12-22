import { beforeEach, describe, expect, it } from 'vitest';
import { commitHash, cyclesOf, receiptRoot, type Pairs } from '@secret-fredrick/shared';
import { FakeDb } from './fakeDb';
import { handler as groups } from '../src/groups';
import { handler as draw } from '../src/draw';
import { handler as slips } from '../src/slips';
import type { Event } from '../src/lib/http';

const db = new FakeDb();
process.env.TABLE_NAME = 'SecretFredrick';

type Res = { status: number; body: any; raw: string };

/** Route an HTTP API v2 event to the right Lambda, as API Gateway would. */
async function call(routeKey: string, opts: { sub?: string; params?: Record<string, string>; body?: unknown } = {}): Promise<Res> {
  const path = routeKey.split(' ')[1];
  const fn = path.endsWith('/draw') || path.includes('/members/{sub}') ? draw : path.includes('/me/slip') || path.endsWith('/receipt') ? slips : groups;
  const event = {
    routeKey,
    pathParameters: opts.params,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    isBase64Encoded: false,
    requestContext: opts.sub ? { authorizer: { jwt: { claims: { sub: opts.sub }, scopes: [] } } } : {},
  } as unknown as Event;
  const r = await fn(event);
  const raw = typeof r.body === 'string' ? r.body : '';
  return { status: r.statusCode ?? 0, body: raw ? JSON.parse(raw) : null, raw };
}

const ORG = 'sub-priya';
const FRIENDS = [
  ['sub-aditi', 'Aditi', 'Pune'],
  ['sub-rohan', 'Rohan', 'Pune'],
  ['sub-meera', 'Meera', 'Kochi'],
  ['sub-kabir', 'Kabir', 'Delhi'],
  ['sub-ananya', 'Ananya', 'Bengaluru'],
  ['sub-arjun', 'Arjun', 'Bengaluru'],
  ['sub-dev', 'Dev', 'Mumbai'],
] as const;

async function setupGroup(n: number = FRIENDS.length) {
  const c = await call('POST /groups', {
    sub: ORG,
    body: { name: 'Friends of 2026', budgetInr: 800, exchangeDate: 'Dec 25', expected: 8, organizerName: 'Priya', city: 'Pune' },
  });
  expect(c.status).toBe(201);
  const { gid, code } = c.body;
  for (const [sub, name, city] of FRIENDS.slice(0, n)) {
    const j = await call('POST /groups/{gid}/join', { sub, params: { gid }, body: { name, city } });
    expect(j.status).toBe(201);
  }
  return { gid: gid as string, code: code as string };
}

/** The pairs as stored (test-only peek at the table; no endpoint can do this). */
function storedPairs(gid: string): Pairs {
  return Object.fromEntries(db.prefix(`GROUP#${gid}`, 'SLIP#').map((s) => [s.giverSub, s.receiverSub])) as Pairs;
}
const storedSalts = (gid: string) => db.prefix(`GROUP#${gid}`, 'SLIP#').map((s) => s.salt as string);

function assertDerangement(pairs: Pairs, ids: string[]) {
  expect(Object.keys(pairs).sort()).toEqual(ids.slice().sort());
  expect(Object.values(pairs).sort()).toEqual(ids.slice().sort());
  for (const [g, r] of Object.entries(pairs)) expect(g).not.toBe(r);
}

beforeEach(() => db.reset());

describe('rule 1: no organizer response ever contains a pair', () => {
  it('draw, lobby, receipt, dropout, redraw and late join never return receiverSub or a salt', async () => {
    const { gid } = await setupGroup();
    await call('POST /groups/{gid}/exclusions', { sub: ORG, params: { gid }, body: { a: 'sub-aditi', b: 'sub-rohan' } });
    const responses: Res[] = [];
    const d = await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    expect(d.status).toBe(200);
    expect(d.body.ok).toBe(true);
    expect(Object.keys(d.body).sort()).toEqual(['cycleLengths', 'ok', 'receipt', 'slips']);
    responses.push(d);
    responses.push(await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid } }));
    responses.push(await call('GET /groups/{gid}/receipt', { sub: ORG, params: { gid } }));
    responses.push(await call('PATCH /groups/{gid}', { sub: ORG, params: { gid }, body: { expected: 9 } }));
    responses.push(await call('POST /groups/{gid}/exclusions', { sub: ORG, params: { gid }, body: { a: 'sub-meera', b: 'sub-dev' } }));
    const salts = storedSalts(gid);
    responses.push(await call('DELETE /groups/{gid}/members/{sub}', { sub: ORG, params: { gid, sub: 'sub-dev' } }));
    responses.push(await call('POST /groups/{gid}/join', { sub: 'sub-neha', params: { gid }, body: { name: 'Neha', city: 'Delhi' } }));
    responses.push(await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } }));
    responses.push(await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid } }));
    const allSalts = [...salts, ...storedSalts(gid)];
    const pairs = storedPairs(gid);
    for (const r of responses) {
      expect(r.raw).not.toContain('receiverSub');
      for (const s of allSalts) expect(r.raw).not.toContain(s);
      // No response carries "giver -> receiver" for anyone other than the caller.
      for (const [g, rcv] of Object.entries(pairs)) {
        const obj = JSON.parse(r.raw);
        expect(JSON.stringify(obj)).not.toMatch(new RegExp(`"${g}"\\s*:\\s*"${rcv}"`));
      }
    }
  });

  it('/me/slip returns only the caller’s own receiver, keyed by the JWT sub', async () => {
    const { gid, code } = await setupGroup();
    await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    const pairs = storedPairs(gid);
    await call('PUT /groups/{gid}/me/wishlist', {
      sub: pairs['sub-meera'],
      params: { gid },
      body: { wishlist: ['Mug'], address: '1 Road' },
    });
    const s = await call('GET /groups/{gid}/me/slip', { sub: 'sub-meera', params: { gid } });
    expect(s.status).toBe(200);
    expect(s.body.receiver.sub).toBe(pairs['sub-meera']);
    expect(s.body.giverSub).toBe('sub-meera');
    // the receiver's wishlist and address go to their Santa
    expect(s.body.receiver.wishlist).toEqual(['Mug']);
    expect(s.body.receiver.address).toBe('1 Road');
    // Verify my slip: the hash recomputes and is on the published receipt
    expect(await commitHash(code, 'sub-meera', s.body.receiver.sub, s.body.salt)).toBe(s.body.hash);
    const rc = await call('GET /groups/{gid}/receipt', { sub: 'sub-meera', params: { gid } });
    expect(rc.body.hashes).toContain(s.body.hash);
    expect(rc.body.receipt).toBe(await receiptRoot(rc.body.hashes));
    // a body/query "sub" can't redirect it: identity is the JWT only
    const sneaky = await call('GET /groups/{gid}/me/slip', { sub: 'sub-meera', params: { gid, sub: 'sub-dev' }, body: { sub: 'sub-dev' } });
    expect(sneaky.body.receiver.sub).toBe(pairs['sub-meera']);
    // opening marks the slip opened
    const lobby = await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid } });
    expect(lobby.body.members.find((m: any) => m.sub === 'sub-meera').slipStatus).toBe('opened');
  });

  it('HASH# items carry no giver', async () => {
    const { gid } = await setupGroup();
    await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    for (const h of db.prefix(`GROUP#${gid}`, 'HASH#')) expect(Object.keys(h).sort()).toEqual(['PK', 'SK', 'hash']);
  });
});

describe('rule 2: wishlists and addresses', () => {
  it('the lobby only shows a member their own wishlist and address', async () => {
    const { gid } = await setupGroup();
    await call('PUT /groups/{gid}/me/wishlist', { sub: 'sub-meera', params: { gid }, body: { wishlist: ['Secret mug'], address: '22 MG Road' } });
    for (const sub of [ORG, 'sub-dev']) {
      const l = await call('GET /groups/{gid}/lobby', { sub, params: { gid } });
      expect(l.raw).not.toContain('Secret mug');
      expect(l.raw).not.toContain('22 MG Road');
      expect(l.body.members.find((m: any) => m.sub === 'sub-meera').ready).toBe(true);
    }
    const own = await call('GET /groups/{gid}/lobby', { sub: 'sub-meera', params: { gid } });
    expect(own.body.me.wishlist).toEqual(['Secret mug']);
  });
});

describe('access rules', () => {
  it('organizer-only routes reject members, and non-members get nothing', async () => {
    const { gid } = await setupGroup();
    const m = { sub: 'sub-meera', params: { gid } };
    expect((await call('POST /groups/{gid}/draw', m)).status).toBe(403);
    expect((await call('PATCH /groups/{gid}', { ...m, body: { locked: true } })).status).toBe(403);
    expect((await call('POST /groups/{gid}/exclusions', { ...m, body: { a: 'sub-dev', b: 'sub-kabir' } })).status).toBe(403);
    expect((await call('DELETE /groups/{gid}/exclusions/{a}/{b}', { sub: 'sub-meera', params: { gid, a: 'sub-dev', b: 'sub-kabir' } })).status).toBe(403);
    expect((await call('DELETE /groups/{gid}/members/{sub}', { sub: 'sub-meera', params: { gid, sub: 'sub-dev' } })).status).toBe(403);
    const stranger = { sub: 'sub-stranger', params: { gid } };
    expect((await call('GET /groups/{gid}/lobby', stranger)).status).toBe(403);
    expect((await call('GET /groups/{gid}/me/slip', stranger)).status).toBe(403);
    expect((await call('GET /groups/{gid}/receipt', stranger)).status).toBe(403);
    expect((await call('GET /groups/{gid}/lobby', { params: { gid } })).status).toBe(401);
  });

  it('a locked group rejects joins with 409, and the code preview says locked', async () => {
    const { gid, code } = await setupGroup(3);
    expect((await call('PATCH /groups/{gid}', { sub: ORG, params: { gid }, body: { locked: true } })).status).toBe(200);
    const j = await call('POST /groups/{gid}/join', { sub: 'sub-late', params: { gid }, body: { name: 'Late', city: 'Pune' } });
    expect(j.status).toBe(409);
    expect(j.body.locked).toBe(true);
    const p = await call('GET /codes/{code}', { params: { code } });
    expect(p.status).toBe(200);
    expect(p.body.locked).toBe(true);
    expect(p.body.size).toBe(4);
    expect(p.body.expected).toBe(8); // for "4 of 8 joined" on the invite
    expect(p.body.organizerCity).toBe('Pune'); // preselected on the join form
    await call('PATCH /groups/{gid}', { sub: ORG, params: { gid }, body: { locked: false } });
    expect((await call('POST /groups/{gid}/join', { sub: 'sub-late', params: { gid }, body: { name: 'Late', city: 'Pune' } })).status).toBe(201);
  });

  it('unknown codes are 404; codes use the unambiguous alphabet', async () => {
    const { code } = await setupGroup(0);
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    expect((await call('GET /codes/{code}', { params: { code: 'ZZZZZZ' } })).status).toBe(404);
    expect((await call('GET /codes/{code}', { params: { code: 'nope' } })).status).toBe(404);
  });

  it('a person can never be kept apart from themselves (400, nothing stored)', async () => {
    const { gid } = await setupGroup(3);
    const r = await call('POST /groups/{gid}/exclusions', { sub: ORG, params: { gid }, body: { a: 'sub-aditi', b: 'sub-aditi' } });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/two different people/);
    expect(db.prefix(`GROUP#${gid}`, 'EXCL#')).toHaveLength(0);
  });

  it('exclusions are 409 after the draw', async () => {
    const { gid } = await setupGroup();
    await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    const r = await call('POST /groups/{gid}/exclusions', { sub: ORG, params: { gid }, body: { a: 'sub-meera', b: 'sub-dev' } });
    expect(r.status).toBe(409);
  });
});

describe('organizer outside the draw', () => {
  it('includeMe=false: the organizer manages the group but gets no slip and is never drawn', async () => {
    const c = await call('POST /groups', {
      sub: ORG,
      body: { name: 'Office', budgetInr: 500, exchangeDate: 'Dec 24', organizerName: 'Priya', city: 'Pune', includeMe: false },
    });
    expect(c.status).toBe(201);
    const gid = c.body.gid;
    for (const [sub, name, city] of FRIENDS.slice(0, 3))
      expect((await call('POST /groups/{gid}/join', { sub, params: { gid }, body: { name, city } })).status).toBe(201);
    const d = await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    expect(d.body.ok).toBe(true);
    expect(d.body.slips).toBe(3);
    const pairs = storedPairs(gid);
    assertDerangement(pairs, FRIENDS.slice(0, 3).map((f) => f[0]));
    expect(Object.values(pairs)).not.toContain(ORG);
    expect((await call('GET /groups/{gid}/me/slip', { sub: ORG, params: { gid } })).body.status).toBe('organizer');
    const l = await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid } });
    expect(l.body.isOrganizer).toBe(true);
    expect(l.body.me.inDraw).toBe(false);
    expect(l.body.members.find((m: any) => m.sub === ORG).slipStatus).toBeNull();
  });
});

describe('draw, dropout and late join', () => {
  it('the impossible setup explains who is stuck, by name', async () => {
    const { gid } = await setupGroup();
    for (const a of ['sub-meera', 'sub-dev'])
      for (const b of [ORG, ...FRIENDS.map((f) => f[0])])
        if (b !== a && b !== 'sub-kabir') await call('POST /groups/{gid}/exclusions', { sub: ORG, params: { gid }, body: { a, b } });
    const d = await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    expect(d.body.ok).toBe(false);
    expect(d.body.stuck.givers.map((g: any) => g.name).sort()).toEqual(['Dev', 'Meera']);
    expect(d.body.stuck.recipients.map((g: any) => g.name)).toEqual(['Kabir']);
    expect(d.body.stuck.suggestions.length).toBeGreaterThan(0);
    expect(db.prefix(`GROUP#${gid}`, 'SLIP#')).toHaveLength(0);
  });

  it('a dropout changes 1–2 slips, marks only those members updated, and keeps a valid, verifiable chain', async () => {
    for (let round = 0; round < 15; round++) {
      db.reset();
      const { gid, code } = await setupGroup();
      await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
      const before = storedPairs(gid);
      const r = await call('DELETE /groups/{gid}/members/{sub}', { sub: ORG, params: { gid, sub: 'sub-dev' } });
      expect(r.status).toBe(200);
      const after = storedPairs(gid);
      const ids = Object.keys(before).filter((x) => x !== 'sub-dev');
      assertDerangement(after, ids);
      const changed = ids.filter((g) => before[g] !== after[g]);
      expect(r.body.fullRedraw).toBe(false);
      expect(r.body.changedSlips).toBe(changed.length);
      expect(changed.length).toBeGreaterThanOrEqual(1);
      expect(changed.length).toBeLessThanOrEqual(2);
      const lobby = await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid } });
      const updated = lobby.body.members.filter((m: any) => m.slipStatus === 'updated').map((m: any) => m.sub);
      expect(updated.sort()).toEqual(changed.sort());
      // receipt: one hash per slip, every slip verifies, root matches, cycle lengths match
      const hashes = db.prefix(`GROUP#${gid}`, 'HASH#').map((h) => h.hash as string);
      expect(hashes).toHaveLength(ids.length);
      for (const s of db.prefix(`GROUP#${gid}`, 'SLIP#'))
        expect(hashes).toContain(await commitHash(code, s.giverSub as string, s.receiverSub as string, s.salt as string));
      expect(lobby.body.group.receipt).toBe(await receiptRoot(hashes));
      expect(lobby.body.group.cycleLengths.slice().sort()).toEqual(cyclesOf(after).map((c) => c.length).sort());
      expect(db.prefix(`USER#sub-dev`, 'GROUP#')).toHaveLength(0);
    }
  });

  it('a late joiner is spliced in: exactly one existing slip changes', async () => {
    const { gid } = await setupGroup();
    await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    const before = storedPairs(gid);
    const j = await call('POST /groups/{gid}/join', { sub: 'sub-neha', params: { gid }, body: { name: 'Neha', city: 'Delhi' } });
    expect(j.status).toBe(201);
    expect(j.body.lateJoin).toBe(true);
    expect(j.body.changedSlips).toBe(1);
    const after = storedPairs(gid);
    assertDerangement(after, [...Object.keys(before), 'sub-neha']);
    const changed = Object.keys(before).filter((g) => before[g] !== after[g]);
    expect(changed).toHaveLength(1);
    expect(after[changed[0]]).toBe('sub-neha');
    expect(after['sub-neha']).toBe(before[changed[0]]);
    const s = await call('GET /groups/{gid}/me/slip', { sub: 'sub-neha', params: { gid } });
    expect(s.body.status).toBe('ready');
    expect(s.body.updated).toBe(false);
  });

  it('a concurrent change (drawVersion moved) makes the dropout fail with 409 and change nothing', async () => {
    const { gid } = await setupGroup();
    await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    const before = JSON.stringify([...db.items.entries()].sort());
    const key = `GROUP#${gid}\u0000META`;
    db.beforeNextWrite = () => {
      const meta = db.items.get(key)!;
      db.items.set(key, { ...meta, drawVersion: (meta.drawVersion as number) + 1 });
    };
    const r = await call('DELETE /groups/{gid}/members/{sub}', { sub: ORG, params: { gid, sub: 'sub-dev' } });
    expect(r.status).toBe(409);
    // everything except the version bump we injected is untouched
    const meta = db.items.get(key)!;
    db.items.set(key, { ...meta, drawVersion: (meta.drawVersion as number) - 1 });
    expect(JSON.stringify([...db.items.entries()].sort())).toBe(before);
  });

  it('a concurrent change also stops a full draw', async () => {
    const { gid } = await setupGroup();
    const key = `GROUP#${gid}\u0000META`;
    db.beforeNextWrite = () => {
      const meta = db.items.get(key)!;
      db.items.set(key, { ...meta, drawVersion: (meta.drawVersion as number) + 1 });
    };
    const r = await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    expect(r.status).toBe(409);
    expect(db.prefix(`GROUP#${gid}`, 'SLIP#')).toHaveLength(0);
  });

  it('the organizer cannot be removed, and the draw needs 3 people', async () => {
    const { gid } = await setupGroup(1);
    const d = await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    expect(d.status).toBe(400);
    expect(d.body.error).toMatch(/at least 3/);
    expect(db.prefix(`GROUP#${gid}`, 'SLIP#')).toHaveLength(0);
    await call('POST /groups/{gid}/join', { sub: 'sub-x', params: { gid }, body: { name: 'X', city: 'Pune' } });
    expect((await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } })).body.ok).toBe(true); // 3 is enough
    expect((await call('DELETE /groups/{gid}/members/{sub}', { sub: ORG, params: { gid, sub: ORG } })).status).toBe(400);
  });

  it('dropping below 3 people clears the draw', async () => {
    const { gid } = await setupGroup(2);
    await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    const r = await call('DELETE /groups/{gid}/members/{sub}', { sub: ORG, params: { gid, sub: 'sub-aditi' } });
    expect(r.body.cleared).toBe(true);
    expect(db.prefix(`GROUP#${gid}`, 'SLIP#')).toHaveLength(0);
    expect(db.prefix(`GROUP#${gid}`, 'HASH#')).toHaveLength(0);
  });
});

describe('group size (expected) limits', () => {
  const mk = (expected: unknown) =>
    call('POST /groups', {
      sub: ORG,
      body: { name: 'Size test', budgetInr: 800, exchangeDate: 'Dec 25', expected, organizerName: 'Priya', city: 'Pune' },
    });

  it('rejects 2 and 51, accepts 3 and 50', async () => {
    expect((await mk(2)).status).toBe(400);
    expect((await mk(3)).status).toBe(201);
    expect((await mk(50)).status).toBe(201);
    expect((await mk(51)).status).toBe(400);
  });

  it('accepts a numeric string (int() coerces it)', async () => {
    expect((await mk('10')).status).toBe(201);
  });

  it('rejects PATCH expected 51', async () => {
    const c = await mk(8);
    const r = await call('PATCH /groups/{gid}', { sub: ORG, params: { gid: c.body.gid }, body: { expected: 51 } });
    expect(r.status).toBe(400);
  });
});

describe('GET /me/groups', () => {
  const mk = async (sub: string, name: string) => {
    const c = await call('POST /groups', {
      sub,
      body: { name, budgetInr: 800, exchangeDate: 'Dec 25', expected: 8, organizerName: 'Priya', city: 'Pune' },
    });
    expect(c.status).toBe(201);
    return c.body.gid as string;
  };

  it('lists hosted and joined groups with the right role and name', async () => {
    const a = await mk('sub-priya', 'Office');
    const b = await mk('sub-priya', 'Family');
    const c = await mk('sub-aditi', 'Neighbours');
    expect((await call('POST /groups/{gid}/join', { sub: 'sub-priya', params: { gid: c }, body: { name: 'Priya', city: 'Pune' } })).status).toBe(201);
    const r = await call('GET /me/groups', { sub: 'sub-priya' });
    expect(r.status).toBe(200);
    const byGid = Object.fromEntries(r.body.groups.map((g: any) => [g.gid, g]));
    expect(r.body.groups).toHaveLength(3);
    expect(byGid[a]).toEqual({ gid: a, role: 'organizer', name: 'Office' });
    expect(byGid[b]).toEqual({ gid: b, role: 'organizer', name: 'Family' });
    expect(byGid[c]).toEqual({ gid: c, role: 'member', name: 'Neighbours' });
  });

  it('returns [] for a user in no groups', async () => {
    await mk('sub-priya', 'Office');
    const r = await call('GET /me/groups', { sub: 'sub-nobody' });
    expect(r.status).toBe(200);
    expect(r.body.groups).toEqual([]);
  });
});

describe('demo routes', () => {
  it('POST /groups/{gid}/demo/members is 404 unless DEMO_MODE=true', async () => {
    const { gid } = await setupGroup(1);
    const prev = process.env.DEMO_MODE;
    delete process.env.DEMO_MODE;
    try {
      expect((await call('POST /groups/{gid}/demo/members', { sub: ORG, params: { gid } })).status).toBe(404);
      process.env.DEMO_MODE = 'false';
      expect((await call('POST /groups/{gid}/demo/members', { sub: ORG, params: { gid } })).status).toBe(404);
    } finally {
      if (prev === undefined) delete process.env.DEMO_MODE;
      else process.env.DEMO_MODE = prev;
    }
  });
});

describe('free budget (a letter, note or voice message)', () => {
  const mk = (body: Record<string, unknown>) =>
    call('POST /groups', { sub: ORG, body: { name: 'Free test', exchangeDate: 'Dec 25', expected: 8, organizerName: 'Priya', city: 'Pune', ...body } });

  it('stores budget 0 with type "free" and returns it on the lobby and the code preview', async () => {
    const c = await mk({ budgetType: 'free' });
    expect(c.status).toBe(201);
    const l = await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid: c.body.gid } });
    expect(l.body.group.budgetInr).toBe(0);
    expect(l.body.group.budgetType).toBe('free');
    const p = await call('GET /codes/{code}', { params: { code: c.body.code } });
    expect(p.body.budgetType).toBe('free');
    expect(p.body.budgetInr).toBe(0);
  });

  it('defaults to "inr" and still requires at least ₹100', async () => {
    const c = await mk({ budgetInr: 800 });
    const l = await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid: c.body.gid } });
    expect(l.body.group.budgetType).toBe('inr');
    expect((await mk({ budgetInr: 0 })).status).toBe(400);
    expect((await mk({ budgetType: 'gold', budgetInr: 800 })).status).toBe(400);
  });

  it('the slip carries the type to the giver', async () => {
    const c = await mk({ budgetType: 'free' });
    const gid = c.body.gid;
    for (const [sub, name, city] of FRIENDS.slice(0, 3)) await call('POST /groups/{gid}/join', { sub, params: { gid }, body: { name, city } });
    expect((await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } })).status).toBe(200);
    const s = await call('GET /groups/{gid}/me/slip', { sub: FRIENDS[0][0], params: { gid } });
    expect(s.body.budgetType).toBe('free');
    expect(s.body.budgetInr).toBe(0);
  });
});

describe('DELETE /groups/{gid}', () => {
  it('only the host can delete; afterwards the group, its code and every member link are gone', async () => {
    const { gid, code } = await setupGroup(3);
    await call('POST /groups/{gid}/draw', { sub: ORG, params: { gid } });
    const member = FRIENDS[0][0];
    expect((await call('DELETE /groups/{gid}', { sub: member, params: { gid } })).status).toBe(403);
    const r = await call('DELETE /groups/{gid}', { sub: ORG, params: { gid } });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ deleted: true });
    expect(db.prefix(`GROUP#${gid}`, '')).toHaveLength(0);
    expect((await call('GET /codes/{code}', { params: { code } })).status).toBe(404);
    expect((await call('GET /groups/{gid}/lobby', { sub: ORG, params: { gid } })).status).toBe(404);
    for (const sub of [ORG, member]) {
      const g = await call('GET /me/groups', { sub });
      expect(g.body.groups.map((x: { gid: string }) => x.gid)).not.toContain(gid);
    }
  });
});
