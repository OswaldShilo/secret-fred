// Amazon Cognito sign-in: choice-based USER_AUTH with EMAIL_OTP (one-time code by email, sent via SES),
// plus USER_PASSWORD_AUTH as a demo fallback. Tokens live in localStorage under one fixed key, so every tab
// and every origin (127.0.0.1, the CloudFront URL) behaves the same; Sign out clears them.
// The AWS SDK is imported lazily, so pages that only need a token never download it.
import type {
  AuthenticationResultType,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';
import { safeNext as safeNextPath } from './route';

const KEY = 'sf-session-v1';
const FLOW = 'sf-signin-flow';
const env = import.meta.env;

export interface Session {
  idToken: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  email: string;
  sub: string;
}

/* ---------- session storage ---------- */

function store(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
let memory: Session | null = null; // storage blocked: signed in for this page only

export function loadSession(): Session | null {
  try {
    const st = store();
    let raw = st?.getItem(KEY) ?? null;
    if (!raw) {
      // Sessions from before the move to localStorage lived in this tab's sessionStorage.
      raw = sessionStorage.getItem(KEY);
      if (raw) {
        st?.setItem(KEY, raw);
        sessionStorage.removeItem(KEY);
      }
    }
    const s = raw ? (JSON.parse(raw) as Session | null) : memory;
    return s && s.idToken ? s : null;
  } catch {
    return memory;
  }
}

export function saveSession(s: Session | null) {
  memory = s;
  try {
    const st = store();
    if (s) st?.setItem(KEY, JSON.stringify(s));
    else {
      st?.removeItem(KEY);
      sessionStorage.removeItem(KEY);
    }
  } catch {
    /* storage blocked: `memory` keeps this page signed in */
  }
}

function claims(jwt: string): Record<string, unknown> {
  const part = jwt.split('.')[1] ?? '';
  const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
}

function sessionFrom(r: AuthenticationResultType, refreshToken?: string): Session {
  const idToken = r.IdToken!;
  const c = claims(idToken);
  return {
    idToken,
    accessToken: r.AccessToken!,
    refreshToken: r.RefreshToken ?? refreshToken,
    expiresAt: Number(c.exp) * 1000,
    email: String(c.email ?? ''),
    sub: String(c.sub ?? ''),
  };
}

/* ---------- tokens for the API ---------- */

let refreshing: Promise<string | null> | null = null;

export async function getIdToken(): Promise<string | null> {
  const s = loadSession();
  if (!s) return null;
  if (Date.now() < s.expiresAt - 60_000) return s.idToken;
  if (!s.refreshToken) return null;
  refreshing ??= (async () => {
    try {
      const { client, InitiateAuthCommand } = await sdk();
      const r = await client.send(
        new InitiateAuthCommand({
          AuthFlow: 'REFRESH_TOKEN_AUTH',
          ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
          AuthParameters: { REFRESH_TOKEN: s.refreshToken! },
        }),
      );
      if (!r.AuthenticationResult?.IdToken) return null;
      const next = sessionFrom(r.AuthenticationResult, s.refreshToken);
      saveSession(next);
      return next.idToken;
    } catch {
      saveSession(null);
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export const currentUser = () => {
  const s = loadSession();
  return s ? { email: s.email, sub: s.sub } : null;
};

export function goSignIn() {
  if (location.pathname.startsWith('/signin')) return; // already there: no ?next=/signin loop
  const next = safeNextPath(location.pathname + location.search + location.hash);
  location.href = '/signin' + (next ? '?next=' + encodeURIComponent(next) : '');
}

/** Call at the top of pages that need an account. Returns false (and redirects) when signed out. */
export async function requireAuth(): Promise<boolean> {
  if (await getIdToken()) return true;
  goSignIn();
  return false;
}

export async function signOut() {
  const s = loadSession();
  saveSession(null);
  if (s?.refreshToken) {
    try {
      const { client, RevokeTokenCommand } = await sdk();
      await client.send(new RevokeTokenCommand({ ClientId: env.PUBLIC_USER_POOL_CLIENT_ID, Token: s.refreshToken }));
    } catch {
      /* signed out locally anyway */
    }
  }
  location.href = '/';
}

/* ---------- the sign-in flow ---------- */

let cached: Awaited<ReturnType<typeof loadSdk>> | null = null;
async function loadSdk() {
  const m = await import('@aws-sdk/client-cognito-identity-provider');
  const client: CognitoIdentityProviderClient = new m.CognitoIdentityProviderClient({ region: env.PUBLIC_REGION });
  return { client, ...m };
}
async function sdk() {
  if (!env.PUBLIC_USER_POOL_CLIENT_ID || !env.PUBLIC_REGION)
    throw new Error('Sign-in is not configured. Set PUBLIC_USER_POOL_CLIENT_ID and PUBLIC_REGION in web/.env.');
  cached ??= await loadSdk();
  return cached;
}

/** What the code step needs to remember between the two screens (survives a reload in this tab). */
interface Flow {
  email: string;
  mode: 'signup' | 'otp';
  /** EMAIL_OTP: the challenge session. signup: SignUp's session, which ConfirmSignUp turns into a sign-in. */
  session?: string;
}
const saveFlow = (f: Flow | null) => (f ? sessionStorage.setItem(FLOW, JSON.stringify(f)) : sessionStorage.removeItem(FLOW));
export const pendingFlow = (): Flow | null => {
  try {
    return JSON.parse(sessionStorage.getItem(FLOW) || 'null');
  } catch {
    return null;
  }
};

const errName = (e: unknown) => (e as { name?: string })?.name ?? '';

/** A readable message for the common Cognito errors. */
export function authMessage(e: unknown): string {
  switch (errName(e)) {
    case 'CodeMismatchException':
      return "That code doesn't match. Check the email and try again.";
    case 'ExpiredCodeException':
      return 'That code has expired. Send a new one.';
    case 'NotAuthorizedException':
      return (e as Error).message?.includes('session')
        ? 'That sign-in took too long. Send a new code.'
        : 'Wrong email or password.';
    case 'LimitExceededException':
    case 'TooManyRequestsException':
      return 'Too many tries. Wait a minute and try again.';
    case 'InvalidParameterException':
      return 'Check the email address.';
    case 'UserNotFoundException':
      return 'No account with that email yet.';
    default:
      return (e as Error)?.message || 'Sign-in failed. Please try again.';
  }
}

/** Ask Cognito for an EMAIL_OTP challenge for an existing user. */
async function startOtp(email: string): Promise<Flow> {
  const { client, InitiateAuthCommand, RespondToAuthChallengeCommand } = await sdk();
  let r = await client.send(
    new InitiateAuthCommand({
      AuthFlow: 'USER_AUTH',
      ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
      AuthParameters: { USERNAME: email, PREFERRED_CHALLENGE: 'EMAIL_OTP' },
    }),
  );
  if (r.ChallengeName === 'SELECT_CHALLENGE') {
    r = await client.send(
      new RespondToAuthChallengeCommand({
        ChallengeName: 'SELECT_CHALLENGE',
        ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
        Session: r.Session,
        ChallengeResponses: { USERNAME: email, ANSWER: 'EMAIL_OTP' },
      }),
    );
  }
  if (r.ChallengeName !== 'EMAIL_OTP') throw new Error('Email codes are not enabled for this account.');
  return { email, mode: 'otp', session: r.Session };
}

/**
 * Step 1: email in, code out. New people are signed up without a password (passwordless, Essentials plan)
 * and get a confirmation code; returning people get an EMAIL_OTP sign-in code. Either way: one code.
 */
export async function startEmailSignIn(rawEmail: string): Promise<Flow> {
  const email = rawEmail.trim().toLowerCase();
  const { client, SignUpCommand, ResendConfirmationCodeCommand } = await sdk();
  let flow: Flow;
  try {
    const up = await client.send(
      new SignUpCommand({
        ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
        Username: email,
        UserAttributes: [{ Name: 'email', Value: email }],
      }),
    );
    flow = { email, mode: 'signup', session: up.Session };
  } catch (e) {
    if (errName(e) !== 'UsernameExistsException') throw e;
    try {
      flow = await startOtp(email);
    } catch (e2) {
      if (errName(e2) !== 'UserNotConfirmedException') throw e2;
      await client.send(new ResendConfirmationCodeCommand({ ClientId: env.PUBLIC_USER_POOL_CLIENT_ID, Username: email }));
      flow = { email, mode: 'signup' };
    }
  }
  saveFlow(flow);
  return flow;
}

/** Step 2: the code from the email. Signs in and stores the tokens. */
export async function submitCode(code: string): Promise<Session> {
  const flow = pendingFlow();
  if (!flow) throw new Error('Start again with your email.');
  const { client, ConfirmSignUpCommand, InitiateAuthCommand, RespondToAuthChallengeCommand } = await sdk();
  let result: AuthenticationResultType | undefined;
  if (flow.mode === 'signup') {
    const c = await client.send(
      new ConfirmSignUpCommand({
        ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
        Username: flow.email,
        ConfirmationCode: code.trim(),
        // Without SignUp's session Cognito returns no auto-sign-in session, and the person would need a
        // second code (it looked like being sent back to the sign-in form).
        ...(flow.session ? { Session: flow.session } : {}),
      }),
    );
    if (c.Session) {
      // Sign in straight after confirming, with no second code.
      const r = await client.send(
        new InitiateAuthCommand({
          AuthFlow: 'USER_AUTH',
          ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
          Session: c.Session,
          AuthParameters: { USERNAME: flow.email },
        }),
      );
      result = r.AuthenticationResult;
    }
    if (!result) {
      // Older pools without auto sign-in: fall back to a sign-in code.
      saveFlow(await startOtp(flow.email));
      throw Object.assign(new Error("You're confirmed. We've emailed a sign-in code; enter it to finish."), {
        name: 'NeedsOtp',
      });
    }
  } else {
    const r = await client.send(
      new RespondToAuthChallengeCommand({
        ChallengeName: 'EMAIL_OTP',
        ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
        Session: flow.session,
        ChallengeResponses: { USERNAME: flow.email, EMAIL_OTP_CODE: code.trim() },
      }),
    );
    if (r.Session && !r.AuthenticationResult) saveFlow({ ...flow, session: r.Session });
    result = r.AuthenticationResult;
  }
  if (!result?.IdToken) throw new Error("That code didn't work. Try again.");
  const s = sessionFrom(result);
  saveSession(s);
  saveFlow(null);
  return s;
}

/** Send a fresh code for the pending flow. */
export async function resendCode(): Promise<Flow> {
  const flow = pendingFlow();
  if (!flow) throw new Error('Start again with your email.');
  if (flow.mode === 'signup') {
    const { client, ResendConfirmationCodeCommand } = await sdk();
    await client.send(new ResendConfirmationCodeCommand({ ClientId: env.PUBLIC_USER_POOL_CLIENT_ID, Username: flow.email }));
    return flow;
  }
  const next = await startOtp(flow.email);
  saveFlow(next);
  return next;
}

/** Demo fallback (ALLOW_USER_PASSWORD_AUTH): for accounts made with admin-create-user + a permanent password. */
export async function passwordSignIn(rawEmail: string, password: string): Promise<Session> {
  const { client, InitiateAuthCommand } = await sdk();
  const r = await client.send(
    new InitiateAuthCommand({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: env.PUBLIC_USER_POOL_CLIENT_ID,
      AuthParameters: { USERNAME: rawEmail.trim().toLowerCase(), PASSWORD: password },
    }),
  );
  if (!r.AuthenticationResult?.IdToken)
    throw new Error(
      r.ChallengeName === 'NEW_PASSWORD_REQUIRED'
        ? 'This demo account needs a permanent password (see README: admin-set-user-password --permanent).'
        : 'Sign-in needs another step that this demo login does not support.',
    );
  const s = sessionFrom(r.AuthenticationResult);
  saveSession(s);
  return s;
}

/**
 * LOCAL DEVELOPMENT ONLY (PUBLIC_LOCAL_AUTH=true, used with `npm run mock:api`): an unsigned token that
 * only the mock API accepts. API Gateway's JWT authorizer rejects it, so it can't work against AWS.
 */
export const localAuthEnabled = () => String(env.PUBLIC_LOCAL_AUTH || '') === 'true';
export function localDevSignIn(rawEmail: string): Session {
  const email = rawEmail.trim().toLowerCase();
  const sub = 'local-' + email.replace(/[^a-z0-9]/g, '-');
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 3600;
  const token = `${b64({ alg: 'none' })}.${b64({ sub, email, exp })}.local`;
  const s: Session = { idToken: token, accessToken: token, expiresAt: exp * 1000, email, sub };
  saveSession(s);
  return s;
}

export const hasSession = () => !!loadSession();
