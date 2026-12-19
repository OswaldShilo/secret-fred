# Fredrick v2 (3D)

Made by ChatGPT 6.3 Astra in the "Gupt Santa Dashboard Mockup" chat, from the original `Fredrick.glb`. Both GLBs pass glTF validation with zero errors and warnings. All nine clips were checked in Blender against their exported keyframes. The four original clips are unchanged.

## Files (downloaded from that chat)
Only `Fredrick-v2.glb` ships, in `web/public/fredrick/`. The other files and the original `Fredrick.glb` are in `reference/fredrick-assets/`, so they stay out of the deployed site.

| File | What it is |
|---|---|
| `Fredrick-v2.glb` | Fredrick with **round gold-rimmed glasses** (node `Glasses`, attached to `Head` so they follow every tilt) |
| `Fredrick-v2-noglasses.glb` | The same model and clips, without glasses |
| `Fredrick-v2.html` | Offline viewer: gold-glasses toggle, animation picker, timeline scrubbing, speed, pause and replay, 360° rotation, transparent PNG export, desktop and mobile |

## Model facts
- Origin at the centre between his feet, **+Y up, facing +Z**, same units as v1. No external textures (materials and vertex colours, like v1). Under 3 MB each.
- Materials of note: `Knit`, `Velvet`, `Fleece`, `Cloud` (the app's fabric shader targets these), plus the new metallic gold frame (`#D4A63A`, metalness 1, roughness 0.3) and clear, faintly warm lenses.

## Clips
| Clip | Length | Loops | Notes |
|---|---|---|---|
| Dance | 1.6 s | Yes | Original. Celebration or replay only, never during the private reveal. |
| Wave | 2.4 s | Yes | Original. Joined confirmation. |
| Shh | 3.6 s | Yes | Original. Privacy cue (email step, wishlist). |
| Idle | 4.8 s | Yes | Original. Resting state. |
| **Walk** | 1.0 s | Yes | New. **In-place** cycle: move the parent in three.js. |
| **WalkIn** | 2.5 s | No | New. **8.4 units of root motion** from off-screen left to centre, ends with a small wave. |
| **Peek** | 1.5 s | No | New. Leans in from the side as if peeking around a card. |
| **Celebrate** | 1.2 s | No | New. Small jump, both arms up. First reveal. |
| **Think** | 2.0 s | Yes | New. Mitten on chin, head tilt. Impossible-draw explanation. |

## three.js snippet (from Astra)
```js
const glasses = fredrick.getObjectByName("Glasses");
glasses.visible = false; // hide the spectacles
```
