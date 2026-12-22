// Lambda "groups": create, code preview, join, lobby, lock, wishlist, exclusions, my groups, delete.
import { randomInt, randomUUID } from 'node:crypto';
import { CITIES, CODE_CHARS, CODE_RE, LIMITS } from '@secret-fredrick/shared';
import { callerSub } from './lib/auth';
import { loadState } from './lib/chain';
import {
  K,
  batchWrite,
  get,
  isConditionFailure,
  loadMeta,
  membersOf,
  exclusionsOf,
  query,
  requireMember,
  requireOrganizer,
  subOfMember,
  transact,
  tx,
  update,
  type FeedItem,
  type MemberItem,
  type MetaItem,
  type Key,
  type TxItem,
} from './lib/db';
import { badRequest, conflict, int, json, notFound, param, parseBody, router, str, type Event } from './lib/http';
import { spliceJoin } from './draw';

const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
const city = (v: unknown) => {
  const c = str(v, 'City', 40);
  if (!CITIES.includes(c)) throw badRequest('Pick a city from the list');
  return c;
};
const busy = () => conflict('The group changed at the same moment. Please try again.');

/* ---------- POST /groups ---------- */
async function createGroup(event: Event) {
  const sub = callerSub(event);
  const b = parseBody(event);
  const name = str(b.name, 'Group name', LIMITS.groupName);
  // budgetType 'free': a letter, note or voice message instead of a bought gift (stored as budget 0)
  if (b.budgetType !== undefined && b.budgetType !== 'inr' && b.budgetType !== 'free') throw badRequest('budgetType must be "inr" or "free"');
  const budgetType: 'inr' | 'free' = b.budgetType === 'free' ? 'free' : 'inr';
  const budgetInr = budgetType === 'free' ? 0 : int(b.budgetInr, 'Budget', 100, 1_000_000);
  const exchangeDate = str(b.exchangeDate, 'Exchange date', 20);
  const expected = b.expected === undefined ? 8 : int(b.expected, 'Group size', LIMITS.minMembers, LIMITS.maxExpected);
  if (b.includeMe !== undefined && typeof b.includeMe !== 'boolean') throw badRequest('includeMe must be true or false');
  const includeMe = b.includeMe !== false;
  const organizerName = str(b.organizerName, 'Your name', LIMITS.personName);
  const organizerCity = city(b.city);
  const gid = randomUUID();
  const now = Date.now();

  // Join codes are unique: the CODE# put is conditional, and we retry on a collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const meta: MetaItem = {
      ...K.meta(gid),
      name,
      budgetInr,
      budgetType,
      exchangeDate,
      code,
      organizerSub: sub,
      organizerName,
      expected,
      locked: false,
      drawVersion: 0,
      drawn: false,
      receipt: '',
      cycleLengths: [],
      createdAt: now,
      memberCount: 1,
    };
    try {
      await transact([
        tx.put(
          { ...K.code(code), gid, name, organizerName, size: 1, budgetInr, budgetType, exchangeDate, locked: false },
          'attribute_not_exists(PK)',
        ),
        tx.put(meta),
        tx.put(memberItem(gid, sub, organizerName, organizerCity, now, includeMe ? {} : { inDraw: false })),
        tx.put({ ...K.userGroup(sub, gid), gid, role: 'organizer', name }),
      ]);
      console.log(JSON.stringify({ event: 'create', gid }));
      return json(201, { gid, code });
    } catch (e) {
      if (!isConditionFailure(e)) throw e;
    }
  }
  throw conflict('Could not find a free group code. Please try again.');
}

function memberItem(gid: string, sub: string, name: string, cityName: string, at: number, extra: Partial<MemberItem> = {}): MemberItem {
  return { ...K.member(gid, sub), sub, name, city: cityName, joinedAt: at, wishlist: [], address: '', ...extra };
}

