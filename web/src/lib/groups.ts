// "My groups" for the signed-in person: the list, per-group details for the cards and the sidebar,
// the profile (display name + default city, kept in this browser), and the post-sign-in redirect.
import { api, type Lobby } from './api';
import { currentUser, hasSession } from './auth';
import { exchangeTime } from './format';
import { finishSignIn } from './route';

export interface MyGroup {
  gid: string;
  role: 'organizer' | 'member';
  name: string;
}
export interface GroupCard extends MyGroup {
  lobby: Lobby | null;
  status: 'Names not picked yet' | 'Names picked' | 'Match seen';
}

let listCache: Promise<MyGroup[]> | null = null;
export function myGroups(fresh = false): Promise<MyGroup[]> {
  if (fresh || !listCache)
    listCache = api<{ groups: MyGroup[] }>('GET', '/me/groups').then((r) => r.groups).catch((e) => {
      listCache = null;
      throw e;
    });
  return listCache;
}

export const countMyGroups = async () => (await myGroups(true)).length;

/** After the code is verified: `next`, else /groups, else /create. */
export const goAfterSignIn = (next: string | null) =>
  finishSignIn({ next, hasSession, countGroups: countMyGroups, go: (p) => location.replace(p) });

export function statusOf(L: Lobby): GroupCard['status'] {
  if (!L.group.drawn) return 'Names not picked yet';
  return L.me.slipStatus === 'opened' ? 'Match seen' : 'Names picked';
}

/** Every group with its lobby (one request each, in parallel), sorted by exchange date. */
export async function groupCards(): Promise<GroupCard[]> {
  const list = await myGroups(true);
  const cards = await Promise.all(
    list.map(async (g): Promise<GroupCard> => {
      const lobby = await api<Lobby>('GET', `/groups/${encodeURIComponent(g.gid)}/lobby`).catch(() => null);
      return { ...g, name: lobby?.group.name ?? g.name, lobby, status: lobby ? statusOf(lobby) : 'Names not picked yet' };
    }),
  );
  const t = (c: GroupCard) => (c.lobby ? exchangeTime(c.lobby.group.exchangeDate) : Infinity);
  return cards.sort((a, b) => t(a) - t(b) || a.name.localeCompare(b.name));
}

/* ---------- profile (this browser; keyed by the Cognito sub so accounts never mix) ---------- */
export interface Profile {
  name: string;
  city: string;
}
const pkey = () => `sf-profile:${currentUser()?.sub ?? 'anon'}`;
export function getProfile(): Profile {
  try {
    return { name: '', city: '', ...JSON.parse(localStorage.getItem(pkey()) || '{}') };
  } catch {
    return { name: '', city: '' };
  }
}
export function saveProfile(p: Partial<Profile>) {
  try {
    localStorage.setItem(pkey(), JSON.stringify({ ...getProfile(), ...p }));
  } catch {
    /* storage blocked */
  }
}
/** First time someone creates or joins with a name, it becomes their default. */
export function rememberName(name: string, city: string) {
  const p = getProfile();
  if (!p.name || !p.city) saveProfile({ name: p.name || name, city: p.city || city });
}
