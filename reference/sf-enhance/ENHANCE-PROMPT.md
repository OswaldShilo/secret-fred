# Prompt: make Secret Fredrick formal, fix onboarding, simplify home, bring Fredrick v2 to life

> Paste everything below the line into Claude Code / Codex at the root of the Secret Fredrick repo (the Astro app that runs on `http://127.0.0.1:4321`). First copy this whole `sf-enhance/` folder into the repo as `docs/enhance/`, and put the Fredrick v2 files (see step 0) into `web/public/fredrick/`.

---

You are a senior product engineer and designer working on **Secret Fredrick**, a Secret Santa web app (Astro frontend + AWS SAM backend: API Gateway, Lambda, DynamoDB, Cognito email one-time codes). The app works end to end. Your job is a **design and flow upgrade, not a rewrite**: keep every API, the draw logic, auth and data model as they are, unless a step below says otherwise.

Read these first, in this order, and treat them as the source of truth:
1. `docs/enhance/design-spec.md`: the **"Private Invitation"** design system (tokens, type scale, grid, components, motion, Fredrick clip mapping). Follow it exactly.
2. `docs/enhance/references/20-astra-formal-private-invitation-desktop.jpg` and `21-astra-formal-private-invitation-mobile.jpg`: target look for desktop and mobile.
3. `docs/enhance/references/10-…17-drawnames-*.jpg`: the onboarding pattern to borrow (one question per screen, email asked last).
4. `docs/enhance/references/01-our-landing-now.jpg` and `02-our-signin-wall-before-create.jpg`: what we have today.
5. `docs/enhance/fredrick-v2.md`: the 3D model's nodes and clips.

Work in the order below. Commit after each numbered part. Never fake a passing check.

## 0. Assets
- Put `Fredrick-v2.glb`, `Fredrick-v2-noglasses.glb` and `Fredrick-v2.html` in `web/public/fredrick/`, or wherever this repo's static assets live (find where the current `/fredrick/Fredrick.glb` is served from). They're in the developer's Downloads folder, downloaded from ChatGPT. If they're missing, stop and ask; don't invent a model.
- Remove any older Fredrick GLB that nothing uses. Keep the flat SVG Fredrick component only as the **poster fallback**.
- Export one poster PNG per clip we use (settled pose, transparent, about 480 px tall) using the viewer's "Transparent PNG export", into `web/public/fredrick/posters/{clip}.png`. If you can't run the viewer, render the posters with three.js in a headless browser script instead.

## 1. Formal design system (global)
- Replace the current playful styling with the spec's tokens:
  - Colours: pine, snow-cream, santa-red, muffler-gold, cocoa-ink, paper-edge `#E7DCCB`, field-edge `#947F70`, muted-ink `#716156`.
  - **Playfair Display** 600 for H1–H4, wordmark and recipient name; **Inter** for everything else. Drop Fredoka.
  - 12/16 px radii, 1 px borders, almost no shadows, no gradients, no floating glass chips, no emoji.
- Put the tokens in one `brand.css` as CSS custom properties and use rem units. Delete hard-coded colours and sizes from components.
- Add the **gold "SF" wax-seal monogram** as an SVG component (sizes 32/40/48 px). Use it beside the wordmark in the header and on envelopes.
- **Red is used once per screen**, only for the primary action. Secondary actions are underlined Pine text links with 44×44 px touch areas.
- Layout: a 12-column fluid grid with the spec's breakpoints (16/24/32/48/64 px margins). Content is centred at 1200 px max. Align every block to the grid: hero 7 + 5, wizard 6 columns centred (8 at 900–1199 px, 10 at 600–899 px), member cards 6 + 6.

## 2. Landing page (`/`)
- Match the desktop mockup:
  - **Header:** seal + wordmark, then "How it works", "Fairness", "Sign in".
  - **Hero, left:** H1 "Secret Santa, privately arranged.", subline "Draw names with friends across India. No one sees the pairs, not even the organiser.", one red **Start a group** button, and a quiet text link **I have an invite code**. The link expands an inline 6-character code field with Join and Scan QR; it's no longer a big card.
  - **Hero, right:** a cream invitation-envelope card with a gold seal, and Fredrick (3D) playing **WalkIn** from the left edge, settling beside the envelope.
