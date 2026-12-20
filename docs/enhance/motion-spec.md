# Secret Fredrick — Motion spec ("The Private Invitation")

Source: designed with GPT-6.3 Astra on 20 Dec 2026 against Fredrick-v2.glb. Storyboard: `docs/enhance/motion-storyboard.png` (a 1036×582 screenshot of the 3840×2160 original; frames for moments 1, 2, 5, 6).
All times are in ms, relative to each sequence's trigger. Easing names refer to the tokens below.

## Rules
- One primary moving element at a time. Everyday interactions finish within 320 ms. Longer motion only for milestones.
- Gold means confirmation, discovery or celebration. Keep decorative motion away from text being read.
- Fredrick stays calm while the user types. No continuous bouncing, no big elastic effects, no full-screen particle bursts.
- Recurring motif: the **red wax seal**. It is stamped when a group is created, returns when names are picked, and breaks when you open your match.

## Tokens
| Token | Duration | Easing | Use |
|---|---|---|---|
| instant | 100 | cubic-bezier(.20,0,0,1) | press, focus, immediate feedback |
| quick | 180 | cubic-bezier(.20,0,0,1) | hover, chips, small entrances |
| settle | 320 | cubic-bezier(.22,1,.36,1) | cards, forms, navigation |
| pop | 400 | cubic-bezier(.34,1.42,.64,1) | stamps, avatars, success |
| ceremony | 640 | cubic-bezier(.65,0,.35,1) | envelopes, shuffle, major reveals |

```css
:root{--motion-instant:100ms;--motion-quick:180ms;--motion-settle:320ms;--motion-pop:400ms;--motion-ceremony:640ms;
--ease-instant:cubic-bezier(.20,0,0,1);--ease-quick:cubic-bezier(.20,0,0,1);--ease-settle:cubic-bezier(.22,1,.36,1);
--ease-pop:cubic-bezier(.34,1.42,.64,1);--ease-ceremony:cubic-bezier(.65,0,.35,1);}
```
Distances: 2–4 px for hover and press, 6–8 px for small entrances, 12–16 px for cards and headings, 20–24 px for wizard and page transitions, 48–96 px for paper, envelopes and reveals.

## Fredrick clips (measured in the GLB)
| Clip | Native | Use | Playback |
|---|---|---|---|
| Idle | 4800 | resting | loop |
| Wave | 2400 | greeting | once |
| Walk | 1000 | moving | loop while moving |
| WalkIn | 2500 | landing entrance | once |
| Shh | 3600 | secret / pre-reveal | once or trimmed (hold a pose) |
| Peek | 1500 | discovery, new member | once |
| Think | 2000 | waiting / processing | loop while needed |
| Celebrate | 1200 | milestone | once |
| Dance | 1600 | rare, exchange complete | once |

- Crossfade 180 ms by default, 100 ms for immediate reactions. One-shots use `LoopOnce` + `clampWhenFinished`, then return to Idle.
- Priority: Celebrate/Dance > Shh > Wave/Peek > WalkIn/Walk > Think > Idle. Higher priority interrupts Idle and Think. Never play two expressive clips at once.
- One mascot canvas per page. Pause when off-screen (IntersectionObserver) or the tab is hidden. Cap DPR at 1.5–2. Static poster fallback when WebGL is unavailable.

## 1 · Landing hero (first visit, 1200 ms entrance)
| t | dur | element / properties | ease | Fredrick |
|---|---|---|---|---|
| 0 | 1200 | mascot enters from left (use clip root motion; no extra translate) | ceremony | WalkIn at ~2.08× |
| 80 | 320 | headline translateY 16→0, opacity 0→1 | settle | |
| 160 | 320 | supporting copy translateY 10→0, fade | settle | |
| 240 | 400 | join card translateY 20→0, scale .975→1, fade | settle | |
| 400 | 180 | primary CTA fade | quick | |
| 460 | 180 | secondary action fade | quick | |
| 1200 | 2400 | greeting | xfade quick | Wave |
| 3600 | — | rest | xfade quick | Idle |

