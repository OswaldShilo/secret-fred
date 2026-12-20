// Everything that reads or writes SLIP# / HASH# items lives here (plus slips.ts for GET /me/slip).
import { randomBytes, randomUUID } from 'node:crypto';
import { commitHash, cyclesOf, receiptRoot, type Exclusion, type Pairs } from '@secret-fredrick/shared';
import {
  K,
  batchWrite,
  exclusionsOf,
  membersOf,
  query,
  tx,
  update,
  type ChatThreadItem,
  type MemberItem,
  type MetaItem,
  type SlipItem,
  type TxItem,
} from './db';

/** 64-bit random salt from node:crypto. */
export const newSalt = () => randomBytes(8).toString('hex');

export interface GroupState {
  members: MemberItem[];
  ids: string[];
  exclusions: Exclusion[];
  slips: Map<string, SlipItem>;
  pairs: Pairs;
}

export async function loadState(gid: string): Promise<GroupState> {
  const [members, excl, slipItems] = await Promise.all([
    membersOf(gid),
    exclusionsOf(gid),
    query<SlipItem>(`GROUP#${gid}`, 'SLIP#'),
  ]);
  const slips = new Map(slipItems.map((s) => [s.giverSub, s]));
  const pairs: Pairs = {};
  for (const s of slipItems) pairs[s.giverSub] = s.receiverSub;
  return {
    members,
    // only people taking part are drawn (an organizer can run the group without playing)
    ids: members.filter((m) => m.inDraw !== false).map((m) => m.sub),
    exclusions: excl.map((e) => [e.a, e.b] as Exclusion),
    slips,
    pairs,
  };
}

export async function sealSlip(
  gid: string,
  code: string,
  giverSub: string,
  receiverSub: string,
  version: number,
): Promise<SlipItem> {
  const salt = newSalt();
  const hash = await commitHash(code, giverSub, receiverSub, salt);
  return { ...K.slip(gid, giverSub), giverSub, receiverSub, salt, hash, version };
}

/** Hash items carry no giver: the receipt endpoint can never say who holds which hash. */
export const hashItem = (gid: string, hash: string) => ({ ...K.hash(gid, hash), hash });

function chatThread(
  gid: string,
  santaSub: string,
  gifteeSub: string,
  drawVersion: number,
  revealAt: string | null,
): ChatThreadItem {
  const threadId = randomUUID();
  return {
    ...K.thread(gid, threadId),
    threadId,
    santaSub,
    gifteeSub,
    drawVersion,
    revealAt,
    archived: false,
    createdAt: Date.now(),
  };
}

async function activeChatThreads(gid: string): Promise<ChatThreadItem[]> {
  const items = await query<ChatThreadItem>(`GROUP#${gid}`, 'CHAT#');
  return items.filter((item) => item.SK.endsWith('#META') && !item.archived);
}

/** Receipt root over the full set of slips after a change. */
export async function rootFor(slips: Iterable<{ hash: string }>): Promise<string> {
  return receiptRoot([...slips].map((s) => s.hash));
}

/**
 * A local repair (dropout or late join) as ONE TransactWriteItems, conditional on drawVersion.
 * `changed` givers get a fresh salt + hash and slipStatus=updated (unless listed in `fresh`).
 */
