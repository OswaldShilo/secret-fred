// Moment 7 · Proof it's fair (restrained): docs/enhance/motion-spec.md. The panel rises once it's on screen;
// the real hash characters are revealed left to right in small groups (a stepped clip, so the full value is in
// the DOM and copyable from the start: no scrambling), 80 ms row stagger, first 6 rows only; the proof code
// settles .98→1. The gold lock only plays when "Check my match" really succeeds. Reduced motion: no typing.
import { animate, cue, reduced } from './core';

export function proofIn(panel: HTMLElement | null, fredKey = 'home') {
  if (!panel || reduced() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      cue(fredKey, 'Think');
      setTimeout(() => cue(fredKey, 'Idle'), 1200);
      animate(panel, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], 'settle');
      animate(panel.querySelector('.proof-code'), [{ transform: 'scale(.98)' }, { transform: 'scale(1)' }], 'settle');
      [...panel.querySelectorAll<HTMLElement>('.hash-list code')].slice(0, 6).forEach((c, i) =>
        animate(c, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 'settle', {
          duration: 320,
          delay: 120 + i * 80,
          easing: 'steps(5, end)', // small groups of characters, linear in time
        }),
      );
    },
    { threshold: 0.25 },
  );
  io.observe(panel);
}

/** A verified result: gold lock .75→1 (pop), the check at +120, the text at +240. */
export function verifiedIn(out: HTMLElement) {
  animate(out.querySelector('.v-lock'), [{ transform: 'scale(.75)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 'pop', { duration: 320 });
  animate(out.querySelector('.v-check'), [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 'quick', { delay: 120 });
  animate(out.querySelector('.v-text'), [{ opacity: 0 }, { opacity: 1 }], 'quick', { delay: 240 });
}