Content is interactive as soon as it renders. On repeat visits, skip the walk and use a 320 ms content entrance with Fredrick already in place. Keep the poster visible until Fredrick is on-frame. **Reduced motion:** the final layout, static Idle, at most a 100 ms fade.

## 2 · Onboarding wizard
**2A step change (400):**
| t | dur | | ease |
|---|---|---|---|
| 0 | 180 | outgoing step translateX 0→-16, opacity 1→0 | quick |
| 40 | 320 | progress fill scaleX prev→next | settle |
| 80 | 320 | incoming step translateX 20→0, fade in | settle |
| 140 | 180 | new step dot scale .88→1 | pop |
| 400 | — | focus the new heading or field | |

Reverse the directions for Back. The preview card stays anchored; only its contents change.
**2B progress:** fixed track with a Pine fill, `transform:scaleX(var(--progress))`, origin left, settle. Steps 1–5 are .2/.4/.6/.8/1. A completed dot gets a gold check (180).
**2C live preview:** group name updates immediately with opacity .82→1 (100, instant). Date: translateY 4→0 + fade (180). Budget: scale .97→1 (180). Cancel the previous text animation on each keystroke; never queue. Fredrick idles, with one Peek when the first meaningful preview appears.
**2D finish, stamp (1440):**
| t | dur | | ease | Fredrick |
|---|---|---|---|---|
| pending | — | Save button loading | quick | Think |
| 0 | 180 | preview centres, scale 1→1.025 | settle | Think |
| 80 | 160 | wax stamp translateY -36→0, scale 1.45→1, fade in | ceremony | |
| 240 | 100 | card compresses to .98 | instant | Celebrate |
| 240 | 320 | gold ring scale .7→1.4, opacity .8→0 | settle | |
| 340 | 300 | card back to 1 | pop | |
| 400 | 240 | "Your invitation is ready" rises 8 px + fade | settle | |
| 640 | 180 | share controls appear | quick | |
| 1440 | 180 | rest | quick | Idle |

The stamp stays on the card. **Reduced motion:** swap straight to the finished card with stamp and message.

## 3 · Join via code / QR
**3A code boxes:** one accessible input under styled character boxes. Char in: translateY 5→0, scale .9→1, fade (180, quick). Delete: fade out (100). Paste or QR: 45 ms stagger + Peek. Pending: Think. Invalid: shake translateX 0,-4,4,-2,0 (240) + a persistent inline error, keeping the characters.
**3B success (960):**
| t | dur | | ease | Fredrick |
|---|---|---|---|---|
| 0 | 180 | code boxes fade + up 8 | quick | Think |
| 80 | 320 | envelope rises 16 + fades in | settle | Peek |
| 240 | 320 | flap rotateX 0→180 | ceremony | |
| 480 | 320 | name card translateY -32→0, scale .96→1 | pop | |
| 640 | 320 | member slot scale .8→1 | pop | Celebrate |
| 760 | 180 | "You're in!" fades in | quick | |
| 1840 | 180 | rest | quick | Idle |

Navigation can start at 960. **Reduced motion:** fill all characters and show the joined state on confirmation.

## 4 · Who's in
Initial: centre fades in (320). Avatars scale .78→1, translateY 8→0, fade (320, pop) with 55 ms stagger, capped at 8 animated; the rest appear together. Labels fade (180).
New member live: existing seats reposition with FLIP (320, settle). New avatar scale .65→1 (400, pop). Gold halo scale .8→1.45, opacity .8→0 (480). Label (180). Count updates (320). Fredrick plays Peek, then Idle at 1500. Batch updates within 250 ms with a 60 ms stagger, one Wave per batch, at most one greeting per 6 s.
Leave: avatar 1→.85 + fade (180), reflow (320). **Reduced motion:** insert in place with a static gold outline for 1200 ms.

