# Bug sweep — 2026-12-20

Branch `test/bug-sweep` from `main` (ce9aa4c), before PRs #1–#6 are merged. No fixes in this branch.

**How:**
- `npm test` passed (shared 13, API 21, web 13), `astro check` showed 0 errors and 0 warnings, and `astro build` succeeded.
- Click-through on a static build against the local mock API (`npm run mock:api`):
  - Signed out, and signed in as a host (Oswald) and as a member (Balaji), in groups of 5 to 6 people, before and after picking names.
  - At desktop width (Chrome at 1552 px; the window can't be set to exactly 1440) and at 900 px in iframes.
- No console errors on any page. No horizontal scroll and no bottom tab bars at 900 px.

Screenshots are local to the machine that ran the sweep (`C:\Users\oswal\AppData\Local\Temp\claude-chrome-screenshots-jFIp8C\`).

| # | Severity | Page | Steps | Expected | Actual | Screenshot | Fixed in |
|---|---|---|---|---|---|---|---|
| 1 | major | /g/manage (Members) | As host, click the bin icon next to a member | Confirm first ("Remove Balaji? Their match changes.") or offer Undo | Removes the member at once; after names are picked it also re-ties matches. One mis-click loses data | screenshot-1797716485609-8.jpg | fix/sweep: confirm dialog + 5 s Undo; the DELETE only runs after Undo times out |
| 2 | major (intermittent) | / (landing) | First load after clearing site data; look at the hero panel about 3 s in | Fredrick (poster or 3D) always visible | Seen once: the panel was empty apart from the floor shadow. The poster fades out when the model is "ready", but the `WalkIn` clip starts him off-frame. Not reproduced on reloads with a warm cache | not captured (later frames: screenshot-1797716430686-0.png, -1797716455627-3.png show it fine) | fix/sweep: the hero starts on Idle (the poster's pose) instead of WalkIn |
| 3 | minor (copy) | /groups | Look at a group card's status chip | Plain words: "Names picked", "Match seen", "Names not picked yet" | Shows "Drawn" / "Revealed" / "Waiting", left over from the old wording | screenshot-1797716520264-11.jpg (right frame) | fix/sweep: "Names not picked yet" / "Names picked" / "Match seen" |
| 4 | minor (copy) | /create (signed out) | Open /create without a profile name | Preview reads "Someone invited you to …" or "Your host invited you to …" | Preview reads "You invited you to Secret Santa 2026" | not captured | fix/sweep: "Your host invited you to …" (`inviteKicker`, tested) |
| 5 | minor | /g/manage header | Group with budget ₹1000+ | "Budget ₹1,000" (Indian grouping, as on /groups and Overview) | Header shows "Budget ₹1000" (no grouping) | screenshot-1797716485609-8.jpg (₹500 group, see code `manage.astro` page-head) | fix/sweep: one `inr()` formatter (Indian grouping) everywhere money shows, tested |
| 6 | minor | /g/santa | Open your match (click the seal) | Page stays scrolled to the top | Page jumps so the "MY SANTA MATCH" kicker sits under the top bar | screenshot-1797716520263-10.jpg | fix/sweep: scroll position pinned around the reveal; no scroll anchoring on the stage |
| 7 | minor (product) | /g/manage (Pick names) | Pick names with 1 of 5 wishlists ready | A gentle heads-up ("4 people have no wishlist yet — pick anyway?") | Picks straight away; fine for a demo, surprising for real groups | screenshot-1797716494685-9.jpg | follow-up (not fixed) |
| 8 | minor | /join/:code (signed out) | Open an invite with no profile | City defaults to the host's city or stays unselected | City defaults to "Pune" (first in the list), easy to submit by mistake | not captured | fix/sweep: your city, else the host's (`organizerCity` from the API), else "Choose your city" + validation (`defaultCity`, tested) |

**Follow-up (item 7):** before picking names, warn when most wishlists are empty, for example "4 of 5 people have no wishlist yet. Pick names anyway?". This is a product decision, not a bug; it isn't done in fix/sweep.

**Already fixed in open PRs, so not counted above:**
- The success toast shows a check mark instead of Fredrick's face (PR #1).
- Browser Back and Forward in the wizard (PR #5).
