# Secret Fredrick: architecture

The one rule behind everything: **the server knows who gives to whom, and returns each person only their own slip.** Not even the organizer's screen ever receives a pair.

## 1. The AWS picture

```mermaid
flowchart TB
  subgraph Phone_or_Laptop["Browser (phone or laptop)"]
    UI["Secret Fredrick web app<br/>Astro static pages + small JS islands<br/>3D Fredrick (three.js, lazy-loaded)"]
  end
  UI -- "HTTPS: pages, JS, Fredrick.glb" --> EC2["EC2 (t4g.micro / t3.micro)<br/>Nginx serving the static build<br/>gzip + long cache on /vendor and /fredrick"]
  UI -- "sign in (one-time code)" --> COG["Amazon Cognito user pool<br/>Essentials plan, choice-based sign-in"]
  UI -- "HTTPS JSON + JWT" --> APIGW["API Gateway (HTTP API)<br/>JWT authorizer = Cognito"]
  APIGW --> L1["Lambda: groups<br/>create, join, lobby, lock, wishlist"]
  APIGW --> L2["Lambda: draw<br/>draw, explain-impossible, dropout repair, late-join splice"]
  APIGW --> L3["Lambda: slips<br/>my slip, receipt, verify"]
  L1 & L2 & L3 --> DDB[("DynamoDB<br/>single table: SecretFredrick")]
  L2 -. "optional: encrypt receiver per slip" .-> KMS["AWS KMS"]
  COG -. "email codes" .-> SES["Amazon SES"]
```

| Piece | Why it's here | Free-tier notes |
|---|---|---|
| **EC2 + Nginx** | Hosts the static site (we swapped this in for Amplify). One small instance is plenty. | t3.micro / t4g.micro are free-tier eligible on new accounts. New accounts also get up to $200 in credits. |
| **Cognito** | Sign-in with a one-time code. The JWT carries the user's `sub`, which is the identity every rule checks. | Passwordless (email or SMS one-time codes, passkeys) needs the **Essentials** plan. |
| **API Gateway (HTTP API)** | One HTTPS endpoint with a built-in Cognito JWT authorizer. | Cheap per request. |
| **Lambda** | All the logic that matters: the draw, the repairs, the receipt. Each person's assignment is only ever read here. | Free-tier requests cover a hackathon many times over. |
| **DynamoDB** | Groups, members, exclusions, sealed slips, feed. Single-table design, on-demand capacity. | Always-free 25 GB. |
| **KMS** *(optional)* | Encrypts each slip's receiver, with the giver's id bound to the ciphertext. Even a table dump doesn't reveal pairs. | Small per-request cost. Skip it if short on time. |
| **SES** | Delivers the email one-time codes. | Sandbox mode only sends to verified addresses. That's fine for the demo; request production access for real users. |

### Sign-in plan for the hackathon (be realistic)
- **Email one-time code** is the target: Cognito Essentials plus SES. In SES sandbox, verify the team's and demo friends' emails.
- **SMS to Indian numbers** needs DLT registration (entity ID, template ID, sender ID) and is set up through AWS End User Messaging. That takes days, so treat it as a post-hackathon step.
- **Fallback for the video:** a username and password client on the same user pool. The UI says "Join with phone number" because the mockups do; the prototype simulates the code step.

## 2. Pages → files (Astro)

The prototype `index.html` holds every page as a hash route. In Astro, each becomes a page, and only the interactive parts ship JavaScript.

| Prototype route | Astro page | Islands (JS) |
|---|---|---|
| `#/` | `src/pages/index.astro` | Join-by-code form, 3D Fredrick (`client:visible`) |
| `#/scan` | `src/pages/scan.astro` | Camera + `BarcodeDetector` scanner |
| `#/create` | `src/pages/create.astro` | Create form |
| `#/lobby` | `src/pages/g/[id]/lobby.astro` | QR, copy and share, lock toggle, lobby poller, 3D Fredrick |
| `#/dashboard` | `src/pages/g/[id]/index.astro` | Members, exclusions, draw card, receipt |
| `#/join/CODE` | `src/pages/join/[code].astro` | Join form |
| `#/me/home`, `wishlist`, `santa` | `src/pages/g/[id]/me/*.astro` | Wishlist editor, envelope reveal, verify |

Shared parts: `Fredrick3D.astro` (the module loader in `index.html`), `FredrickSvg.astro` (the `fredrick()` function), `Qr.astro` (`qrSVG()`), and the brand tokens in one CSS file.

## 3. Data model: DynamoDB single table `SecretFredrick`