## 5 · Pick names (host, ≥1040)
| t | dur | | ease | Fredrick |
|---|---|---|---|---|
| 0 | 180 | button pending | quick | Think |
| 0 | 240 | 6 blank folded slips appear above the bowl | settle | |
| 120 | 400 each | slips converge (translate + rotate), 40 ms stagger | ceremony | |
| 320 | 320 | bowl wobble rotate 0,-3,3,-1,0deg | settle | |
| 520 | 200 | slips vanish behind the bowl rim | quick | |
| 720 | 180 | lid translateY -24→0 | settle | |
| 840 | 200 | seal scale 1.35→1, fade in | pop | |
| 900 | 140 | status crossfades to "Names picked" | quick | Idle |
| 1040 | 1200 | optional reaction | xfade | Celebrate |

Slip start offsets (x, y, rot): (-96,-64,-18°), (-54,-94,12°), (-16,-72,-8°), (28,-104,22°), (68,-76,-14°), (96,-54,16°).
If the API hasn't answered by 720, hold the open bowl with Think and continue only on success. On failure, restore the controls and show the error. **Privacy:** blank decorative slips only. No names and no assignment data in the host's DOM. Animation timing is independent of the real draw. **Reduced motion:** static bowl + "Picking names…", then sealed bowl + "Names picked".

## 6 · My Santa match (signature moment; reveal 960, celebration done 1960)
Resting state: Pine background, Snow Cream envelope, Santa Red wax seal with a gold star or Fredrick monogram, Fredrick beside it in a Shh pose, caption "A little secret, just for you.", CTA "Reveal my match". Hover: envelope up 3 px (180), seal scale 1.04.
| t | dur | | ease | Fredrick |
|---|---|---|---|---|
| 0 | 100 | seal compresses 1→.91 | instant | Shh (held pose) |
| 100 | 140 | seal halves separate ±8 px, rotate ±12° | quick | |
| 160 | 180 | seal pieces fall 14 px + fade | quick | |
| 160 | 240 | flap rotateX 0→180 (swap z-order halfway) | ceremony | |
| 400 | 400 | card translateY 0→-96 | settle | |
| 560 | 240 | "You're buying a gift for" fades in | quick | |
| 700 | 260 | name translateY 8→0, scale .96→1, fade | settle | |
| 760 | 1200 | celebrate | xfade | Celebrate |
| 800 | 640 | gold confetti | settle | |
| 960 | 320 | wishlist + details appear | settle | |
| 1960 | 180 | rest | quick | Idle |

Layers (z): back 1, open flap 2, card 3, front pocket 4, closed flap 5, seal halves 6 (pre-split SVG, animate transforms only), confetti 7 (`pointer-events:none`).
```css
.envelope{position:relative;perspective:900px;isolation:isolate}
.envelope-flap{transform-origin:center top;transform-style:preserve-3d;backface-visibility:hidden}
.confetti-layer{position:absolute;inset:0;pointer-events:none}
```
Confetti: 16–20 particles, 70% gold / 20% cream / 10% red, 3–6 × 6–12 px, x ±60–140, up 30–70 then down 60–120, rotation 120–360°, life 500–760, stagger 0–120. Three-keyframe WAAPI animation. Keep particles around the card edges so the name stays readable.
Behaviour: starts only on an explicit click, tap or key. Fetch the authorised match first and hold the sealed state while loading. No double plays. If already revealed, show the open envelope. Add a "Hide my match" toggle for shared screens. **Reduced motion:** a 100 ms crossfade to the open envelope; no crack, rotation, confetti or mascot motion.

## 7 · Proof it's fair (restrained)
Panel rises 12 + fades (320, Think). Real hash characters appear in small groups over 320 per row (linear), with 80 ms row stagger, first 6 rows animated and the rest shown directly. The root code container scales .98→1 (320). Only when verification logic reports success: gold lock .75→1 (320, pop), check +120 (180), result text +240 (180). No random scrambling, and the full value can be copied immediately. **Reduced motion:** full values and the real result, no typing.

