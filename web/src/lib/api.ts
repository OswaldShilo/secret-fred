// fetch wrapper: adds the Cognito ID token, base URL from PUBLIC_API_URL.
import type { ChatMessage, ChatThreadSummary } from '@secret-fredrick/shared';
import { getIdToken, goSignIn } from './auth';

const BASE = String(import.meta.env.PUBLIC_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export async function api<T>(method: string, path: string, body?: unknown, opts: { auth?: boolean } = {}): Promise<T> {
  if (!BASE) throw new ApiError(0, 'PUBLIC_API_URL is not set. Copy .env.example to web/.env and fill it in.');
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (opts.auth !== false) {
    const token = await getIdToken();
    if (!token) {
      goSignIn();
      throw new ApiError(401, 'Sign in first');
    }
    headers.authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "Can't reach Secret Fredrick. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 401 && opts.auth !== false) {
    goSignIn();
    throw new ApiError(401, 'Sign in again');
  }
  if (!res.ok) throw new ApiError(res.status, String(data.error || `Request failed (${res.status})`), data);
  return data as T;
}

export const getChats = (gid: string) =>
  api<{ threads: ChatThreadSummary[] }>('GET', `/groups/${encodeURIComponent(gid)}/me/chats`);

export const getChatMessages = (gid: string, threadId: string) =>
  api<ChatThreadSummary & { messages: ChatMessage[] }>(
    'GET',
    `/groups/${encodeURIComponent(gid)}/me/chats/${encodeURIComponent(threadId)}/messages`,
  );

export const postChatMessage = (gid: string, threadId: string, body: string) =>
  api<{ message: ChatMessage }>(
    'POST',
    `/groups/${encodeURIComponent(gid)}/me/chats/${encodeURIComponent(threadId)}/messages`,
    { body },
  );

/* ---------- response shapes ---------- */
export interface GroupInfo {
  gid: string;
  name: string;
  budgetInr: number;
  exchangeDate: string;
  code: string;
  organizerName: string;
  expected: number;
  locked: boolean;
  drawn: boolean;
  receipt: string;
  cycleLengths: number[];
  memberCount: number;
}
export interface LobbyMember {
  sub: string;
  name: string;
  city: string;
  joinedAt: number;
  ready: boolean;
  slipStatus: 'sealed' | 'opened' | 'updated' | null;
  isOrganizer: boolean;
  inDraw: boolean;
}
export interface Lobby {
  group: GroupInfo;
  isOrganizer: boolean;
  me: { sub: string; name: string; city: string; wishlist: string[]; address: string; slipStatus: string | null; inDraw: boolean };
  members: LobbyMember[];
  feed: { sub: string; name: string; city: string; at: number }[];
  exclusions?: { a: string; b: string }[];
}
export interface CodePreview {
  gid: string;
  code: string;
  name: string;
  organizerName: string;
  size: number;
  /** target group size; older API versions don't send it */
  expected?: number | null;
  /** the host's city, preselected on the join form; older API versions don't send it */
  organizerCity?: string | null;
  budgetInr: number;
  exchangeDate: string;
  locked: boolean;
}
export type DrawResponse =
  | { ok: true; cycleLengths: number[]; receipt: string; slips: number }
  | {
      ok: false;
      stuck: {
        givers: { sub: string; name: string }[];
        recipients: { sub: string; name: string }[];
        suggestions: { a: string; b: string; aName: string; bName: string }[];
      };
    };
export interface MySlip {
  status: 'waiting' | 'ready' | 'organizer';
  updated?: boolean;
  receiver?: { sub: string; name: string; city: string; wishlist: string[]; address: string };
  budgetInr?: number;
  orderBy?: string;
  code?: string;
  giverSub?: string;
  salt?: string;
  hash?: string;
}
export interface Receipt {
  drawn: boolean;
  receipt: string;
  hashes: string[];
}

export const gidFromUrl = () => new URLSearchParams(location.search).get('gid') || '';