| PK | SK | Attributes | Who can read it (through the API) |
|---|---|---|---|
| `GROUP#<gid>` | `META` | name, budgetInr, exchangeDate, code, organizerSub, expected, locked, drawVersion, receipt, createdAt | Members |
| `CODE#<code>` | `GROUP` | gid, name, organizerName, size, budgetInr, date, locked | Anyone with the code (the public preview on the join page) |
| `GROUP#<gid>` | `MEMBER#<sub>` | name, city, joinedAt, wishlist[], address, slipStatus (`sealed`/`opened`/`updated`) | Name, city and status: members. **Wishlist and address: only that member's Santa.** |
| `GROUP#<gid>` | `EXCL#<subA>#<subB>` | (subA < subB) | Organizer |
| `GROUP#<gid>` | `SLIP#<giverSub>` | receiverSub *(or KMS ciphertext)*, salt, hash, version | **Only the giver**, through `GET /me/slip` |
| `GROUP#<gid>` | `HASH#<hash>` | (no receiver) | Members: this is the published receipt |
| `GROUP#<gid>` | `FEED#<ts>#<sub>` | name, city | Organizer (lobby feed) |
| `USER#<sub>` | `GROUP#<gid>` | role | That user ("my groups") |

Hashes are stored as their own items, with no link back to a giver, so the receipt endpoint can never leak who holds which hash.

## 4. API (API Gateway HTTP API, all JWT-protected except the code preview)

| Method & path | Lambda | Who | Returns |
|---|---|---|---|
| `POST /groups` | groups | signed in | `{gid, code}` |
| `GET /codes/{code}` | groups | anyone | group preview, or 404 / `locked` |
| `POST /groups/{gid}/join` | groups | signed in | member record. If a draw exists, calls the late-join splice. |
| `GET /groups/{gid}/lobby` | groups | members | names, cities, count, last 10 feed items (polled every 3 s by the lobby) |
| `PATCH /groups/{gid}` | groups | organizer | lock/unlock, expected size |
| `PUT /groups/{gid}/me/wishlist` | groups | member | updated wishlist and address |
| `POST /groups/{gid}/exclusions` · `DELETE …/{a}/{b}` | groups | organizer | the exclusion list. Locked once drawn. |
| `POST /groups/{gid}/draw` | draw | organizer | `{ok, cycleLengths[], receipt}` **or** `{stuck:{givers[], recipients[], suggestions[]}}`. **Never pairs.** |
| `DELETE /groups/{gid}/members/{sub}` | draw | organizer | `{changedSlips: n, fullRedraw: bool}` |
| `GET /groups/{gid}/me/slip` | slips | member | your receiver's name, city, wishlist, address, order-by date, **your salt and hash** |
| `GET /groups/{gid}/receipt` | slips | members | sorted hashes and the receipt root |

**How "even the organizer can't peek" is enforced:** no endpoint returns `SLIP#` items except `/me/slip`, and that one is keyed by the caller's JWT `sub`, never by a parameter. The draw Lambda's IAM role can write slips; the API never echoes them.

## 5. The algorithms (already working in `index.html`, ready to move into Lambda)

Function names below match the prototype's code.

