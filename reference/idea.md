# Secret Fredrick: the idea

> **A Secret Santa where even the organizer can't peek, the draw comes with a fairness receipt, and a dropout only changes one person's gift.**

Built for **WeMakeDevs Winter Hacks** (Bharat Builds Tour, Event 03, with AWS Builder Center), Dec 17–20, 2026.
Team: **12'oCaffeine** · Submission closes **Sun Dec 20, 11:59 PM IST**.

---

## 1. The brief we picked

From the hackathon's idea list, **"Secret Santa, Sorted"**:

> Run a Christmas gift exchange for friends in different cities. Set a budget, let people share a wishlist privately, and tell each person who they drew.
> **The hard part:** making a valid draw when some pairs are off-limits, then handling a late dropout without revealing the assignments.
> Suggested stack: Amplify · Cognito · Lambda · DynamoDB

**Our change:** EC2 (Nginx serving a static Astro site) instead of Amplify. Everything else stays on the suggested AWS stack.

## 2. Judging criteria and how we answer each

| Criterion (from the event page) | Our answer |
|---|---|
| Idea and impact | Friends scattered across Pune, Kochi, Delhi, Bengaluru and Mumbai who still want one Christmas exchange. Budget in ₹, order-by dates per city, invites over WhatsApp or a QR code. |
| Built on AWS | Cognito sign-in, Lambda for the draw, dropout repair and receipts, DynamoDB storage, API Gateway, EC2 for hosting. See `architecture.md`. |
| Design and usability | One mascot (Fredrick), one palette, five obvious steps. Everything works one-handed on a phone. |
| Execution | The algorithms are real and tested: constrained draw, impossible-draw explanation, one-slip dropout repair, late-join splice, SHA-256 receipt. |
| Demo video (3 min) | Script in section 7. |

## 3. What earlier winners did (WeMakeDevs × Cognee hackathon, we placed in its Top 500)

The winners shared six habits, and we copied them on purpose:

1. **Built around one hard part.** Lethe won Track 1 by finding the single capability that clearly beat plain RAG ("forget") and building everything around it. **Ours: the constrained draw and the silent dropout repair.**
2. **Proof, not claims.** Lethe printed a deletion receipt and a "Certificate of Erasure". GroundTruth cited retracted papers 0 times where the baseline did 18 times. **Ours: the fairness receipt (one SHA-256 hash per slip) and the dropout receipt ("1 slip updated, 0 secrets exposed").**
3. **Guarantees from logic, not AI.** MemoryScope's flag "cannot hallucinate" because it's a database join. **Ours: Hall's theorem names exactly who blocks an impossible draw. It's maths, not a guess.**
4. **Show the inside.** Rewind's live graph, MemOps' 3D war room. **Ours: the anonymous ornament ring, which proves the draw is one valid loop without showing names, plus the live QR lobby.**
5. **A real person's moment.** **Ours: eight friends in five cities, one budget, one link.**
6. **Code, live link and video.** Shipped by one to four people in a few days.

## 4. The product

### Pages (in flow order)

