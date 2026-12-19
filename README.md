# Secret Fredrick

**Secret Santa, sorted. Even from the organizer.**
A gift exchange for friends in different Indian cities: a ₹ budget, private wishlists, smart exclusions, a QR code to join, a dropout that changes only one slip, and a receipt that proves the draw was fair. Hosted by **Fredrick**, our plush 3D Santa.

Built for WeMakeDevs **Winter Hacks** × AWS Builder Center by team **12'oCaffeine**. The single-file prototype this was ported from, and the design docs, are in [`reference/`](reference/).

```
Browser ── Astro static site on EC2 + Nginx (3D Fredrick lazy-loaded)
   │
   ├── Amazon Cognito (Essentials): email one-time code via Amazon SES ──> JWT
   └── API Gateway HTTP API (Cognito JWT authorizer)
          ├── Lambda groups  create, code preview, join (+ late-join splice), lobby, lock, wishlist, exclusions
          ├── Lambda draw    draw, Hall's-theorem explainer, dropout repair
          └── Lambda slips   my slip (the only route that returns a pair), receipt
                 └── DynamoDB single table "SecretFredrick" (on-demand)
```

## The rules the code enforces

1. **No endpoint returns a giver → receiver pair except `GET /groups/{gid}/me/slip`**, which is keyed by the caller's JWT `sub` and never by a parameter. `POST /draw` returns `{ok, cycleLengths, receipt}` or `{stuck:{givers, recipients, suggestions}}`. Tested in `api/test/api.test.ts` (and checked to fail when a pair leaks).
2. A member's wishlist and address go only to that member and to their own Santa (inside `/me/slip`).
3. A dropout or late join is **one `TransactWriteItems`** conditional on `META.drawVersion`, which it then bumps. Only the changed slips are re-salted, and only those members are marked `updated`.
4. Receipt: `hash = sha256(code|giver|receiver|salt)` with a 64-bit salt from `node:crypto`; root = first 10 hex of `sha256(sorted hashes joined)`. `HASH#` items carry no giver.
5. Join codes: 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, unique through a conditional put on `CODE#`. A locked group rejects joins (409).
6. Each Lambda gets only the DynamoDB actions it uses, on this table only.
7. `prefers-reduced-motion` stops CSS and SMIL animation and freezes 3D Fredrick. Touch targets are at least 44 px.

## Repo layout

| Path | What |
|---|---|
| `shared/` | Pure TypeScript used by both the API and the web app: `draw.ts` (`oneLoop`, `matchOrExplain`, `cyclesOf`, `runDraw`), `repair.ts` (`removeFromDraw`, `spliceLateJoiner`), `receipt.ts`, `types.ts`. |
| `api/` | The three Lambda handlers (`groups.ts`, `draw.ts`, `slips.ts`) and `lib/` (`db.ts` key builders and DynamoDB helpers, `chain.ts` slip writes, `auth.ts`, `http.ts`). |
| `infra/template.yaml` | SAM: user pool + client, HTTP API + JWT authorizer, 3 functions (esbuild), the table. |
| `web/` | Astro (static) + vanilla TypeScript islands. `public/fredrick/Fredrick-v2.glb` (the other model files are in `reference/fredrick-assets/`), `public/vendor/` (three.js r160, GLTFLoader, qrcode.js). |
| `deploy/` | `nginx.conf` and `deploy-ec2.sh`. |

## Setup

Needs Node 22+, the AWS CLI, and the [SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).

```bash
npm install
npm test               # shared (500 random draws, repairs, receipt) + api (handlers on an in-memory DynamoDB)
npm run build          # web/dist
```

### 1. Verify an email in SES (ap-south-1)

Cognito sends the one-time codes through SES, so you need a verified sender:

```bash
aws sesv2 create-email-identity --email-identity you@example.com --region ap-south-1
# click the link AWS emails you, then note the ARN:
#   arn:aws:ses:ap-south-1:<account-id>:identity/you@example.com
```