### 5.1 The draw: `oneLoop()` then `matchOrExplain()`
- Build allowed edges: giver → receiver when they're different people and not in an exclusion pair (exclusions work both ways).
- **Try one loop through everyone** (a Hamiltonian cycle). Use a randomised depth-first search that tries the person with the fewest remaining options first (Warnsdorff's heuristic), with a step budget of 200k. One loop means no two-person swaps and a neater reveal ring.
- If that fails, **fall back to a perfect matching** (Kuhn's augmenting paths): every giver gets a different receiver. The draw is still valid, just made of several smaller loops.
- If even that fails, **explain why** using Hall's theorem: walk alternating paths from an unmatched giver to find the set S of givers whose allowed receivers N(S) number fewer than |S|. Show "Meera and Dev can only give to Kabir: 2 people, 1 recipient", with one-tap buttons to relax the exclusions involving S.

### 5.2 Dropout after the draw: `removeMember()`
Giver G was buying for the leaver D, and D was buying for R.
1. If G → R is allowed: set **G → R**. **One slip changes**, and nobody else is touched or told.
2. Otherwise, find another pair X → Y where G → Y and X → R are both allowed. Swap them: **two slips change.**
3. Only if no local fix exists, redraw everything and say so.
Write it as one DynamoDB `TransactWriteItems` with a condition on `drawVersion`, so two concurrent dropouts can't corrupt the chain.

### 5.3 Late joiner after the draw: `addMember()`
Find a pair X → Y where X → J and J → Y are both allowed. Splice J in: **X → J → Y.** Only X's slip changes.

### 5.4 The fairness receipt: `sealPairs()`
- Each slip gets a random 64-bit `salt` and `hash = SHA-256(groupCode | giver | receiver | salt)`.
- The receipt root is the first 10 hex characters of `SHA-256(sorted hashes joined)`, published at draw time.
- **Verify my slip:** the member recomputes their own hash from their salt and checks it appears in the published list. Without a salt, nobody can test guesses against other people's hashes.
- After a dropout, only the changed slips are re-salted and re-hashed. The receipt root changes, and the dashboard shows the new one.

## 6. The QR and lobby flow
- The QR encodes only the join link `https://<host>/#/join/<CODE>` (in Astro: `/join/<CODE>`). It contains no personal data.
- It's generated in the browser (`vendor/qrcode.js`, error correction level H, so Fredrick's face can sit in the middle). **We tested decoding with OpenCV.** Keep the rounded corners on the three big corner squares at 0.8 of a module or less, or detectors stop reading it.
- Phones scan it with their own camera app. The in-page **Scan QR** button uses `BarcodeDetector` where available (Chrome on Android, for example). Elsewhere it explains why and offers typing the code.
- **Lock group** sets `locked=true` on both `META` and `CODE#` items, so a forwarded screenshot can't add strangers.
- The lobby polls `GET /lobby` every 3 seconds. That's simpler than WebSockets and fine for groups of up to around 60.

## 7. Hosting on EC2

```bash
# Amazon Linux 2023, t4g.micro, security group: 80 and 443 open
sudo dnf install -y nginx && sudo systemctl enable --now nginx
sudo mkdir -p /var/www/secret-fredrick && sudo chown ec2-user /var/www/secret-fredrick
# from your laptop:
#   scp -r secret-fredrick/* ec2-user@<ip>:/var/www/secret-fredrick/
```

`/etc/nginx/conf.d/secret-fredrick.conf`:
```nginx
server {
  listen 80;
  server_name _;
  root /var/www/secret-fredrick;
  index index.html;
  gzip on;
  gzip_types text/css application/javascript model/gltf-binary image/svg+xml;
  location /vendor/   { expires 30d; add_header Cache-Control "public, immutable"; }
  location /fredrick/ { expires 30d; add_header Cache-Control "public"; }
  location / { try_files $uri $uri/ /index.html; }
}
```
Also add one line inside the `types { … }` block of `/etc/nginx/mime.types` so the model gets the right content type (and gzip applies to it):
```
    model/gltf-binary                                glb;
```
Then `sudo nginx -t && sudo systemctl reload nginx`.

**HTTPS matters:** the camera (`getUserMedia`) and the clipboard only work on HTTPS (or localhost). Pick one:
- point a domain at the instance and run `certbot --nginx`, or
- put **CloudFront** in front of EC2 (HTTPS out of the box, and it caches the 1 MB gzipped model at the edge).

## 8. Performance budget (measured on the prototype)

| Asset | Raw | Gzipped | When it loads |
|---|---|---|---|
| `index.html` (all pages, CSS, logic, SVG Fredrick) | 92 KB | 28 KB | First paint |
| `vendor/qrcode.js` | 57 KB | 12 KB | First paint (could be lazy) |
| `vendor/three.module.min.js` + GLTFLoader | 779 KB | 190 KB | Only when a page shows 3D Fredrick |
| `fredrick/Fredrick.glb` | 2.4 MB | 0.98 MB | Same, cached afterwards |

The flat SVG Fredrick appears instantly and the 3D one fades in over it, so slow networks never see an empty space. Reduce Motion is respected: animations stop, and the 3D model holds a still pose.

**Easy win later:** compress the GLB with `gltf-transform` (meshopt or Draco quantisation). Expect roughly 60–80% smaller.

## 9. Security & privacy checklist
- [ ] Every Lambda reads the caller's `sub` from the JWT. No user id is ever taken from the request body.
- [ ] `/me/slip` is the only path that reads `SLIP#` items.
- [ ] Addresses are only returned to the member's own Santa.
- [ ] Exclusions are locked after the draw (changing them needs a full redraw).
- [ ] Join codes use 31 unambiguous characters (31⁶ ≈ 887 million), with rate limiting on `GET /codes/{code}` (API Gateway throttling).
- [ ] Lock group closes `CODE#`.
- [ ] Optional: KMS-encrypt `receiverSub` with encryption context `{gid, giverSub}`.
- [ ] Log events (`draw`, `dropout`, `join`), never pairs.

## 10. What the prototype simulates
| In `index.html` | In production |
|---|---|
| State in `localStorage`, "viewing as" switcher | Cognito identities, one per phone |
| Pairs computed in the browser | Pairs computed and stored by the draw Lambda |
| "Simulate a friend scanning" | Real phones scanning the QR, lobby polling the API |
| Phone one-time code step | Cognito email (or SMS) one-time code |
