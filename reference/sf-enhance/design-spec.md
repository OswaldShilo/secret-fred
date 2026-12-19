# Secret Fredrick — The Private Invitation
*Design specification · Mobile and desktop · v1.0*
*(Written by ChatGPT 6.3 Astra in the "Formal App Design Direction" chat; copied here verbatim in structure. The original file is `secret-fredrick-design-spec.md` in that chat.)*

The invitation carries the story. A sealed envelope marks a pending draw. Once the member chooses to reveal their person, the same envelope opens and the name takes centre stage. Fredrick appears once per view, always wearing round gold glasses.

## 1. Colour

| Token | Hex | Use |
|---|---|---|
| pine | `#1F4D3A` | Wordmark, headings, underlined links, selected controls, focus outline and presentation backdrop |
| snow-cream | `#FFF8EF` | Page, card, field and unselected chip surfaces |
| santa-red | `#C8323A` | Fill for the single primary action. Zero red controls on a screen without a primary task. Fredrick retains his red costume. |
| muffler-gold | `#F2B33D` | SF seal, 1 px decorative rules, diamond dividers, progress fill and tiny reveal accents |
| cocoa-ink | `#2B1B17` | Body copy, form labels, metadata and QR modules |
| paper-edge | `#E7DCCB` | Quiet card borders, separators and progress track |
| field-edge | `#947F70` | Input and interactive choice outlines |
| muted-ink | `#716156` | Placeholders, secondary descriptions and disabled labels |
| white | `#FFFFFF` | Primary button text and QR background |

Use solid colours throughout the interface. Keep texture and dimensional lighting inside the stationery and character artwork. Pair gold progress with a written step count. Never use gold for instructional text. Use an icon, a Cocoa Ink message and a stronger outline for errors. Reserve red for the primary button.

## 2. Typography

All sizes and line heights are CSS pixels at the default root size; implement in rem. Playfair Display (fallback Georgia, serif). Inter (fallback system-ui, sans-serif). Load the rupee glyph and check ₹800 and ₹1,000 at each weight.

| Role | Family | Weight | Mobile size / line | Desktop size / line |
|---|---|---|---|---|
| H1 · landing or step question | Playfair Display | 600 | 36 / 44 | 52 / 60 |
| H2 · page section or recipient | Playfair Display | 600 | 32 / 40 | 40 / 48 |
| H3 · card title | Playfair Display | 600 | 28 / 36 | 32 / 40 |
| H4 · subsection | Playfair Display | 600 | 22 / 28 | 24 / 32 |
| Body and field value | Inter | 400 | 16 / 25 | 18 / 28 |
| Small and helper text | Inter | 400 | 14 / 20 | 14 / 20 |
| Field label | Inter | 600 | 14 / 20 | 14 / 20 |
| Button | Inter | 600 | 16 / 24 | 16 / 24 |
| Text action | Inter | 600 | 15 / 22 | 16 / 24 |
| Invite code | Inter | 600 | 19 / 26 | 22 / 28 |

Sentence case. Wordmark 24/30 mobile, 26/32 desktop. Invite codes tracked 0.24em (stored value stays `FRND26`). Long card headings may step down to 26/34 before wrapping. Recipient names stay selectable, wrap, and the insert grows. Preserve heading hierarchy.

## 3. Layout and surfaces

4 px unit. Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96. 8–12 px label→field, 16 px between cards, 24–32 px before an action, 40–64 px between major sections.

12 equal fluid columns at every breakpoint; content centred once it reaches 1200 px.

| Viewport | Side margin | Gutter | Layout |
|---|---|---|---|
| 0–359 px | 16 | 8 | Full 12-column stack. Wrap metadata. |
| 360–599 px | 24 | 12 | Full 12-column stack (342 px usable at 390). |
| 600–899 px | 32 | 16 | Wizard centred across 10 columns. Member cards stack. |
| 900–1199 px | 48 | 20 | Hero 7 + 5, wizard 8 centred, member cards 6 + 6 |
| ≥ 1200 px | 64 min | 24 | Hero 7 + 5, wizard 6 centred, member cards 6 + 6 |

On devices, respect safe areas and let the document scroll. When the keyboard opens, move decorative artwork below the fold so the field and action stay visible.

| Surface | Radius | Border | Shadow |
|---|---|---|---|
| Button, input, chip | 12 px | 1 px where outlined | none |
| Card | 16 px | 1 px paper-edge | none by default |
| Raised paper insert | 12 px | 1 px paper-edge | `0 4px 12px rgb(43 27 23 / 8%)` |
| Inline toast | 12 px | 1 px paper-edge | none |
| Wax seal | round, irregular rim | embossed edge | `0 2px 4px rgb(43 27 23 / 12%)` |

## 4. Components