/* ---------- GET /codes/{code} (public) ---------- */
async function previewCode(event: Event) {
  const code = param(event, 'code').toUpperCase();
  if (!CODE_RE.test(code)) throw notFound('No group with that code');
  const item = await get<Record<string, unknown>>(K.code(code));
  if (!item) throw notFound('No group with that code');
  const { gid, name, organizerName, size, budgetInr, budgetType, exchangeDate, locked } = item;
  // The target size, for "3 of 10 joined", and the host's city, to preselect on the join form. Both are
  // public on the invite already (the host's name is shown; their city is what friends would pick anyway).
  const meta = await get<MetaItem>(K.meta(String(gid)));
  const host = meta ? await get<MemberItem>(K.member(String(gid), meta.organizerSub)) : undefined;
  return json(200, {
    gid,
    code,
    name,
    organizerName,
    organizerCity: host?.city ?? null,
    size,
    expected: meta?.expected ?? null,
    budgetInr,
    budgetType: budgetType === 'free' ? 'free' : 'inr',
    exchangeDate,
    locked: !!locked,
  });
}

/* ---------- POST /groups/{gid}/join ---------- */
async function joinGroup(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const b = parseBody(event);
  const name = str(b.name, 'Your name', LIMITS.personName);
  const res = await addMember(gid, sub, name, city(b.city));
  return json(res.already ? 200 : 201, res);
}

/** Shared by real joins and the demo "simulate a friend scanning" button. */
async function addMember(gid: string, sub: string, name: string, cityName: string, extra: Partial<MemberItem> = {}) {
  const meta = await loadMeta(gid);
  const existing = await get<MemberItem>(K.member(gid, sub));
  if (existing) return { already: true, gid, lateJoin: false, changedSlips: 0 };
  if (meta.locked) throw conflict('The host has closed this group', { locked: true });
  if (meta.memberCount >= LIMITS.maxMembers) throw conflict('This group is full');
  const now = Date.now();
  const count = meta.memberCount + 1;
  const joinBase: TxItem[] = [
    tx.put(memberItem(gid, sub, name, cityName, now, { ...extra, ...(meta.drawn ? { slipStatus: 'sealed' } : {}) }), 'attribute_not_exists(PK)'),
    tx.put({ ...K.userGroup(sub, gid), gid, role: 'member', name: meta.name }),
    tx.put({ ...K.feed(gid, now, sub), sub, name, city: cityName, at: now }),
    tx.update(K.code(meta.code), { size: count }),
  ];
  try {
    if (meta.drawn) {
      const st = await loadState(gid);
      const r = await spliceJoin({ gid, meta, joinerSub: sub, st, joinBase, metaSet: { memberCount: count } });
      return { already: false, gid, lateJoin: true, ...r };
    }
    await transact([
      ...joinBase,
      tx.update(K.meta(gid), { memberCount: count, drawVersion: meta.drawVersion + 1 }, {
        cond: { drawVersion: meta.drawVersion, locked: false },
      }),
    ]);
    console.log(JSON.stringify({ event: 'join', gid }));
    return { already: false, gid, lateJoin: false, changedSlips: 0 };
  } catch (e) {
    if (isConditionFailure(e)) {
      const now2 = await loadMeta(gid);
      if (now2.locked) throw conflict('The host has closed this group', { locked: true });
      throw busy();
    }
    throw e;
  }
}

/* ---------- GET /groups/{gid}/lobby ---------- */
async function lobby(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const { meta, me } = await requireMember(gid, sub);
  const isOrganizer = meta.organizerSub === sub;
  const [members, feed, excl] = await Promise.all([
    membersOf(gid),
    query<FeedItem>(`GROUP#${gid}`, 'FEED#', { limit: 10, newestFirst: true }),
    isOrganizer ? exclusionsOf(gid) : Promise.resolve([]),
  ]);
  members.sort((a, b) => a.joinedAt - b.joinedAt);
  return json(200, {
    group: publicGroup(gid, meta),
    isOrganizer,
    // Rule 2: wishlist and address only to their owner (here) and their Santa (/me/slip).
    me: { sub, name: me.name, city: me.city, wishlist: me.wishlist ?? [], address: me.address ?? '', slipStatus: me.slipStatus ?? null, inDraw: me.inDraw !== false },
    members: members.map((m) => ({
      sub: m.sub,
      name: m.name,
      city: m.city,
      joinedAt: m.joinedAt,
      ready: !!(m.wishlist?.length && m.address),
      slipStatus: meta.drawn && m.inDraw !== false ? (m.slipStatus ?? 'sealed') : null,
      isOrganizer: m.sub === meta.organizerSub,
      inDraw: m.inDraw !== false,
    })),
    feed: feed.map((f) => ({ sub: f.sub, name: f.name, city: f.city, at: f.at })),
    ...(isOrganizer ? { exclusions: excl.map((e) => ({ a: e.a, b: e.b })) } : {}),
  });
}

