import { beforeEach, describe, expect, it } from 'vitest';
import { FakeDb } from './fakeDb';
import { handler as chat } from '../src/chat';
import { handler as draw } from '../src/draw';
import { handler as groups } from '../src/groups';
import type { Event } from '../src/lib/http';

const db = new FakeDb();
process.env.TABLE_NAME = 'SecretFredrick';

type Handler = (event: Event) => Promise<{ statusCode?: number; body?: string }>;
type Response = { status: number; body: any; raw: string };

async function call(
  handler: Handler,
  routeKey: string,
  opts: { sub?: string; params?: Record<string, string>; body?: unknown } = {},
): Promise<Response> {
  const result = await handler({
    routeKey,
    pathParameters: opts.params,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    isBase64Encoded: false,
    requestContext: opts.sub ? { authorizer: { jwt: { claims: { sub: opts.sub }, scopes: [] } } } : {},
  } as unknown as Event);
  const raw = typeof result.body === 'string' ? result.body : '';
  return { status: result.statusCode ?? 0, body: raw ? JSON.parse(raw) : null, raw };
}

const HOST = 'sub-host';
const MEMBERS = [
  ['sub-aditi', 'Aditi', 'Pune'],
  ['sub-rohan', 'Rohan', 'Pune'],
  ['sub-meera', 'Meera', 'Kochi'],
  ['sub-kabir', 'Kabir', 'Delhi'],
  ['sub-ananya', 'Ananya', 'Bengaluru'],
  ['sub-arjun', 'Arjun', 'Bengaluru'],
  ['sub-dev', 'Dev', 'Mumbai'],
] as const;

async function setupGroup(memberCount: number = MEMBERS.length) {
  const created = await call(groups, 'POST /groups', {
    sub: HOST,
    body: {
      name: 'Chat test',
      budgetInr: 800,
      exchangeDate: '2999-12-25',
      organizerName: 'Host',
      city: 'Pune',
      includeMe: false,
    },
  });
  expect(created.status).toBe(201);
  const gid = created.body.gid as string;
  for (const [sub, name, city] of MEMBERS.slice(0, memberCount)) {
    const joined = await call(groups, 'POST /groups/{gid}/join', {
      sub,
      params: { gid },
      body: { name, city },
    });
    expect(joined.status).toBe(201);
  }
  const drawn = await call(draw, 'POST /groups/{gid}/draw', { sub: HOST, params: { gid } });
  expect(drawn.body.ok).toBe(true);
  return gid;
}

const activeThreads = (gid: string) =>
  db.prefix(`GROUP#${gid}`, 'CHAT#').filter((item) => item.SK.endsWith('#META') && !item.archived);
const threadKey = (gid: string, id: string) => `GROUP#${gid}\u0000CHAT#${id}#META`;

beforeEach(() => db.reset());

