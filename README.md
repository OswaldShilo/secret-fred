<p align="center"><img src="web/public/brand/fredrick-face.png" width="140" alt="Fredrick, the Secret Fredrick Santa"></p>
<h1 align="center">Secret Fredrick</h1>
<p align="center"><b>Secret Santa, sorted. Even from the host.</b></p>
<p align="center">
  <a href="https://d1ac0c5tbxnpt.cloudfront.net"><b>▶ Live app: d1ac0c5tbxnpt.cloudfront.net</b></a><br><br>
  <a href="https://github.com/OswaldShilo/secret-fred/actions/workflows/deploy.yml"><img src="https://github.com/OswaldShilo/secret-fred/actions/workflows/deploy.yml/badge.svg" alt="deploy"></a>
  <a href="https://github.com/OswaldShilo/secret-fred/actions/workflows/ci.yml"><img src="https://github.com/OswaldShilo/secret-fred/actions/workflows/ci.yml/badge.svg" alt="ci"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1F4D3A" alt="MIT license"></a>
</p>

Secret Santa for friends spread across Indian cities. Everyone joins with a QR code or a 6-letter code, keeps a
private wishlist and address, and the host picks names in one tap. **Nobody, not even the host, can see who got
whom**, and everyone can check afterwards that the draw wasn't tampered with. Hosted by Fredrick, our 3D Santa.

Built for **WeMakeDevs Winter Hacks × AWS** on Amazon CloudFront, EC2, API Gateway, Lambda, DynamoDB, Cognito,
KMS, SES and SSM.

🎬 **Demo video:** _coming soon_ (link to be added)

| Landing | My groups |
|---|---|
| ![Landing page with 3D Fredrick](docs/screens/landing.jpg) | ![My groups: every group with its status](docs/screens/groups.jpg) |
| **Manage group (host)** | **My Santa match (revealed)** |
| ![Host view: members, don't-pair rules, pick names](docs/screens/manage.jpg) | ![You're buying a gift for Meera](docs/screens/santa-revealed.jpg) |

## How it works

| In plain words | Under the hood |
|---|---|
| **One chain through everyone.** Fredrick tries to match the whole group as one loop: A buys for B, B for C, … back to A. Nobody gets themselves, and couples or flatmates you mark "don't pair" never get each other. | A randomised depth-first search for a **Hamiltonian cycle** on the "allowed" graph (fewest options first, 200k-step budget). If no single loop exists, it falls back to a **perfect matching**, which gives a few smaller loops. `shared/src/draw.ts` |
| **When it's impossible, Fredrick says why.** "Meera and Dev can only buy for Kabir: that's 2 people for 1 possible person", plus which rule to relax. | When no matching exists, **Hall's theorem** guarantees a set *S* of givers whose possible receivers *N(S)* is smaller than *S*. We find that witness and show it by name, with the don't-pair rules involved as suggestions. |
| **Someone drops out? Only one match changes.** Everyone else keeps their sealed match. | Dropout repair: the giver G of the leaver D now buys for D's receiver R if G→R is allowed (1 slip). Otherwise swap with another pair X→Y (2 slips), and only redraw if neither works. A late joiner J is spliced in as X→J→Y (1 slip). `shared/src/repair.ts` |
| **Proof it's fair.** Everyone can check their match is on a published list, so nobody could have swapped it later. | Each match is sealed as `SHA-256(code‖giver‖receiver‖salt)` with a 64-bit secret salt only the giver ever sees. The sorted list of hashes plus a short root (`SHA-256` of the joined list) is the public receipt; "Check my match" recomputes your hash in the browser. `shared/src/receipt.ts` |
| **Changes can't collide.** Two hosts clicking at once can't corrupt a draw. | Every dropout, late join or draw is one DynamoDB `TransactWriteItems`, conditional on the group's `drawVersion`, which it then bumps. |

## Privacy model

- **The host can't see the pairs.** No API route returns a giver → receiver pair except
  `GET /groups/{gid}/me/slip`, and that route is keyed by the caller's signed-in identity (the Cognito JWT `sub`),
  never by a parameter. The draw endpoint returns only the loop's shape and the receipt. Handler tests assert
  this, and fail if a pair ever leaks.
- **Wishlists and addresses** go to their owner and to that person's Santa only.
- **Sign-in is passwordless:** a one-time code by email. Tokens stay in the browser. The email address is never
  shown to other members.

## Architecture