| # | Page | Who | What happens |
|---|---|---|---|
| 1 | Landing | Everyone | Hero with 3D Fredrick waving. **Join a group**: a 6-letter code box, **Join** and **Scan QR**. **Start a group** button. How it works (5 steps), 3 feature cards. |
| 2 | Sign in | Everyone | Phone number and a one-time code (Cognito). Returns you to where you were going. *(Simulated in the prototype.)* |
| 3 | Create group | Organizer | Name, ₹ budget, exchange date, expected size, your name and city. |
| 4 | Share & Lobby | Organizer | A real, scannable QR (Fredrick's face in the centre), the big code, Share on WhatsApp, Copy link, **Lock group**. The live lobby: avatars pop into a ring around Fredrick as friends join, with a "joined from" feed. |
| 5 | Dashboard | Organizer | Members, wishlist status, exclusions, draw status ring, published receipt, remove member (dropout), add late joiner. |
| 6 | Draw | Organizer | Fredrick shakes the bowl, then either the sealed ring or the "stuck" explainer with one-tap fixes. |
| 7 | Join | Invitee | Where the QR, link or typed code lands. Group preview, then name and city, then Join. Handles a wrong code and a locked group. |
| 8 | Home | Member | Checklist: group joined, wishlist, draw, order-by date. |
| 9 | Wishlist & address | Member | Fredrick's "Shh" pose. Only your Santa sees this. |
| 10 | My Santa | Member | Waiting, then the sealed envelope (tap the wax seal), then the reveal with confetti, the recipient's wishlist and address, and **Verify my slip**. |
| 11 | Receipt | Group | Published hashes. Anyone can prove their own slip is on the list. |

### Mascot: Fredrick
A chubby, plush Santa: cloud beard, closed happy eyes, rosy cheeks, coral nose, red cap with cream band, **pine-green knitted muffler with gold stripes**, green mittens, gold buckle.
- **3D:** `fredrick/Fredrick.glb` with animations **Wave, Shh, Dance, Idle**, and fabric shading on velvet, fleece, knit and cloud materials. `fredrick/Fredrick-studio.html` is an interactive viewer that exports PNGs.
- **In the app:** Wave on landing, create, join, home and lobby; Shh on the wishlist; Dance on the reveal. A flat SVG Fredrick covers poses the model doesn't have yet (Draw, Sealed, Fix, Stuck) and shows instantly while the 3D loads.

### Brand
| Token | Hex | Use |
|---|---|---|
| Santa Red | `#C8323A` | Primary buttons, accents |
| Pine | `#1F4D3A` | Dark panels, sidebar, QR ink |
| Muffler Gold | `#F2B33D` | Highlights, badges, ornaments |
| Snow Cream | `#FFF8EF` | Page background |
| Cocoa Ink | `#2B1B17` | Text |

Type: **Fredoka** for headings, **Inter** for body text. Cards are white with a `#EFE2D0` border and 16–28 px corner radius.

## 5. Why it's different from Elfster / DrawNames

They already have exclusions, wishlists and dropout handling. Their gaps:
- The organizer can usually see every pair. **Ours: never. The organizer's API can't return pairs.**
- Impossible exclusions give a vague "no valid draw" error. **Ours: "Meera and Dev can only give to Kabir. That's 2 people for 1 recipient. Allow Meera ↔ Priya?"**
- Nobody proves the draw was fair. **Ours: a published receipt, plus "Verify my slip".**
- No India-specific logistics. **Ours: ₹ budget, per-city order-by dates, WhatsApp-first invites, a QR code for in-room groups.**

## 6. Scope we cut (on purpose)
Payments, gift buying inside the app, anonymous chat, multiple groups per user and email reminders. All of these are worth doing later. None of them is the hard part.

## 7. Demo video script (under 3 minutes)
1. **0:00–0:20 Hook.** "Eight friends, five cities, one Secret Santa. And the organizer wants to play too."
2. **0:20–0:50 Create and QR.** Create "Friends of 2026", show the QR, scan it with two phones; avatars pop into the lobby around Fredrick.
3. **0:50–1:20 Exclusions.** Add a couple. Press "Try an impossible setup" and show the explainer naming Meera, Dev and Kabir. Fix it with one tap.
4. **1:20–1:50 Draw.** Fredrick shakes the bowl, the ring closes, the badge says Valid, the receipt hash appears.
5. **1:50–2:15 Reveal.** Switch to Meera: break the wax seal, confetti, Fredrick dances, then "Verify my slip" matches the receipt.
6. **2:15–2:40 Dropout.** Remove Dev. "Chain retied: 1 slip updated, 0 secrets exposed." Only one member shows "Updated".
7. **2:40–3:00 AWS.** The architecture slide: EC2, API Gateway, Lambda, Cognito, DynamoDB.

---

## 8. Every design prompt we used (ChatGPT, model "6.3 Astra")

### 8.1 Web dashboard (flat style)
```
You are a senior product designer. Design the desktop web app for "Gupt Santa", a Secret Santa app for friends living in different Indian cities. Generate one high-fidelity UI mockup image (16:10, like a 1440x900 Figma frame) of the organizer dashboard.

MASCOT: Fredrick, a chubby, friendly cartoon Santa with a big white cloud beard, rosy cheeks, a red cap with a cream band and pompom, a red coat with a dark belt and gold buckle, a pine-green muffler with gold stripes, and green mittens. Flat vector style, simple rounded shapes, no gradients, a soft ground shadow. His signature pose is a mitten finger to his lips ("shh, it's a secret").

BRAND (use exactly): Santa Red #C8323A for primary buttons and accents, Pine #1F4D3A for the sidebar and dark panels, Muffler Gold #F2B33D for highlights and badges, Snow Cream #FFF8EF as the page background, Cocoa Ink #2B1B17 for text. Headings in Fredoka (round, friendly), body in Inter. 16-24px rounded corners, white cards with a thin #EFE2D0 border, generous whitespace. Warm and calm, never cluttered. No photos, no emoji, no glossy gradients.

SCREEN CONTENT: A Pine sidebar with the "Gupt Santa" wordmark and nav (Groups, Draw, Wishlists, Settings). Main header: "Friends of 2026 · 8 people · Budget ₹800 · Exchange on Dec 25". A members table with name, city (Pune, Kochi, Delhi, Bengaluru, Mumbai), wishlist status and an Exclusions column showing couples who can't draw each other. A right-hand "Draw status" card showing an anonymous ring of 8 glowing gold ornaments joined in one loop (no names: it proves the draw is valid without revealing it), a "Fairness receipt" line with a short hash, and Fredrick in the shh pose. A small toast at the bottom: "Dev left the group. Chain retied: 1 slip updated, 0 secrets exposed."

Make every word legible and correctly spelled, with realistic spacing and alignment, like a real product screenshot.
```

### 8.2 Mobile, four screens (flat style)
```
Great. Now design the mobile app with the exact same brand, colours, typography, card style and the same Fredrick mascot (keep his look identical). Generate one image showing 4 iPhone screens (390x844 each) side by side on a Snow Cream background, in this order:

1. INVITE: Fredrick waving. "Priya invited you to Friends of 2026", chips for 8 people, Budget ₹800, Dec 25. A big Santa Red button "Join with phone number".
2. PRIVATE WISHLIST: Fredrick in the shh pose. Three wishlist items with small link icons, a delivery address field with a lock icon, and the note "Only your Santa sees this. Not even the organizer."
3. SEALED: full Pine background, Fredrick holding a cream envelope, a large cream envelope with a red wax seal in the centre, heading "Your name is sealed" and "Tap to break the seal".
4. REVEALED: Pine background with gold confetti, Fredrick waving, a cream card reading "YOU'RE SECRET SANTA FOR" then "Meera" in big Fredoka, three small chips (City: Kochi, Budget: ₹800, Order by: Dec 21), a Santa Red button "See Meera's wishlist (3)", and the line "Shh. Not even the organizer can see this."

Use a bottom tab bar (Home, Wishlist, My Santa) on screens 1 and 2. 44px+ touch targets, no fake status bar clutter, no photos, no emoji. Every word legible and correctly spelled.
```

### 8.3 The 3D mascot (written by the team)
```
Can you design the christmas santa as a Mascot, 3D
```

### 8.4 3D pose sheet
```
Love this 3D Fredrick. Keep him EXACTLY as in your last image (same plush clay-toy materials, closed happy crescent eyes, rosy cheeks, coral nose, fluffy cloud beard, red cap with cream fur band and pompom, pine-green knitted muffler with gold stripes and fringe, green knitted mittens, gold square buckle, dark brown boots, soft studio light, soft contact shadow).

Now make his CHARACTER POSE SHEET: one wide 16:9 image on a plain Snow Cream (#FFF8EF) background, six full-body poses in one row, same 3/4 front camera angle, same size and lighting, each with a small label underneath in a rounded font: 1) Wave (right mitten raised, waving hello) 2) Shh (mitten finger to lips) 3) Draw (holding and shaking a small brass bowl full of folded paper name slips) 4) Sealed (holding a cream envelope with a red wax seal stamped with a gold star) 5) Fix (tying a red ribbon between two gold Christmas ornaments) 6) Stuck (scratching his cap, one eye open, a small red question mark floating beside him). No other text, no props beyond these, keep the background clean so each pose can be cut out.
```

### 8.5 Landing page (3D)
```
Now redesign the app around this 3D Fredrick, at Dribbble-shot quality. Keep the brand: Santa Red #C8323A, Pine #1F4D3A, Muffler Gold #F2B33D, Snow Cream #FFF8EF, Cocoa Ink #2B1B17, Fredoka headings, Inter body, white cards with soft shadows and thin #EFE2D0 borders, 20-28px corner radius.

Generate one 16:10 image of the desktop LANDING PAGE (above the fold plus the start of the next section). Top nav: "Gupt Santa" wordmark with a small gold gift icon, links "How it works" and "Fairness", and a Santa Red "Start a group" button. Hero left: headline "Secret Santa, sorted." with a second line "Even from the organizer." in Santa Red, a one-line subtitle, then a white "Join a group" card containing a 6-letter code input showing "FRND26", a Santa Red "Join" button, and an outlined "Scan QR" button with a camera icon. Hero right: a large rounded Pine panel with the 3D Fredrick waving, soft falling snow and gold sparkles, and three small floating frosted-glass notification chips: "Meera joined from Kochi", "Draw sealed" with a check, and "Receipt 7c60c1bf4f". Below the fold: "How it works" as 5 numbered steps (Create, Invite, Wishlist, Draw, Reveal) joined by a dotted gold line. Airy, premium, modern. Every word legible and correctly spelled.
```

### 8.6 Share & Lobby (3D)
```
Next, same style and same 3D Fredrick: one 16:10 image of the organizer's SHARE & LOBBY page, the screen a group sees right after it's created. Header: "Friends of 2026", with "6 of 8 joined · Budget ₹800 · Dec 25" underneath, and a Santa Red "Continue to dashboard" button on the right.

LEFT CARD "Invite your group": a large crisp QR code drawn in Pine on Snow Cream with rounded dots and a tiny Fredrick face in the centre, the code "FRND26" in big spaced Fredoka letters, the caption "Scan with your phone camera to join", two buttons "Share on WhatsApp" (Pine) and "Copy link" (outlined), and a small toggle "Lock group when everyone's in". RIGHT CARD "Lobby" on a Pine background: the 3D Fredrick waving in the centre, surrounded by a ring of 8 round avatar bubbles (initials on soft pastel colours, names underneath: Priya, Aditi, Rohan, Meera, Kabir, Ananya; plus two dashed empty bubbles labelled "Waiting…"), joined by a thin dotted gold circle. Under it a small live feed: "Meera joined from Kochi · just now", "Ananya joined from Bengaluru · 1 min ago". Every word legible and correctly spelled.
```

### 8.7 Mobile, five screens (3D)
```
Last one, same style and the same 3D Fredrick: the MOBILE app as one wide image of 5 iPhone screens side by side on Snow Cream, in flow order:

1. SCAN: a camera viewfinder with rounded gold corner brackets framing a QR code on a laptop screen, the hint "Point at the group's QR code" and a small link "Type a code instead". 2. JOIN: 3D Fredrick waving, "Priya invited you to" then "Friends of 2026" big in Pine, chips "8 people", "Budget ₹800", "Dec 25", fields for name and city, and a Santa Red button "Join with phone number". 3. LOBBY: "You're in!", a small ring of avatar bubbles around Fredrick, the text "6 of 8 joined. The draw happens when everyone's in." 4. SEALED: full Pine background, Fredrick holding the envelope, a big cream envelope with a red wax seal and gold star, "Your name is sealed", "Tap to break the seal". 5. REVEALED: Pine background with gold confetti, Fredrick waving, a cream card "YOU'RE SECRET SANTA FOR" then "Meera" big in Pine, chips "City: Kochi", "Budget: ₹800", "Order by: Dec 21", and a Santa Red button "See Meera's wishlist (3)".

Bottom tab bar (Home, Wishlist, My Santa) on screens 2 to 5. Big touch targets, no fake status bar clutter, no emoji, every word legible and correctly spelled.
```

> The early prompts use the working name "Gupt Santa". The app is now **Secret Fredrick**. Swap the name if you regenerate.

### 8.8 Reusable "house style" block
Paste this in front of any new screen request:
```
Brand: Secret Fredrick. Santa Red #C8323A, Pine #1F4D3A, Muffler Gold #F2B33D, Snow Cream #FFF8EF, Cocoa Ink #2B1B17. Fredoka headings, Inter body. White cards, thin #EFE2D0 borders, 20-28px radius, soft shadows. Mascot: the 3D plush Fredrick exactly as in the pose sheet. Airy, premium, warm. No photos, no emoji. Every word legible and correctly spelled.
```