export async function repairItems(opts: {
  gid: string;
  meta: MetaItem;
  oldSlips: Map<string, SlipItem>;
  newPairs: Pairs;
  changed: string[];
  removedGiver?: string;
  freshGiver?: string;
}): Promise<{ items: TxItem[]; metaSet: Record<string, unknown> }> {
  const { gid, meta, oldSlips, newPairs, changed, removedGiver, freshGiver } = opts;
  const version = meta.drawVersion + 1;
  const items: TxItem[] = [];
  const finalSlips = new Map(oldSlips);
  if (removedGiver) {
    const s = oldSlips.get(removedGiver);
    if (s) {
      items.push(tx.del(K.slip(gid, removedGiver)), tx.del(K.hash(gid, s.hash)));
      finalSlips.delete(removedGiver);
    }
  }
  for (const g of changed) {
    const old = oldSlips.get(g);
    if (old) items.push(tx.del(K.hash(gid, old.hash)));
    const slip = await sealSlip(gid, meta.code, g, newPairs[g], version);
    finalSlips.set(g, slip);
    items.push(tx.put(slip), tx.put(hashItem(gid, slip.hash)));
    if (g !== freshGiver) items.push(tx.update(K.member(gid, g), { slipStatus: 'updated' }, { mustExist: true }));
  }
  const affectedGivers = new Set([...changed, ...(removedGiver ? [removedGiver] : [])]);
  const oldThreads = await activeChatThreads(gid);
  for (const thread of oldThreads) {
    if (affectedGivers.has(thread.santaSub))
      items.push(tx.update(K.thread(gid, thread.threadId), { archived: true }, { mustExist: true }));
  }
  for (const giverSub of changed)
    items.push(tx.put(chatThread(gid, giverSub, newPairs[giverSub], version, meta.exchangeDate || null)));

  const metaSet = {
    drawVersion: version,
    receipt: await rootFor(finalSlips.values()),
    cycleLengths: cyclesOf(newPairs).map((c) => c.length),
  };
  return { items, metaSet };
}

/**
 * A full draw (or redraw). Too many items for one transaction in a big group, so it is guarded
 * by bumping drawVersion first (conditional), which makes any concurrent repair or draw fail.
 */
export async function writeFullDraw(opts: {
  gid: string;
  meta: MetaItem;
  pairs: Pairs;
  oldSlips: Map<string, SlipItem>;
  status: 'sealed' | 'updated';
  expectedVersion?: number;
}): Promise<{ receipt: string; cycleLengths: number[] }> {
  const { gid, meta, pairs, oldSlips, status } = opts;
  const from = opts.expectedVersion ?? meta.drawVersion;
  const version = from + 1;
  // 1) take the lock: nobody can read a half-written draw (drawn=false), and concurrent writers fail.
  await update(K.meta(gid), { drawVersion: version, drawn: false }, { cond: { drawVersion: from } });
  // 2) replace every slip and hash
  const slips: SlipItem[] = [];
  for (const [g, r] of Object.entries(pairs)) slips.push(await sealSlip(gid, meta.code, g, r, version));
  // A batch may not put and delete the same key, so slips that get overwritten are not deleted.
  const deletes = [...oldSlips.values()].flatMap((s) =>
    s.giverSub in pairs ? [K.hash(gid, s.hash)] : [K.slip(gid, s.giverSub), K.hash(gid, s.hash)],
  );
  const oldThreads = await activeChatThreads(gid);
  const archivedThreads = oldThreads.map((thread) => ({ ...thread, archived: true }));
  const newThreads = Object.entries(pairs).map(([giverSub, receiverSub]) =>
    chatThread(gid, giverSub, receiverSub, version, meta.exchangeDate || null),
  );
  await batchWrite([...slips, ...slips.map((s) => hashItem(gid, s.hash)), ...archivedThreads, ...newThreads], deletes);
  for (const g of Object.keys(pairs)) await update(K.member(gid, g), { slipStatus: status }, { mustExist: true });
  // 3) publish the receipt
  const receipt = await rootFor(slips);
  const cycleLengths = cyclesOf(pairs).map((c) => c.length);
  await update(K.meta(gid), { drawn: true, receipt, cycleLengths }, { cond: { drawVersion: version } });
  return { receipt, cycleLengths };
}

/** Throw away the draw entirely (the group dropped below 3 people). */
export async function clearDraw(gid: string, oldSlips: Map<string, SlipItem>, expectedVersion: number) {
  await update(
    K.meta(gid),
    { drawVersion: expectedVersion + 1, drawn: false, receipt: '', cycleLengths: [] },
    { cond: { drawVersion: expectedVersion } },
  );
  const chatItems = await query<{ PK: string; SK: string }>(`GROUP#${gid}`, 'CHAT#');
  const deletes = [
    ...[...oldSlips.values()].flatMap((s) => [K.slip(gid, s.giverSub), K.hash(gid, s.hash)]),
    ...chatItems.map(({ PK, SK }) => ({ PK, SK })),
  ];
  await batchWrite([], deletes);
}