```mermaid
flowchart LR
  U["Browser"] -- "HTTPS" --> CF["Amazon CloudFront<br/>HSTS · CSP · caching"]
  CF -- "HTTP, origin-facing<br/>prefix list only" --> EC2["EC2 t4g.micro<br/>Nginx · static Astro site"]
  U -- "JWT" --> APIGW["API Gateway<br/>HTTP API + Cognito authorizer"]
  APIGW --> L1["Lambda groups"]
  APIGW --> L2["Lambda draw"]
  APIGW --> L3["Lambda slips"]
  L1 & L2 & L3 --> DDB[("DynamoDB<br/>single table, PITR")]
  U -- "email OTP" --> COG["Cognito user pool<br/>passwordless EMAIL_OTP"]
  COG -- "CustomEmailSender<br/>(code encrypted with KMS)" --> LE["Lambda email sender"]
  LE -- "Gmail SMTP / SES" --> MAIL["Inbox"]
  GH["GitHub Actions<br/>(OIDC, no stored keys)"] -- "release.tgz" --> S3[("S3 artifacts")]
  GH -- "SSM Run Command" --> EC2
  S3 -.-> EC2
  GH -- "invalidate" --> CF
```

- **Frontend:** a static Astro build served by Nginx on one EC2 instance behind CloudFront. Only CloudFront can
  reach the instance (port 80 from the CloudFront origin-facing prefix list), and there's no SSH.
- **API:** API Gateway HTTP API with a Cognito JWT authorizer. Three Lambdas, each allowed only the DynamoDB
  actions it uses.
- **Sign-in codes:** Cognito's passwordless `EMAIL_OTP`, delivered through a `CustomEmailSender` Lambda that
  decrypts the code with KMS and sends it (Gmail SMTP while SES is in the sandbox).
- **Deploys:** push to `main` runs GitHub Actions with a short-lived OIDC role. The job uploads the release to S3,
  switches it in on the instance with SSM Run Command, invalidates CloudFront, health-checks the build sha, and
  rolls back automatically on failure. Web-stack updates go through a change-set guard that refuses to replace
  the instance.

More detail: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · [docs/email-delivery.md](docs/email-delivery.md)

## Tech stack

**Frontend:** Astro (static) + TypeScript, three.js for 3D Fredrick (a custom GLB), Fredoka and Inter.
**Backend:** TypeScript on AWS Lambda (Node 22, arm64), API Gateway, DynamoDB, Cognito, KMS, SES/Gmail SMTP.
**Infra:** AWS SAM and CloudFormation, CloudFront, EC2 + Nginx, S3, SSM, GitHub Actions (OIDC).
**Shared logic:** `shared/`, the draw, repair and receipt code, used by both the API and the browser.

## Run it locally

```bash
npm install
# fully local: the real Lambda handlers on an in-memory DynamoDB, with a local sign-in form
npm run mock:api                                    # terminal 1 (port 8787)
PUBLIC_API_URL=http://127.0.0.1:8787 PUBLIC_LOCAL_AUTH=true npm run dev   # terminal 2 → http://127.0.0.1:4321
```

To run against your own AWS stacks instead, copy `.env.example` to `.env`, fill it from the stack outputs, then
run `npm run dev`.

## Tests

```bash
npm test             # shared (draw, repair, receipt), API handlers, web helpers, deploy-script guard
npx eslint .         # lint
npm run typecheck    # tsc + astro check
npm run build && npm run check:links   # no broken internal links in the built site
```

CI runs all of these on every pull request.

## Deploy

- **Frontend:** merge to `main`. GitHub Actions builds, ships to EC2 and health-checks it
  ([workflow](.github/workflows/deploy.yml)). By hand: `bash scripts/deploy-web.sh`.
- **Backend:** `bash scripts/deploy-api.sh` (SAM build + deploy of the `secret-fredrick` stack).
- **First-time setup, CI/CD and teardown:** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Cost

About **$11.45 a month (≈ ₹975)** on demand in ap-south-1. Almost all of it is the t4g.micro instance (≈ $6.10),
its public IPv4 address (≈ $3.65), the KMS key (≈ $1.00) and the disk (≈ $0.70). CloudFront, Lambda, API Gateway,
DynamoDB and Cognito stay within their free tiers at demo traffic. An AWS budget alert guards the account.

## Team

**12'oCaffeine:** Oswald Shilo ([LinkedIn](https://www.linkedin.com/in/oswaldshilo/) ·
[Twitter](https://x.com/OswaldShilo)).

## License

[MIT](LICENSE) © 2026 Oswald Shilo. three.js and the other vendored libraries keep their own licenses
([web/public/vendor/LICENSES.md](web/public/vendor/LICENSES.md)).

<p align="center">
  <strong>Built with ❤️ by Oswald Shilo</strong><br>
  <a href="https://www.linkedin.com/in/oswaldshilo/">LinkedIn</a>
  ·
  <a href="https://x.com/OswaldShilo">Twitter</a>
</p>