**SES sandbox:** a new account can only send to **verified** addresses. For the demo, verify every teammate's and demo friend's email the same way, or request production access in the SES console. SMS codes to Indian numbers need DLT registration, so they're out of scope for the hackathon.

### 2. Deploy the API

```bash
npm run deploy:api:first   # sam build + sam deploy --guided (first time)
# Parameters:
#   SesIdentityArn = arn:aws:ses:ap-south-1:<account-id>:identity/you@example.com
#   SesFromEmail   = you@example.com
#   AllowedOrigin  = https://your.domain   (or * while testing)
#   DemoTools      = true for the demo video, false otherwise
npm run deploy:api         # later deploys
```

`sam build` runs in source (`infra/samconfig.toml`). `CodeUri` is `api/src`, which has no `package.json`, so SAM only runs esbuild and never prunes the npm workspace.

### 3. Fill in `.env` from the stack outputs

```bash
aws cloudformation describe-stacks --stack-name secret-fredrick --region ap-south-1 \
  --query "Stacks[0].Outputs[].[OutputKey,OutputValue]" --output table
cp .env.example .env
```

| Output | `.env` key |
|---|---|
| `ApiUrl` | `PUBLIC_API_URL` |
| `UserPoolId` | `PUBLIC_USER_POOL_ID` |
| `UserPoolClientId` | `PUBLIC_USER_POOL_CLIENT_ID` |
| `Region` | `PUBLIC_REGION` (`ap-south-1`) |

Set `PUBLIC_DEMO_TOOLS=true` to show the demo-only buttons. They also need `DemoTools=true` on the stack.

```bash
npm run dev     # http://localhost:4321  (the camera and clipboard work on localhost)
```

### 4. Demo accounts with a password (fallback)

If email codes aren't flowing yet (for example while still in the SES sandbox), make accounts with a password and use **"Demo account? Use a password instead"** on the sign-in page:

```bash
POOL=<UserPoolId>
aws cognito-idp admin-create-user --user-pool-id $POOL --username meera@example.com \
  --user-attributes Name=email,Value=meera@example.com Name=email_verified,Value=true \
  --message-action SUPPRESS --region ap-south-1
aws cognito-idp admin-set-user-password --user-pool-id $POOL --username meera@example.com \
  --password 'Fredrick2026' --permanent --region ap-south-1
```

### 5. Host the site on EC2

Launch an Amazon Linux 2023 `t4g.micro` (or `t3.micro`) with ports 22, 80 and 443 open, then:

```bash
EC2_HOST=<public-dns> SSH_KEY=~/.ssh/key.pem npm run deploy:web -- --setup   # first time: installs Nginx + config
EC2_HOST=<public-dns> SSH_KEY=~/.ssh/key.pem npm run deploy:web              # every later deploy
```

`deploy/nginx.conf` sets the `.glb` MIME type (`model/gltf-binary`, so gzip shrinks the model from about 2.4 MB to about 1 MB), long caching on `/_astro`, `/vendor` and the model, and a `try_files` fallback that serves every `/join/<CODE>` from one static shell.

**HTTPS is required for the real demo.** The camera (Scan QR) and the clipboard (Copy link) only work on HTTPS (or localhost). Either point a domain at the instance and run `sudo dnf install -y certbot python3-certbot-nginx && sudo certbot --nginx -d your.domain`, or put **CloudFront** in front of the instance (HTTPS by default, and it caches the model at the edge). Then redeploy the API with `AllowedOrigin=https://your.domain`.

## The 3-minute demo script

(From `reference/idea.md`. Use two browsers or two phones, signed in as two people.)