function publicGroup(gid: string, m: MetaItem) {
  return {
    gid,
    name: m.name,
    budgetInr: m.budgetInr,
    budgetType: m.budgetType === 'free' ? 'free' : 'inr',
    exchangeDate: m.exchangeDate,
    code: m.code,
    organizerName: m.organizerName,
    expected: m.expected,
    locked: !!m.locked,
    drawn: !!m.drawn,
    receipt: m.receipt || '',
    cycleLengths: m.cycleLengths ?? [],
    memberCount: m.memberCount,
  };
}

/* ---------- PATCH /groups/{gid} (organizer: lock, expected size) ---------- */
async function patchGroup(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const meta = await requireOrganizer(gid, sub);
  const b = parseBody(event);
  const set: Record<string, unknown> = {};
  if (b.locked !== undefined) {
    if (typeof b.locked !== 'boolean') throw badRequest('locked must be true or false');
    set.locked = b.locked;
  }
  if (b.expected !== undefined) set.expected = int(b.expected, 'Group size', LIMITS.minMembers, LIMITS.maxExpected);
  if (!Object.keys(set).length) throw badRequest('Nothing to change');
  // Lock closes CODE# too, so a forwarded screenshot of the QR can't add strangers.
  await transact([
    tx.update(K.meta(gid), set),
    ...(set.locked !== undefined ? [tx.update(K.code(meta.code), { locked: set.locked })] : []),
  ]);
  return json(200, { group: publicGroup(gid, { ...meta, ...set } as MetaItem) });
}

/* ---------- PUT /groups/{gid}/me/wishlist ---------- */
async function putWishlist(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  await requireMember(gid, sub);
  const b = parseBody(event);
  if (!Array.isArray(b.wishlist)) throw badRequest('wishlist must be a list');
  if (b.wishlist.length > LIMITS.wishes) throw badRequest(`Up to ${LIMITS.wishes} wishes`);
  const wishlist = b.wishlist.map((w) => str(w, 'Wish', LIMITS.wish));
  const address = str(b.address, 'Address', LIMITS.address, false);
  await update(K.member(gid, sub), { wishlist, address }, { mustExist: true });
  return json(200, { wishlist, address });
}

/* ---------- exclusions (organizer; locked after the draw) ---------- */
async function addExclusion(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const meta = await requireOrganizer(gid, sub);
  if (meta.drawn) throw conflict("Don't-pair rules are fixed once names are picked.");
  const b = parseBody(event);
  const a = str(b.a, 'a', 200);
  const c = str(b.b, 'b', 200);
  if (a === c) throw badRequest('Pick two different people.');
  const [ma, mb] = await Promise.all([get(K.member(gid, a)), get(K.member(gid, c))]);
  if (!ma || !mb) throw notFound('Both people must be in the group');
  const key = K.excl(gid, a, c);
  const [x, y] = key.SK.split('#').slice(1);
  try {
    await transact([
      tx.put({ ...key, a: x, b: y }),
      tx.update(K.meta(gid), { drawVersion: meta.drawVersion + 1 }, { cond: { drawVersion: meta.drawVersion, drawn: false } }),
    ]);
  } catch (e) {
    if (isConditionFailure(e)) throw busy();
    throw e;
  }
  return json(201, { exclusions: (await exclusionsOf(gid)).map((e) => ({ a: e.a, b: e.b })) });
}

