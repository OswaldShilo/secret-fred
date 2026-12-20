// Lambda "slips": GET /groups/{gid}/me/slip and GET /groups/{gid}/receipt.
// /me/slip is the ONLY route that returns a pair, and it is keyed by the caller's JWT sub.
import { orderBy } from '@secret-fredrick/shared';
import { callerSub } from './lib/auth';
import { K, get, query, requireMember, update, type MemberItem, type SlipItem } from './lib/db';
import { json, param, router, type Event } from './lib/http';

async function mySlip(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const { meta, me } = await requireMember(gid, sub);
  if (me.inDraw === false) return json(200, { status: 'organizer' });
  if (!meta.drawn) return json(200, { status: 'waiting' });
  const slip = await get<SlipItem>(K.slip(gid, sub));
  if (!slip) return json(200, { status: 'waiting' });
  const receiver = await get<MemberItem>(K.member(gid, slip.receiverSub));
  if (!receiver) return json(200, { status: 'waiting' });
  const updated = me.slipStatus === 'updated';
  if (me.slipStatus !== 'opened') await update(K.member(gid, sub), { slipStatus: 'opened' }, { mustExist: true });
  return json(200, {
    status: 'ready',
    updated,
    receiver: {
      sub: slip.receiverSub,
      name: receiver.name,
      city: receiver.city,
      wishlist: receiver.wishlist ?? [],
      address: receiver.address ?? '',
    },
    budgetInr: meta.budgetInr,
    budgetType: meta.budgetType === 'free' ? 'free' : 'inr',
    orderBy: orderBy(receiver.city),
    // What "Verify my slip" needs: hash = sha256(code|giver|receiver|salt)
    code: meta.code,
    giverSub: sub,
    salt: slip.salt,
    hash: slip.hash,
  });
}

async function receipt(event: Event) {
  const sub = callerSub(event);
  const gid = param(event, 'gid');
  const { meta } = await requireMember(gid, sub);
  if (!meta.drawn) return json(200, { drawn: false, receipt: '', hashes: [] });
  const items = await query<{ hash: string }>(`GROUP#${gid}`, 'HASH#');
  return json(200, { drawn: true, receipt: meta.receipt, hashes: items.map((h) => h.hash).sort() });
}

export const handler = router({
  'GET /groups/{gid}/me/slip': mySlip,
  'GET /groups/{gid}/receipt': receipt,
});