- Below the hero: "How it works" as 5 quiet numbered steps on a gold hairline, plus three short feature rows (exclusions, dropouts, fairness receipt). Remove the floating "Shilo joined" / "Draw sealed" / "Receipt" chips.

## 3. Onboarding: a 5-step wizard, sign-in LAST (the biggest fix)
Today "Start a group" sends people straight to a sign-in wall. Replace that with a concierge wizard at `/create`, modelled on DrawNames: one question per screen, a gold progress bar labelled "Step n of 5", Back and Continue, answers kept on Back.

| Step | Question (H1) | Input | Fredrick clip |
|---|---|---|---|
| 1 | What should we call your group? | text, prefilled "Secret Santa 2026" | Walk (moves along the bottom edge) |
| 2 | What should each gift cost? | chips ₹500 / ₹800 / ₹1,000 / ₹2,000 / Other (₹ field) | Think |
| 3 | When are you exchanging gifts? | chips Thu 24 Dec / Fri 25 Dec / Thu 31 Dec / Other (date) | Peek |
| 4 | And you are…? | your name, your city (select), checkbox "Include me in the draw" (on by default) | Wave |
| 5 | Save your group | email only, `type=email autocomplete=email`, helper "We'll send a one-time code. No password." then a 6-digit code screen with "Change email" | Shh |

- Steps 1–4 work **without being signed in**. Keep the draft in `sessionStorage` (`sf:draft`). Step 5 runs the existing Cognito email one-time-code flow. On success, call `POST /groups` with the draft, clear the draft, and go to the member home (part 4), showing the **Invite others** card.
- If a signed-in user starts the wizard, skip step 5 and create the group on Continue at step 4.
- **Invitees** get the same treatment at `/join/[code]`: a group preview ("Priya invited you to Secret Santa 2026 · ₹800 · Fri 25 Dec"), then name and city, then email and code **last**, then `POST /groups/{gid}/join`, then member home with Fredrick **Wave** once.
- Hide "Demo account? Use a password instead" from the normal UI. Keep it reachable only at `/signin?demo=1`.
- Exclusions are not a wizard step (you need people first). They live in Manage group (part 5).

## 4. Member home (`/g/home`): only two things, nothing else
This is the page every member lands on, the organiser included. Strip it down to the two-card layout in the mockups:
- **Before the draw:** card 1 **"Waiting for the draw"** shows a sealed envelope, "6 of 8 have joined", and a quiet link "Edit my wishlist". Card 2 **"Invite others"** shows the QR, the code in tracked letters, "Copy link" and "Share on WhatsApp". Fredrick plays **Peek** over the envelope once.
- **After the draw:** card 1 becomes **"Your person"**: sealed envelope, then the red **Reveal your person** button, then the flap opens (480 ms) and shows the name in Playfair, City / Budget / Order-by tiles and **See {name}'s wishlist**. Fredrick plays **Celebrate** once on the first reveal; later visits show the opened state and **Idle**. Card 2 (Invite others) shows only while the group still accepts members; when it's locked, card 1 takes the full width.
- Nothing else goes on this page: no members table, no exclusions, no receipt hashes, no draw controls. Wishlist editing stays on `/g/wishlist`.
- The organiser sees one extra quiet text link under the cards, **Manage group**, which goes to `/g/manage`.