describe('masked chat', () => {
  it('only participants can read/send, and message roles come from the JWT participant', async () => {
    const gid = await setupGroup();
    const thread = activeThreads(gid)[0];
    const threadId = thread.threadId as string;
    expect(thread.drawVersion).toBe(db.items.get(`GROUP#${gid}\u0000META`)?.drawVersion);
    const santaSub = thread.santaSub as string;
    const gifteeSub = thread.gifteeSub as string;

    const santaChats = await call(chat, 'GET /groups/{gid}/me/chats', { sub: santaSub, params: { gid } });
    const gifteeChats = await call(chat, 'GET /groups/{gid}/me/chats', { sub: gifteeSub, params: { gid } });
    expect(santaChats.body.threads).toEqual(expect.arrayContaining([
      expect.objectContaining({ threadId, role: 'SANTA' }),
    ]));
    expect(gifteeChats.body.threads).toEqual(expect.arrayContaining([
      expect.objectContaining({ threadId, role: 'GIFTEE' }),
    ]));

    expect((await call(chat, 'GET /groups/{gid}/me/chats', { sub: HOST, params: { gid } })).status).toBe(403);
    expect((await call(chat, 'GET /groups/{gid}/me/chats', { sub: 'sub-stranger', params: { gid } })).status).toBe(403);
    for (const method of ['GET', 'POST']) {
      const route = `${method} /groups/{gid}/me/chats/{threadId}/messages`;
      expect((await call(chat, route, { sub: HOST, params: { gid, threadId }, body: { body: 'Hello' } })).status).toBe(403);
      expect((await call(chat, route, { sub: 'sub-stranger', params: { gid, threadId }, body: { body: 'Hello' } })).status).toBe(403);
    }

    const sent = await call(chat, 'POST /groups/{gid}/me/chats/{threadId}/messages', {
      sub: gifteeSub,
      params: { gid, threadId },
      body: { body: 'Hello!', senderRole: 'SANTA', santaSub: 'spoofed' },
    });
    expect(sent.status).toBe(201);
    expect(sent.body.message.senderRole).toBe('GIFTEE');
    expect(sent.raw).not.toContain('santaSub');
    expect(sent.raw).not.toContain('gifteeSub');
    expect((await call(chat, 'POST /groups/{gid}/me/chats/{threadId}/messages', {
      sub: gifteeSub,
      params: { gid, threadId },
      body: { body: 'x'.repeat(501) },
    })).status).toBe(400);
  });

  it('masks identities until revealAt and reveals only the Santa name to the giftee', async () => {
    const gid = await setupGroup();
    const thread = activeThreads(gid).find((item) => item.gifteeSub === 'sub-meera')!;
    const threadId = thread.threadId as string;
    const santaSub = thread.santaSub as string;
    const santaKey = `GROUP#${gid}\u0000MEMBER#${santaSub}`;
    db.items.set(santaKey, { ...db.items.get(santaKey)!, email: 'santa@example.test' });

    const before = await call(chat, 'GET /groups/{gid}/me/chats/{threadId}/messages', {
      sub: 'sub-meera',
      params: { gid, threadId },
    });
    expect(before.status).toBe(200);
    expect(before.body.role).toBe('GIFTEE');
    expect(before.body.counterpartyLabel).toBe('Secret Santa');
    expect(before.raw).not.toContain(santaSub);
    expect(before.raw).not.toContain('santaSub');
    expect(before.raw).not.toContain('gifteeSub');
    expect(before.raw).not.toContain('santa@example.test');

    db.items.set(threadKey(gid, threadId), { ...thread, revealAt: '2000-01-01' });
    const after = await call(chat, 'GET /groups/{gid}/me/chats/{threadId}/messages', {
      sub: 'sub-meera',
      params: { gid, threadId },
    });
    expect(after.body.revealed).toBe(true);
    expect(after.body.counterpartyLabel).toBe(MEMBERS.find(([sub]) => sub === santaSub)?.[1]);
    expect(after.raw).not.toContain(santaSub);
    expect(after.raw).not.toContain('santaSub');
    expect(after.raw).not.toContain('gifteeSub');
    expect(after.raw).not.toContain('santa@example.test');
  });

  it('archives the dropout’s previous thread during repair', async () => {
    const gid = await setupGroup();
    const oldThreads = activeThreads(gid);
    const droppedThread = oldThreads.find((item) => item.santaSub === 'sub-dev')!;
    const changedEdge = oldThreads.find((item) => item.gifteeSub === 'sub-dev' && item.santaSub !== 'sub-dev')!;
    const droppedThreadId = droppedThread.threadId as string;

    const removed = await call(draw, 'DELETE /groups/{gid}/members/{sub}', {
      sub: HOST,
      params: { gid, sub: 'sub-dev' },
    });

    expect(removed.status).toBe(200);
    expect(removed.body.fullRedraw).toBe(false);
    expect(db.items.get(threadKey(gid, droppedThreadId))?.archived).toBe(true);
    expect(activeThreads(gid).length).toBe(6);
    const repairedThread = activeThreads(gid).find((item) => item.santaSub === changedEdge.santaSub);
    expect(repairedThread).toBeDefined();
    expect(repairedThread?.threadId).not.toBe(changedEdge.threadId);
    expect(repairedThread?.gifteeSub).not.toBe('sub-dev');
    expect(repairedThread?.drawVersion).toBeGreaterThan(changedEdge.drawVersion as number);
    const archived = await call(chat, 'GET /groups/{gid}/me/chats/{threadId}/messages', {
      sub: changedEdge.santaSub as string,
      params: { gid, threadId: changedEdge.threadId as string },
    });
    expect(archived.status).toBe(404);
  });

  it('archives old threads and creates fresh ones on redraw and late join', async () => {
    const gid = await setupGroup();
    const original = activeThreads(gid);
    expect((await call(draw, 'POST /groups/{gid}/draw', { sub: HOST, params: { gid } })).status).toBe(200);
    expect(original.every((thread) => db.items.get(threadKey(gid, thread.threadId as string))?.archived)).toBe(true);
    expect(activeThreads(gid)).toHaveLength(7);
    expect(activeThreads(gid).some((thread) => original.some((old) => old.threadId === thread.threadId))).toBe(false);

    const oldThreads = activeThreads(gid);
    const joined = await call(groups, 'POST /groups/{gid}/join', {
      sub: 'sub-late',
      params: { gid },
      body: { name: 'Late', city: 'Pune' },
    });
    expect(joined.status).toBe(201);
    expect(joined.body.lateJoin).toBe(true);
    expect(activeThreads(gid)).toHaveLength(8);
    expect(oldThreads.some((thread) => db.items.get(threadKey(gid, thread.threadId as string))?.archived)).toBe(true);
    expect(activeThreads(gid).some((thread) => thread.santaSub === 'sub-late')).toBe(true);
  });

  it('deletes chat threads and messages when a dropout clears the draw', async () => {
    const gid = await setupGroup(3);
    const oldThreads = activeThreads(gid);
    const previousMessage = await call(chat, 'POST /groups/{gid}/me/chats/{threadId}/messages', {
      sub: oldThreads[0].santaSub as string,
      params: { gid, threadId: oldThreads[0].threadId as string },
      body: { body: 'This will be cleared with the draw.' },
    });
    expect(previousMessage.status).toBe(201);
    const removed = await call(draw, 'DELETE /groups/{gid}/members/{sub}', {
      sub: HOST,
      params: { gid, sub: 'sub-aditi' },
    });
    expect(removed.body.cleared).toBe(true);
    expect(db.prefix(`GROUP#${gid}`, 'CHAT#')).toHaveLength(0);
    expect(oldThreads).toHaveLength(3);
  });
});