## 8 · Everyday
- **Buttons:** hover translateY -2 (180), press scale .975 (100), release (180, settle), focus ring 3 px Pine offset 4, loading label crossfade (180), success check .8→1 (pop). Hover only on `(hover:hover) and (pointer:fine)`.
- **Toasts:** bottom-right with 24 px margin. Enter translateY 12→0 + fade (320); icon .8→1 at +80 (180, pop); hold 4000 (paused on hover or focus); exit translateY 6 + fade (180); stack reflow with FLIP (320). Errors stay until resolved. `role="status"`. Fredrick doesn't react.
- **Chips:** hover overlay (180), select scale .96→1 (pop), check .7→1 (180), deselect (100), remove 1→.9 + fade (180), reflow FLIP (320).
- **Empty states:** no groups → Wave once; waiting → Idle; no wishlist → Peek once; draw pending → Think. Copy rises 8 + fades (320), then the button at +80.
- **Page transitions:** Astro View Transitions where supported. Old page fade + up 6 (180), new page up 12→0 + fade from 100 (320), secondary controls at 180. The top bar, sidebar and mascot canvas stay put. Never replay the landing entrance.
- **Skeletons:** appear after 150 ms; pulse opacity .45↔.75 over 1400 with cubic-bezier(.45,0,.55,1), max 3 cycles, then hold; 180 crossfade to content; reserve the final dimensions (no layout shift).

## Reduced motion (global)
Tokens drop to 0 ms. `[data-motion]` animations and transitions are turned off. Confetti and particles are hidden, replaced by static gold stars. No hover transforms. Listen for preference changes mid-session and jump to final states. Every meaningful outcome still shows.

## Architecture + budget
```
web/src/styles/motion-tokens.css · micro-interactions.css · reduced-motion.css
web/src/scripts/motion/core.js (animate helper) · landing.js · wizard.js · join.js · members.js · draw.js · reveal.js · verification.js · confetti.js
web/src/components/Envelope.astro · WaxSeal.astro · DrawBowl.astro (+ existing Fredrick3D, Toasts)
```
CSS transitions for hover, focus and chips; CSS keyframes for skeletons; WAAPI for sequences; three.js AnimationMixer for Fredrick; SVG for the seal, paper and bowl. **No GSAP or other motion libraries.** Motion JS under 12 KB gzip. Max 20 confetti particles. One mascot canvas. 60 fps. Transform and opacity only, with no animated layout, big shadows or blur. Set `will-change` just before and clear it after. Never block an action on an animation finishing. One accessible announcement per result.

```js
export const motion={instant:{duration:100,easing:"cubic-bezier(.2,0,0,1)"},quick:{duration:180,easing:"cubic-bezier(.2,0,0,1)"},
settle:{duration:320,easing:"cubic-bezier(.22,1,.36,1)"},pop:{duration:400,easing:"cubic-bezier(.34,1.42,.64,1)"},
ceremony:{duration:640,easing:"cubic-bezier(.65,0,.35,1)"}};
export const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
const active=new Map();
export function animate(el,frames,token="settle",opts={}){active.get(el)?.cancel();
 if(reducedMotion.matches){Object.assign(el.style,frames.at(-1));return Promise.resolve();}
 const a=el.animate(frames,{...motion[token],fill:"both",...opts});active.set(el,a);
 return a.finished.then(()=>{if(active.get(el)!==a)return;a.commitStyles();a.cancel();active.delete(el);})
  .catch(e=>{if(e.name!=="AbortError")throw e;});}
reducedMotion.addEventListener("change",e=>{if(e.matches)for(const a of active.values())a.finish();});
```

## Priority if time is short
1. Wax seal crack + match reveal (moment 6)
2. Invitation stamp at the end of onboarding (2D)
3. Names into the bowl (moment 5)
Then tokens + everyday micro-interactions, then moments 1, 3, 4, 7.