- **Buttons.** 52 px min height, 24 px horizontal padding, full-width primary on mobile, hug label on desktop. Hover adds the paper shadow; press removes it and shifts down 1 px. While submitting keep width, show "Sending…", block repeats. Disabled: paper-edge fill, muted-ink text. Secondary actions are underlined Pine links with ≥ 44 × 44 px touch areas.
- **Inputs.** Visible label above a 52 px field, 16 px padding. Focus: 2 px Pine outline, 3 px offset on every interactive element. Errors via `aria-describedby` + `aria-invalid`. Keep values on Back. Group name defaults to "Secret Santa 2026". **Ask for email only at step 5**, `type=email autocomplete=email`, helper "We'll send a one-time code. No password." Send code opens verification with an option to correct the address.
- **Chips.** Budget = single-select radio group, 44 px min height, 12 px padding, 8 px gaps. Selected: Pine fill, Cream text, checked state. "Other" opens a labelled ₹ field. Reveal metadata = three read-only 64 px tiles (14 px label, 16 px semibold value), wrapping as text grows.
- **Cards.** 20 px mobile / 32 px desktop padding. Title centred over a gold divider. Waiting state is exactly two cards. Reuse the first card for the reveal when the draw finishes. Invitations only while the group accepts members.
- **Progress.** "Step n of 5" + a 3 px track with solid gold fill n × 20%. Expose step and total to assistive tech. One question per step; restore answers on return.
- **Wax-seal monogram.** 40 px gold impression in the mobile masthead, 32–40 px beside the desktop wordmark, 32–48 px on the envelope. Interlocking uppercase "SF" in Playfair Display, 8 px clear space; hide repeated seals from screen readers.
- **Envelope card.** Before the draw: sealed envelope + "6 of 8 have joined". After: "Your person" + "Reveal your person". Fetch the member's assignment only after activation. Open the flap, lift the insert, show the name, City · Kochi, Budget · ₹800, Order by · Dec 21; action becomes "See Meera's wishlist". Keep private names, exclusions and wishlists out of previews and analytics.
- **QR card.** Heading "Invite others". Dark modules on white with an uninterrupted 4-module quiet zone. Encode the same join URL as Copy link and WhatsApp share. Enlarge for longer URLs. Keep the manual code visible and selectable. **Never place a logo over the QR.**
- **Toast.** Inline line under the triggering action: "Link copied" for 3 s, Pine, 14/20 Inter, polite live region. Focus stays put. On failure, leave a persistent message and a selectable link. No floating overlays or stacked notices.

## 5. Motion and Fredrick

Entrances `cubic-bezier(0.2, 0, 0, 1)`, exits `cubic-bezier(0.4, 0, 1, 1)`. Press 120 ms, hover 160 ms, wizard transitions 220 ms, progress 240 ms. Envelope opens over 480 ms (flap 200 ms, insert 280 ms). Show text as soon as data arrives; never block input while a clip plays.

Clip names and lengths come from `Fredrick-v2.glb`. Keep the `Glasses` node visible. One character instance per screen, about 160–240 px tall on mobile. Keep the walking path clear of forms and links.

| Screen or event | Clip | Length | Playback |
|---|---|---|---|
| Landing, first visit | WalkIn | 2.5 s | Enter from the left using the clip's root motion; settle beside the invitation. |
| Wizard step · group name | Walk | 1.0 s | Two in-place cycles while moving the parent along the bottom edge; hold the final pose. |
| Member waiting card | Peek | 1.5 s | Peek over the envelope once; hold the visible pose. |
| Wizard step · budget | Think | 2.0 s | Play once while choices appear; keep options clear. |
| Wizard step · save group (email) | Shh | 3.6 s | Once on entry as a privacy cue; keep the email field unobstructed. |
| Joined confirmation | Wave | 2.4 s | Greet once; skip when navigating straight to the waiting card. |
| Returning home / draw ready | Idle | 4.8 s | One quiet breathing cycle, then rest. |
| First successful reveal | Celebrate | 1.2 s | Both mittens up once as the name appears; name and button stay stable. |
| Exchange complete (optional) | Dance | 1.6 s | Only on explicit celebration or replay; never during the private reveal. |

Crossfade clips over 180 ms and cancel the previous action on navigation. Pause rendering offscreen or when the tab is hidden. Use a static poster if 3D is unavailable. With `prefers-reduced-motion: reduce`, show the settled pose immediately, skip walking, bobbing, sparkles, card travel and clip playback, and swap sealed/open states directly.

## 6. Handoff checks
- Inspect 320, 390, 768, 1024 and 1440 px widths and enlarged text; the keyboard must leave the active field reachable.
- The wizard keeps the group name, asks for email only on step 5, and never asks for a password.
- Test a long member name, a three-word city and a four-digit budget; content grows vertically.
- A pre-draw member sees exactly two cards and no recipient. The production QR, copied link and WhatsApp share all open the same group.
- Keyboard navigation, visible focus, reduced motion, missing artwork and a failed copy action all behave.
