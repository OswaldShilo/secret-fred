// Moment 6 · My Santa match: docs/enhance/motion-spec.md (reveal 960 ms, celebration done 1960 ms).
// The sequence only animates parts of components/Envelope.astro; the resting states (sealed / open) are CSS on
// data-state, and every path ends in setOpen(), so a skip, an error or reduced motion lands in the same place.
import { confettiAround } from './confetti';
import { Timeline, animate, cue } from './core';

export interface EnvelopeParts {
  env: HTMLElement;
  flap: HTMLElement;
  sealWrap: HTMLElement;
  halves: HTMLElement[]; // outer spans: separate
  pieces: HTMLElement[]; // inner svgs: fall
  card: HTMLElement;
  kicker: HTMLElement;
  name: HTMLElement;
  confetti: HTMLElement;
}

export function envelopeParts(env: HTMLElement): EnvelopeParts {
  const halves = [...env.querySelectorAll<HTMLElement>('.seal-half')];
  return {
    env,
    flap: env.querySelector('[data-part="flap"]')!,
    sealWrap: env.querySelector('.env-seal')!,
    halves,
    pieces: halves.map((h) => h.querySelector('svg') as unknown as HTMLElement),
    card: env.querySelector('[data-part="card"]')!,
    kicker: env.querySelector('.card-kicker')!,
    name: env.querySelector('.card-name')!,
    confetti: env.querySelector('[data-part="confetti"]')!,
  };
}

/** Clear what the animations committed inline, so the CSS resting state for data-state takes over. */
function clearInline(p: EnvelopeParts) {
  for (const el of [p.flap, p.sealWrap, p.card, p.kicker, p.name, ...p.halves, ...p.pieces]) {
    el.style.transform = '';
    el.style.opacity = '';
    el.style.zIndex = '';
  }
}

export function setOpen(p: EnvelopeParts) {
  clearInline(p);
  p.env.dataset.state = 'open';
}
export function setSealed(p: EnvelopeParts) {
  clearInline(p);
  p.confetti.replaceChildren();
  p.env.dataset.state = 'sealed';
}

/** The reveal timeline (moment 6 table). `showDetails` runs at 960 ms. Returns the Timeline (skip()-able). */
export function revealTimeline(p: EnvelopeParts, showDetails: () => void, fredKey = 'santa'): Timeline {
  const [hl, hr] = p.halves;
  const [pl, pr] = p.pieces;
  const tl = new Timeline()
    // 0 · seal compresses 1→.91 (instant) · Fredrick holds Shh
    .at(0, () => animate(p.sealWrap, [{ transform: 'scale(1)' }, { transform: 'scale(.91)' }], 'instant'))
    // 100 · halves separate ±8 px, rotate ±12° (140, quick)
    .at(100, () =>
      Promise.all([
        animate(hl, [{ transform: 'translateX(0) rotate(0deg)' }, { transform: 'translateX(-8px) rotate(-12deg)' }], 'quick', { duration: 140 }),
        animate(hr, [{ transform: 'translateX(0) rotate(0deg)' }, { transform: 'translateX(8px) rotate(12deg)' }], 'quick', { duration: 140 }),
      ]),
    )
    // 160 · pieces fall 14 px + fade (180, quick) · flap rotateX 0→180 (240, ceremony), z-order swaps halfway
    .at(160, () =>
      Promise.all([
        animate(pl, [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(14px)', opacity: 0 }], 'quick'),
        animate(pr, [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(14px)', opacity: 0 }], 'quick'),
        animate(p.flap, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(180deg)' }], 'ceremony', { duration: 240 }),
      ]),
    )
    .at(280, () => {
      p.flap.style.zIndex = '2'; // open flap goes behind the card
    })
    // 400 · card rises 0→-120 (400, settle): far enough that the name clears the pocket
    .at(400, () => animate(p.card, [{ transform: 'translateY(0)' }, { transform: 'translateY(-120px)' }], 'settle', { duration: 400 }))
    // 560 · "You're buying a gift for" fades in (240, quick)
    .at(560, () => animate(p.kicker, [{ opacity: 0 }, { opacity: 1 }], 'quick', { duration: 240 }))
    // 700 · name translateY 8→0, scale .96→1, fade (260, settle)
    .at(700, () =>
      animate(p.name, [{ transform: 'translateY(8px) scale(.96)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], 'settle', { duration: 260 }),
    )
    // 760 · Celebrate (one-shot, returns to Idle by itself at ~1960)
    .at(760, () => cue(fredKey, 'Celebrate'))
    // 800 · gold confetti around the card edges (reduced motion: two static gold stars instead)
    .at(800, () => confettiAround(p.confetti, p.card))
    // 960 · wishlist + details appear
    .at(960, showDetails);
  return tl;
}
