// Where people go after signing in. Pure functions (no DOM), so they're unit-tested in web/test.

/** Pages that must never be a post-sign-in destination: going "back" to them is the sign-in loop. */
const AUTH_PAGES = /^\/(signin|signout)(\/|\?|#|$)/;

/** A same-origin path from ?next=, or null. Rejects other origins (//x, /\x, http:), and the sign-in page itself. */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  if ([...raw].some((c) => c.charCodeAt(0) < 32) || AUTH_PAGES.test(raw)) return null; // no control characters
  return raw;
}

/** `next` wins; otherwise 0 groups → onboarding, 1+ → My groups. */
export function destinationAfterSignIn(next: string | null | undefined, groupCount: number): string {
  return safeNext(next) ?? (groupCount > 0 ? '/groups' : '/create');
}

export interface FinishDeps {
  next: string | null;
  /** true once the tokens are saved; navigation waits for this */
  hasSession: () => boolean;
  countGroups: () => Promise<number>;
  go: (path: string) => void;
}

/** Called right after the code is verified: checks the session is stored, then routes by state. */
export async function finishSignIn({ next, hasSession, countGroups, go }: FinishDeps): Promise<string> {
  if (!hasSession()) throw new Error("Signed in, but this browser didn't keep the session. Allow site storage and try again.");
  // A given `next` doesn't need the group count; a failed count lands on /groups, which explains itself.
  const n = safeNext(next) ? 1 : await countGroups().catch(() => 1);
  const dest = destinationAfterSignIn(next, n);
  go(dest);
  return dest;
}

/** The sign-in URL for a protected page: carries the page as ?next= when it is a safe same-origin path. */
export function signInUrl(path: string): string {
  const next = safeNext(path);
  return '/signin' + (next ? '?next=' + encodeURIComponent(next) : '');
}

/** /join for someone already in the group (member or host): its overview, else null (show the invite). */
export function memberRedirect(myGroups: { gid: string }[], gid: string): string | null {
  return myGroups.some((x) => x.gid === gid) ? '/g/home?gid=' + encodeURIComponent(gid) : null;
}