async function removeExclusion(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const meta = await requireOrganizer(gid, sub);
  if (meta.drawn) throw conflict("Don't-pair rules are fixed once names are picked.");
  const a = param(event, 'a');
  const b = param(event, 'b');
  try {
    await transact([
      tx.del(K.excl(gid, a, b)),
      tx.update(K.meta(gid), { drawVersion: meta.drawVersion + 1 }, { cond: { drawVersion: meta.drawVersion, drawn: false } }),
    ]);
  } catch (e) {
    if (isConditionFailure(e)) throw busy();
    throw e;
  }
  return json(200, { exclusions: (await exclusionsOf(gid)).map((e) => ({ a: e.a, b: e.b })) });
}

/* ---------- GET /me/groups ---------- */
async function myGroups(event: Event) {
  const sub = callerSub(event);
  const items = await query<{ gid: string; role: string; name: string }>(`USER#${sub}`, 'GROUP#');
  return json(200, { groups: items.map(({ gid, role, name }) => ({ gid, role, name })) });
}

/* ---------- demo tools (off unless DEMO_MODE=true) ---------- */
const SAMPLE = [
  { name: 'Aditi', city: 'Pune', wishlist: ['Plant pot', 'Sketchbook'], address: '7 Baner Road, Pune' },
  { name: 'Rohan', city: 'Pune', wishlist: ['Board game', 'Coffee beans'], address: '7 Baner Road, Pune' },
  { name: 'Meera', city: 'Kochi', wishlist: ['Ceramic mug', 'Canvas tote bag', 'Reading lamp'], address: '22 MG Road, Kochi' },
  { name: 'Kabir', city: 'Delhi', wishlist: [], address: '' },
  { name: 'Ananya', city: 'Bengaluru', wishlist: ['Scented candle', 'Paperback by a new author'], address: '3 Indiranagar, Bengaluru' },
  { name: 'Arjun', city: 'Bengaluru', wishlist: ['Cycling gloves'], address: '3 Indiranagar, Bengaluru' },
  { name: 'Dev', city: 'Mumbai', wishlist: [], address: '' },
];

async function demoMember(event: Event) {
  if (process.env.DEMO_MODE !== 'true') throw notFound('No such route');
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  await requireOrganizer(gid, sub);
  const names = new Set((await membersOf(gid)).map((m) => m.name));
  const next = SAMPLE.find((s) => !names.has(s.name));
  if (!next) throw conflict('Everyone from the sample group is already here.');
  const { name, city: c, ...extra } = next;
  const res = await addMember(gid, `demo-${randomUUID()}`, name, c, extra);
  return json(201, { ...res, name, city: c });
}

/* ---------- DELETE /groups/{gid} (host only) ---------- */
// Removes the whole group: its code, every member, rule, match, proof hash and feed entry, and the group from
// every member's "My groups". Joining is closed first so nobody slips in while the rows go.
const GROUP_ROWS = ['MEMBER#', 'EXCL#', 'SLIP#', 'HASH#', 'FEED#'];
async function deleteGroup(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const meta = await requireOrganizer(gid, sub);
  await update(K.meta(gid), { locked: true });
  const rows = (await Promise.all(GROUP_ROWS.map((p) => query<Key>(`GROUP#${gid}`, p)))).flat();
  const members = rows.filter((r) => r.SK.startsWith('MEMBER#'));
  await batchWrite(
    [],
    [
      ...rows.map(({ PK, SK }) => ({ PK, SK })),
      ...members.map((m) => K.userGroup(subOfMember(m), gid)),
      K.code(meta.code),
      K.meta(gid),
    ],
  );
  console.log(JSON.stringify({ event: 'delete-group', gid, rows: rows.length }));
  return json(200, { deleted: true });
}

export const handler = router({
  'POST /groups': createGroup,
  'GET /codes/{code}': previewCode,
  'POST /groups/{gid}/join': joinGroup,
  'GET /groups/{gid}/lobby': lobby,
  'PATCH /groups/{gid}': patchGroup,
  'PUT /groups/{gid}/me/wishlist': putWishlist,
  'POST /groups/{gid}/exclusions': addExclusion,
  'DELETE /groups/{gid}/exclusions/{a}/{b}': removeExclusion,
  'GET /me/groups': myGroups,
  'POST /groups/{gid}/demo/members': demoMember,
  'DELETE /groups/{gid}': deleteGroup,
});