## 5. Manage group (`/g/manage`, organiser only)
Move everything administrative here, styled with the same formal system: members (name, city, wishlist ready/pending), exclusions, lock/unlock joining, **Run the draw** (the screen's single red button), the draw-status ornament ring, the published receipt, remove member (dropout), and add a late joiner. Fredrick plays **Think** on the "can't make a valid draw" explanation and **Idle** otherwise. Keep every existing API call; only move and restyle the UI.

## 6. Fredrick v2 in 3D: one reusable component
Create `Fredrick3D` (an Astro island, `client:visible`):
- Props: `clip` ("WalkIn" | "Walk" | "Peek" | "Think" | "Shh" | "Wave" | "Idle" | "Celebrate" | "Dance"), `then` (a clip to hold or loop afterwards, default "Idle"), `glasses` (default true), `height` (CSS px), `path` (optional `{fromX, toX}` in % for Walk), `poster` (PNG fallback).
- Loading: lazy-import three.js r160 + GLTFLoader only when the island becomes visible. Load `/fredrick/Fredrick-v2.glb` once and cache the parsed GLTF in a module singleton. Clone the scene per instance (no skinning, so `scene.clone(true)` is enough).
- Rendering: transparent renderer, `outputColorSpace = SRGBColorSpace`, an orthographic camera framed to the model's bounding box (use the box with Glasses visible), soft hemisphere + key/fill/rim lights, and a radial contact-shadow plane. Keep the fabric shader tweak from the current loader for Knit, Velvet, Fleece and Cloud. Give the gold glasses a slightly warmer environment.
- Animation: an `AnimationMixer` per instance. Play `clip` with `LoopOnce` unless the clip loops (Walk, Think, Idle, Dance, Wave, Shh loop; WalkIn, Peek, Celebrate don't), set `clampWhenFinished`, then crossfade 180 ms into `then`.
  - **WalkIn** uses its root motion: let the clip move him; don't add your own translation.
  - **Walk** is in place: tween the parent group's x from `path.fromX` to `path.toX` over two cycles, then hold.
- `getObjectByName("Glasses").visible = glasses`.
- Performance: **one instance per screen**. Pause rendering when offscreen (IntersectionObserver) or when the tab is hidden (`visibilitychange`). Dispose the renderer on unmount. Cap DPR at 2.
- **Reduced motion:** render the poster PNG (or a single still frame of the settled pose) and play no clips.
- **No WebGL or a load error:** show the poster PNG. Never show an empty box: the poster or SVG renders first and the 3D fades in over it (opacity 0 → 1, 300 ms).
- Size budget: if the GLB is over 1.5 MB gzipped, compress it with `npx @gltf-transform/cli optimize --compress meshopt` into `Fredrick-v2.min.glb`, use that file, and check every clip still plays.

Use it exactly as the clip table in part 3 and the spec §5 say. **Never** play Dance during the private reveal.

## 7. QR and invite
- Per the spec, **remove Fredrick's face from the QR**: plain dark modules on white, a 4-module quiet zone, no logo. Encode the real join URL (`https://<host>/join/<CODE>`), the same URL used by Copy link and WhatsApp share. The code is shown underneath, tracked 0.24em and selectable.
- "Copy link" feedback is an inline "Link copied" line under the button for 3 s (`aria-live=polite`), not a floating toast.

## 8. Alignment and polish pass
- Check every page at **320, 390, 768, 1024, 1440 px** and at 200% text zoom: nothing clipped, overlapping or off the grid, primary actions visible with the mobile keyboard open, and every element's left edge on a column line.
- Keyboard: a visible 2 px Pine focus ring with 3 px offset on everything interactive, a logical tab order, and the wizard usable with keyboard alone.
- Copy: sentence case, British/Indian spelling ("organiser"), ₹ amounts with Indian separators (₹1,000).
- Remove dead CSS and components left over from the old look.

## Acceptance checklist (show me each one passing)
- [ ] From a signed-out browser: Landing → Start a group → steps 1–4 with no sign-in → step 5 email + code → member home with the Invite card. No password is asked for anywhere.
- [ ] `/join/FRND26` from a signed-out browser: preview → name/city → email/code last → member home, Fredrick waves once.
- [ ] A pre-draw member sees **exactly two cards** and no recipient. After the draw they see "Your person", the reveal works, and Celebrate plays only the first time.
- [ ] Only the organiser sees **Manage group**, and every admin action works from there.
- [ ] Fredrick v2 shows on landing (WalkIn), each wizard step (per the table), home (Peek / Idle), reveal (Celebrate) and manage (Think when stuck), with gold glasses on. One WebGL context per screen. Paused offscreen.
- [ ] Reduced motion shows posters and no animation. Turning WebGL off shows posters.
- [ ] The QR scans with a phone camera and opens the same group as Copy link and WhatsApp share.
- [ ] Lighthouse mobile on landing: Performance ≥ 85, Accessibility ≥ 95. Report JS sent before the 3D island loads.
- [ ] Screenshots at 390 and 1440 px of landing, wizard step 2, step 5, member home (before and after the draw) and manage group, placed next to the Astra mockups in `docs/enhance/after/`.
