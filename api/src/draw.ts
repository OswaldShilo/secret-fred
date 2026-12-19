// Lambda "draw": POST /groups/{gid}/draw, DELETE /groups/{gid}/members/{sub}, and the late-join splice.
// Rule 1: nothing here ever returns a giver -> receiver pair.
import { removeFromDraw, runDraw, spliceLateJoiner } from '@secret-fredrick/shared';
import { callerSub } from './lib/auth';
import { clearDraw, loadState, repairItems, writeFullDraw, type GroupState } from './lib/chain';
import {
  K,
  isConditionFailure,
  requireOrganizer,
  transact,
  tx,
  type MetaItem,
  type TxItem,
} from './lib/db';
import { badRequest, conflict, json, notFound, param, router, type Event } from './lib/http';

const busy = () => conflict('The group changed at the same moment. Please try again.');

async function postDraw(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const meta = await requireOrganizer(gid, sub);
  const st = await loadState(gid);
  if (st.ids.length < 3) throw badRequest('Add at least 3 people before picking names.');
  const res = runDraw(st.ids, st.exclusions);
  if (!res.ok) {
    const name = (s: string) => st.members.find((m) => m.sub === s)?.name ?? '?';
    // Hall's witness: names only. These are members the organizer already sees, never pairs.
    return json(200, {
      ok: false,
      stuck: {
        givers: res.stuck.givers.map((s) => ({ sub: s, name: name(s) })),
        recipients: res.stuck.recipients.map((s) => ({ sub: s, name: name(s) })),
        suggestions: res.stuck.suggestions.map(([a, b]) => ({ a, b, aName: name(a), bName: name(b) })),
      },
    });
  }
  try {
    const { receipt, cycleLengths } = await writeFullDraw({
      gid,
      meta,
      pairs: res.pairs,
      oldSlips: st.slips,
      status: 'sealed',
    });
    console.log(JSON.stringify({ event: 'draw', gid, size: st.ids.length }));
    return json(200, { ok: true, cycleLengths, receipt, slips: st.ids.length });
  } catch (e) {
    if (isConditionFailure(e)) throw busy();
    throw e;
  }
}

async function deleteMember(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const target = param(event, 'sub');
  const meta = await requireOrganizer(gid, sub);
  if (target === meta.organizerSub) throw badRequest("The organizer can't leave their own group.");
  const st = await loadState(gid);
  if (!st.members.some((m) => m.sub === target)) throw notFound('No such member');
  const v = meta.drawVersion;
  const count = st.members.length - 1;
  const base: TxItem[] = [
    tx.del(K.member(gid, target)),
    tx.del(K.userGroup(target, gid)),
    ...st.exclusions.filter(([a, b]) => a === target || b === target).map(([a, b]) => tx.del(K.excl(gid, a, b))),
    tx.update(K.code(meta.code), { size: count }),
  ];
  const metaUpdate = (set: Record<string, unknown>) =>
    tx.update(K.meta(gid), { memberCount: count, ...set }, { cond: { drawVersion: v } });

  try {
    if (!meta.drawn) {
      await transact([...base, metaUpdate({ drawVersion: v + 1 })]);
      log('dropout', gid, 0, false);
      return json(200, { removed: target, drawn: false, changedSlips: 0, fullRedraw: false });
    }
    const out = removeFromDraw(st.ids, st.exclusions, st.pairs, target);
    if (out.pairs && !out.fullRedraw) {
      // The common case: one TransactWriteItems, conditional on drawVersion.
      const { items, metaSet } = await repairItems({
        gid,
        meta,
        oldSlips: st.slips,
        newPairs: out.pairs,
        changed: out.changed,
        removedGiver: target,
      });
      await transact([...base, ...items, metaUpdate(metaSet)]);
      log('dropout', gid, out.changed.length, false);
      return json(200, { removed: target, drawn: true, changedSlips: out.changed.length, fullRedraw: false });
    }
    await transact([...base, metaUpdate({ drawVersion: v + 1 })]);
    if (out.pairs) {
      await writeFullDraw({ gid, meta, pairs: out.pairs, oldSlips: st.slips, status: 'updated', expectedVersion: v + 1 });
      log('dropout', gid, out.changed.length, true);
      return json(200, { removed: target, drawn: true, changedSlips: out.changed.length, fullRedraw: true });
    }
    await clearDraw(gid, st.slips, v + 1);
    log('dropout', gid, 0, true);
    return json(200, { removed: target, drawn: false, changedSlips: 0, fullRedraw: false, cleared: true });
  } catch (e) {
    if (isConditionFailure(e)) throw busy();
    throw e;
  }
}

/**
 * Late join after the draw: splice the joiner in (X -> J -> Y), so only X's existing slip changes.
 * `joinBase` holds the join's own writes (member, feed, user index, code size).
 */
export async function spliceJoin(opts: {
  gid: string;
  meta: MetaItem;
  joinerSub: string;
  st: GroupState;
  joinBase: TxItem[];
  metaSet: Record<string, unknown>;
}): Promise<{ changedSlips: number; fullRedraw: boolean }> {
  const { gid, meta, joinerSub, st, joinBase, metaSet } = opts;
  const v = meta.drawVersion;
  const all = [...st.ids, joinerSub];
  const out = spliceLateJoiner(all, st.exclusions, st.pairs, joinerSub);
  const metaCond = { drawVersion: v, locked: false };
  if (out.pairs && !out.fullRedraw) {
    const r = await repairItems({
      gid,
      meta,
      oldSlips: st.slips,
      newPairs: out.pairs,
      changed: out.changed,
      freshGiver: joinerSub,
    });
    await transact([...joinBase, ...r.items, tx.update(K.meta(gid), { ...metaSet, ...r.metaSet }, { cond: metaCond })]);
    log('late-join', gid, out.changed.length - 1, false);
    return { changedSlips: out.changed.length - 1, fullRedraw: false };
  }
  if (!out.pairs) throw conflict("Fredrick can't fit you in. Ask the host to remove a don't-pair rule.");
  await transact([...joinBase, tx.update(K.meta(gid), { ...metaSet, drawVersion: v + 1 }, { cond: metaCond })]);
  await writeFullDraw({ gid, meta, pairs: out.pairs, oldSlips: st.slips, status: 'updated', expectedVersion: v + 1 });
  log('late-join', gid, all.length, true);
  return { changedSlips: all.length, fullRedraw: true };
}

/** Log events, never pairs. */
function log(event: string, gid: string, changedSlips: number, fullRedraw: boolean) {
  console.log(JSON.stringify({ event, gid, changedSlips, fullRedraw }));
}

export const handler = router({
  'POST /groups/{gid}/draw': postDraw,
  'DELETE /groups/{gid}/members/{sub}': deleteMember,
});