1. **0:00–0:20 Hook.** "Eight friends, five cities, one Secret Santa. And the organizer wants to play too."
2. **0:20–0:50 Create and QR.** Sign in, press **Start a group**, create "Friends of 2026" and land on **Share & Lobby**. Scan the QR with a phone: join with name and city, then the email code. The avatar pops into the ring around Fredrick within 3 seconds. With demo tools on, press **Demo: simulate a friend scanning** to fill the group. Show **Lock group**.
3. **0:50–1:20 Exclusions.** Open **Continue to dashboard**, keep a couple apart, press **Try an impossible setup**, then **Run the draw**: "Meera and Dev can only give to Kabir. That's 2 people for 1 possible recipient." Tap **Allow Meera ↔ …** to fix it.
4. **1:20–1:50 Draw.** **Run the draw**: Fredrick shakes the bowl, the ornament ring closes, the badge says **Valid** and the receipt hash appears. The organizer's screen has no way to see a pair.
5. **1:50–2:15 Reveal.** On the phone, open **My Santa**, tap the wax seal: confetti, Fredrick dances, then **Verify my slip** finds its hash on the published receipt.
6. **2:15–2:40 Dropout.** Back on the dashboard, remove a member with the bin icon: "Chain retied: 1 slip updated, 0 secrets exposed." Only one row shows **Updated**.
7. **2:40–3:00 AWS.** The architecture: EC2 + Nginx, API Gateway, Lambda, Cognito + SES, DynamoDB.

## Scripts

| Command | What |
|---|---|
| `npm run dev` | Astro dev server (reads `.env` from the repo root) |
| `npm test` | Vitest: `shared` and `api` |
| `npm run build` | `web/dist` |
| `npm run typecheck` / `npm run lint` | `tsc` + `astro check` / ESLint |
| `npm run mock:api` | Local mock API on `:8787`: the real Lambda handlers on the in-memory DynamoDB. **It trusts JWTs without verifying them, so it's for local UI work only.** Run `npm run dev` with `PUBLIC_API_URL=http://127.0.0.1:8787` and put a fake session in `sessionStorage['sf-session-v1']`. |
| `npm run deploy:api` | `sam build && sam deploy` (`deploy:api:first` uses `--guided`) |
| `npm run deploy:web` | `deploy/deploy-ec2.sh` |

## What's simplified or stubbed

- **Demo members can't sign in.** "Simulate a friend scanning" (only with `DemoTools=true`) adds sample people with fake ids so a one-person demo has a full group. They get real slips, but only real accounts can open one.
- **There is no "viewing as" switcher.** The prototype simulated other people's phones; here each person is a real Cognito account. For the reveal, use a second browser or phone.
- **Sign-in is by email, not phone.** SMS to India needs DLT registration. The join button reads "Join with email code" instead of the mockup's "Join with phone number".
- **The organizer can't add someone by name.** Each member needs their own account, so the dashboard's "Add someone" copies the invite link instead. Late joiners who use it are spliced in (1 slip changes).
- **Full draws aren't one transaction.** A big group needs more than 100 writes, so the draw takes a conditional `drawVersion` lock first, writes slips in batches, then publishes the receipt. Dropout and late join are single transactions, as specified.
- **No KMS.** `receiverSub` is stored in plaintext, protected by DynamoDB encryption at rest and IAM. KMS with `{gid, giverSub}` context is the noted next step.
- **Late-join fallback.** When no splice exists, the late join falls back to a perfect matching if one loop fails; the prototype stopped at the loop attempt. In practice a splice always exists, because exclusions are locked after the draw.
- **"My groups"** (`GET /me/groups`) was added so people can find their group again after closing the tab. It isn't in the original API list.
- **Not tested against live AWS in this repo.** Unit and handler tests use an in-memory DynamoDB. `sam validate --lint` and `sam build` pass, and the built bundle loads and routes. The UI was driven in headless Chrome against `npm run mock:api` (create → lobby → impossible setup → draw → dropout → reveal → verify) with no page errors. **The real Cognito sign-in and the Nginx config have never been run**; do that first after deploying.
