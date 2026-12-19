import { beforeEach, describe, expect, it, vi } from 'vitest';
import { destinationAfterSignIn, finishSignIn, safeNext } from '../src/lib/route';

/* ---------- browser storage + a fake Cognito ---------- */
class MemStorage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, String(v));
  removeItem = (k: string) => void this.m.delete(k);
  clear = () => this.m.clear();
}
const g = globalThis as unknown as { localStorage: MemStorage; sessionStorage: MemStorage };
g.localStorage = new MemStorage();
g.sessionStorage = new MemStorage();

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = `${b64({ alg: 'none' })}.${b64({ sub: 'sub-1', email: 'oswald@thinkroot.in', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const calls: { cmd: string; input: Record<string, unknown> }[] = [];

vi.mock('@aws-sdk/client-cognito-identity-provider', () => {
  const cmd = (name: string) =>
    class {
      static cmdName = name;
      constructor(public input: Record<string, unknown>) {}
    };
  const tokens = { AuthenticationResult: { IdToken: idToken, AccessToken: 'a', RefreshToken: 'r' } };
  class CognitoIdentityProviderClient {
    async send(c: { input: Record<string, unknown>; constructor: { cmdName: string } }) {
      const name = c.constructor.cmdName;
      calls.push({ cmd: name, input: c.input });
      if (name === 'SignUp') return { Session: 'signup-session' };
      if (name === 'ConfirmSignUp') return c.input.Session ? { Session: 'auto-signin' } : {};
      if (name === 'InitiateAuth' && c.input.Session === 'auto-signin') return tokens;
      if (name === 'InitiateAuth') return { ChallengeName: 'EMAIL_OTP', Session: 'otp-session' };
      if (name === 'RespondToAuthChallenge') return tokens;
      throw new Error('unexpected ' + name);
    }
  }
  return {
    CognitoIdentityProviderClient,
    SignUpCommand: cmd('SignUp'),
    ConfirmSignUpCommand: cmd('ConfirmSignUp'),
    InitiateAuthCommand: cmd('InitiateAuth'),
    RespondToAuthChallengeCommand: cmd('RespondToAuthChallenge'),
    ResendConfirmationCodeCommand: cmd('ResendConfirmationCode'),
    RevokeTokenCommand: cmd('RevokeToken'),
  };
});

beforeEach(() => {
  g.localStorage.clear();
  g.sessionStorage.clear();
  calls.length = 0;
  vi.stubEnv('PUBLIC_USER_POOL_CLIENT_ID', 'client-1');
  vi.stubEnv('PUBLIC_REGION', 'ap-south-1');
});

describe('safeNext', () => {
  it('keeps same-origin paths', () => {
    expect(safeNext('/g/home?gid=abc')).toBe('/g/home?gid=abc');
    expect(safeNext('/join/T725KP')).toBe('/join/T725KP');
  });
  it('rejects other origins, junk and the sign-in page itself', () => {
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/signin', '/signin?next=%2F', '/signin/', '/a\nb'])
      expect(safeNext(bad)).toBeNull();
  });
});

describe('routing after sign-in', () => {
  it('0 groups → /create, 1+ → /groups, a safe next wins', () => {
    expect(destinationAfterSignIn(null, 0)).toBe('/create');
    expect(destinationAfterSignIn(null, 1)).toBe('/groups');
    expect(destinationAfterSignIn(null, 3)).toBe('/groups');
    expect(destinationAfterSignIn('/g/santa?gid=x', 0)).toBe('/g/santa?gid=x');
    expect(destinationAfterSignIn('/signin', 2)).toBe('/groups');
    expect(destinationAfterSignIn('//evil.example', 0)).toBe('/create');
  });

  it('refuses to navigate when the session was not stored', async () => {
    const go = vi.fn();
    await expect(finishSignIn({ next: null, hasSession: () => false, countGroups: async () => 1, go })).rejects.toThrow();
    expect(go).not.toHaveBeenCalled();
  });

  it('a failed group count still leaves the sign-in page (→ /groups)', async () => {
    const go = vi.fn();
    await finishSignIn({ next: null, hasSession: () => true, countGroups: async () => Promise.reject(new Error('offline')), go });
    expect(go).toHaveBeenCalledWith('/groups');
  });

  for (const [label, start] of [
    ['returning user (EMAIL_OTP)', 'otp'],
    ['new user (sign-up code, auto sign-in)', 'signup'],
  ] as const)
    it(`verify → tokens saved → /groups or /create, never /signin: ${label}`, async () => {
      const auth = await import('../src/lib/auth');
      if (start === 'otp') {
        // the state startEmailSignIn() leaves for an existing account
        g.sessionStorage.setItem('sf-signin-flow', JSON.stringify({ email: 'oswald@thinkroot.in', mode: 'otp', session: 'otp-session' }));
      } else {
        await auth.startEmailSignIn('Oswald@ThinkRoot.in');
        expect(JSON.parse(g.sessionStorage.getItem('sf-signin-flow')!)).toMatchObject({ mode: 'signup', session: 'signup-session' });
      }
      await auth.submitCode('123456');
      if (start === 'signup') expect(calls.find((c) => c.cmd === 'ConfirmSignUp')?.input.Session).toBe('signup-session');
      // stored in localStorage (shared by every tab, same key on every origin), not just this tab
      expect(g.localStorage.getItem('sf-session-v1')).toContain(idToken);
      expect(auth.hasSession()).toBe(true);

      for (const [groups, want] of [
        [0, '/create'],
        [2, '/groups'],
      ] as const) {
        const go = vi.fn();
        const dest = await finishSignIn({ next: '/signin', hasSession: auth.hasSession, countGroups: async () => groups, go });
        expect(dest).toBe(want);
        expect(go).toHaveBeenCalledWith(want);
        expect(go.mock.calls.flat()).not.toContain('/signin');
      }
    });

  it('moves a session from the old per-tab storage into localStorage', async () => {
    const auth = await import('../src/lib/auth');
    const old = { idToken, accessToken: 'a', expiresAt: Date.now() + 3600e3, email: 'a@b.in', sub: 's' };
    g.sessionStorage.setItem('sf-session-v1', JSON.stringify(old));
    expect(auth.loadSession()?.email).toBe('a@b.in');
    expect(g.localStorage.getItem('sf-session-v1')).toBeTruthy();
    expect(g.sessionStorage.getItem('sf-session-v1')).toBeNull();
  });
});
