import { randomUUID } from 'node:crypto';
import type { ChatMessage, ChatRole, ChatThreadSummary } from '@secret-fredrick/shared';
import { callerSub } from './lib/auth';
import {
  K,
  get,
  put,
  query,
  requireMember,
  type ChatMessageItem,
  type ChatThreadItem,
  type MemberItem,
  type MetaItem,
} from './lib/db';
import { conflict, forbidden, json, notFound, param, parseBody, router, str, type Event } from './lib/http';

function isRevealed(revealAt: string | null, now = Date.now()): boolean {
  if (!revealAt) return false;
  // Support both YYYY-MM-DD (end-of-day UTC so timezones don't leak early) and full ISO timestamps.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(revealAt) ? `${revealAt}T23:59:59.999Z` : revealAt;
  const ts = Date.parse(normalized);
  return Number.isFinite(ts) && now >= ts;
}

async function groupThreads(gid: string): Promise<ChatThreadItem[]> {
  const items = await query<ChatThreadItem>(`GROUP#${gid}`, 'CHAT#');
  return items.filter((it) => it.SK.endsWith('#META') && !it.archived);
}

async function buildSummary(gid: string, meta: MetaItem, sub: string, thread: ChatThreadItem): Promise<ChatThreadSummary | null> {
  const role: ChatRole | null =
    thread.santaSub === sub ? 'SANTA' : thread.gifteeSub === sub ? 'GIFTEE' : null;
  if (!role) return null;

  const revealAt = thread.revealAt ?? meta.exchangeDate ?? null;
  const revealed = isRevealed(revealAt);
  let counterpartyLabel = role === 'SANTA' ? 'Giftee' : 'Secret Santa';
  if (revealed && role === 'GIFTEE') {
    const santa = await get<MemberItem>(K.member(gid, thread.santaSub));
    if (santa?.name) counterpartyLabel = santa.name;
  }

  return {
    threadId: thread.threadId,
    role,
    revealAt,
    revealed,
    counterpartyLabel,
    archived: !!thread.archived,
  };
}

async function listChats(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const { meta } = await requireMember(gid, sub);
  if (!meta.drawn) return json(200, { threads: [] });

  const threads = await groupThreads(gid);
  const mine = threads.filter((t) => t.santaSub === sub || t.gifteeSub === sub);
  if (!mine.length) throw forbidden('You are not in a chat');
  const summaries = (await Promise.all(mine.map((t) => buildSummary(gid, meta, sub, t)))).filter(
    (x): x is ChatThreadSummary => x !== null,
  );
  return json(200, { threads: summaries });
}

async function getMessages(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const threadId = param(event, 'threadId');
  const { meta } = await requireMember(gid, sub);

  const thread = await get<ChatThreadItem>(K.thread(gid, threadId));
  if (!thread || thread.archived) throw notFound('Chat thread not found');
  const summary = await buildSummary(gid, meta, sub, thread);
  if (!summary) throw forbidden('You are not in this chat');

  const rawMsgs = await query<ChatMessageItem>(`GROUP#${gid}`, `CHAT#${threadId}#MSG#`);
  const messages: ChatMessage[] = rawMsgs.map((m) => ({
    id: m.id,
    senderRole: m.senderRole,
    body: m.body,
    createdAt: m.createdAt,
  }));

  return json(200, { ...summary, messages });
}

async function sendMessage(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const threadId = param(event, 'threadId');
  await requireMember(gid, sub);

  const thread = await get<ChatThreadItem>(K.thread(gid, threadId));
  if (!thread) throw notFound('Chat thread not found');
  if (thread.archived) throw conflict('This chat is archived');

  const senderRole: ChatRole =
    thread.santaSub === sub ? 'SANTA' : thread.gifteeSub === sub ? 'GIFTEE' : (() => { throw forbidden('You are not in this chat'); })();

  const b = parseBody(event);
  const body = str(b.body, 'Message', 500);
  const now = Date.now();
  const id = randomUUID();

  const item: ChatMessageItem = {
    ...K.chatMsg(gid, threadId, now, id),
    id,
    senderRole,
    body,
    createdAt: now,
  };
  await put(item);
  return json(201, { message: { id, senderRole, body, createdAt: now } satisfies ChatMessage });
}

export const handler = router({
  'GET /groups/{gid}/me/chats': listChats,
  'GET /groups/{gid}/me/chats/{threadId}/messages': getMessages,
  'POST /groups/{gid}/me/chats/{threadId}/messages': sendMessage,
});