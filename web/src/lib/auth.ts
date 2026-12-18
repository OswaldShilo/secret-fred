// Session handling. Tokens live in sessionStorage (cleared when the tab closes).
const KEY = 'sf-session-v1';

export interface Session {
  idToken: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  email: string;
  sub: string;
}

export function loadSession(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null') as Session | null;
    return s && s.idToken ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session | null) {
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* private mode: stays signed in for this page only */
  }
}

export async function getIdToken(): Promise<string | null> {
  const s = loadSession();
  if (!s) return null;
  if (Date.now() < s.expiresAt - 60_000) return s.idToken;
  return null;
}

export const currentUser = () => {
  const s = loadSession();
  return s ? { email: s.email, sub: s.sub } : null;
};

export function goSignIn() {
  const next = location.pathname + location.search;
  location.href = '/signin?next=' + encodeURIComponent(next);
}

/** Call at the top of pages that need an account. Returns false (and redirects) when signed out. */
export async function requireAuth(): Promise<boolean> {
  if (await getIdToken()) return true;
  goSignIn();
  return false;
}

export function signOut() {
  saveSession(null);
  location.href = '/';
}
