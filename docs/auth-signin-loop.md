# Sign-in loop: root cause

Symptoms: (1) entering the email code on the CloudFront site lands back on /signin;
(2) locally, /signin shows the form although the person is signed in.
Fixed in `fdbfff4` ("Sign-in: never loop back to /signin; route by groups after the code").
Nothing here was reproduced live: that needs a real Cognito email code. Every cause below
comes from reading code and git history, so "confirmed" means "visible in the code", not "seen failing".

## Causes

| # | Cause | Status |
|---|-------|--------|
| a | `goSignIn()` built `?next=` from `location.pathname + location.search` with no guard. Called on /signin, it would produce `next=/signin`, and `location.href = next` would return to the form. `safeNext` never rejected `/signin`. | Missing guard: confirmed in the diff. Trigger: inferred (see below). |
| b | New accounts: `SignUp` returns a `Session`, but it was not passed to `ConfirmSignUp`. Cognito then returns no auto sign-in session, so `submitCode` fell through without tokens and the form asked for a second code. | Confirmed in the diff. That Cognito needs the session for auto sign-in is from the API docs, not observed. |
| c | Tokens lived in `sessionStorage`, which is per tab. A link opened in a new tab (the email, a shared invite) looked signed out and was sent to /signin. | Confirmed in the diff. |
| d | /signin had no "already signed in" check, so it showed the form to a signed-in person. | Confirmed in the old `signin.astro`. |

The top bar already hid its Sign in link on /signin, so the loop came from `goSignIn()` and
from the missing checks above, not from the top bar.

## What the fix changed

- `safeNext` rejects /signin and /signout. `signInUrl()` (route.ts) is the only builder of the sign-in URL.
- /signin redirects at once when a session exists (`goAfterSignIn`).
- `finishSignIn` refuses to navigate until the session is stored, then routes by group count.
- Session in `localStorage` under one key; old per-tab sessions migrate on first read.
- `ConfirmSignUp` gets SignUp's `Session`, so new accounts need one code.

## CloudFront versus local

Read from `infra/web.yaml` (not tested against the live distribution):

- CSP `connect-src` is `'self' ${ApiUrl} https://cognito-idp.<region>.amazonaws.com blob: data:`.
  Both the API and Cognito are allowed, so the browser does not block sign-in calls.
  A wrong `ApiUrl` parameter at deploy time would block API calls (e.g. the group count) but not Cognito.
- HTML is served with `Cache-Control: no-cache`, so an old /signin page should not be stale at the edge.
- Pages are static files. Redirects are client-side, so CloudFront never redirects /signin itself.
- Local dev can use `PUBLIC_LOCAL_AUTH` (a fake sign-in). (b) never runs there, so it could only
  show against real Cognito.

## Storage keys are origin-independent

The key is the constant `sf-session-v1` (`auth.ts`), with no hostname or client id in it.
Each origin still has its own `localStorage`: 127.0.0.1 and the CloudFront URL do not share a session.
That is expected. Signing in on one does not sign you in on the other.

## Inferred, not confirmed

- Who called `goSignIn()` on /signin. `requireAuth` runs only on protected pages, but `api.ts` (lines 23, 36)
  also calls it on a missing token or a 401. An API call made from /signin is the plausible trigger.
- That (b) is what a CloudFront user hit first. Existing accounts use EMAIL_OTP, which is unaffected by (b).
  They could only hit (a) or (c).
- That `next=/signin` came from a user path rather than a bookmark. The code allowed it either way.

## Guarded by tests (`web/test/signin.test.ts`)

`safeNext` (external URLs, `//`, `/\`, `javascript:`, encoded `%2F%2F`), `signInUrl`,
`memberRedirect`, `finishSignIn` (session stored first), SignUp session passed to ConfirmSignUp,
per-tab to `localStorage` migration.
