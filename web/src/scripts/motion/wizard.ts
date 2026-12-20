// Moment 2 · Start a group: docs/enhance/motion-spec.md 2A (step change), 2B (progress rail), 2C (live preview)
// and 2D (the invitation stamp). The wizard works without any of this: every function swaps content first and
// animates afterwards, so a skip, an error or reduced motion just shows the new state.
import { Timeline, animate, cue, reduced } from './core';

/** 2A · step change (400 ms). `swap()` replaces the step's content; we animate a ghost of the old content out
 *  (translateX 0→-16 + fade, 180 quick) and the new content in at 80 ms (translateX 20→0 + fade, 320 settle).
 *  Back reverses the direction. Focus moves at 400 ms (`focus()`), or straight away with reduced motion. */
export function stepChange(body: HTMLElement, swap: () => void, dir: 1 | -1, focus: () => void) {
  body.querySelector('.wiz-ghost')?.remove();
  if (reduced()) {
    swap();
    focus();
    return;
  }
  const ghost = document.createElement('div');
  ghost.className = 'wiz-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  ghost.innerHTML = body.innerHTML;
  ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  ghost.querySelectorAll('[name]').forEach((el) => el.removeAttribute('name')); // never shares a radio group
  swap();
  const fresh = document.createElement('div');
  fresh.className = 'wiz-in';
  while (body.firstChild) fresh.appendChild(body.firstChild);
  body.append(fresh, ghost);
  animate(ghost, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-16 * dir}px)`, opacity: 0 }], 'quick').then(() => ghost.remove());
  fresh.style.opacity = '0';
  // The wrapper stays (the next swap replaces it): unwrapping would move a focused input and drop its focus.
  animate(fresh, [{ transform: `translateX(${20 * dir}px)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], 'settle', { delay: 80 }).then(() => {
    fresh.style.transform = '';
    fresh.style.opacity = '';
  });
  setTimeout(focus, 400);
}

/** 2B · the rail: a Pine fill scaleX(--progress) (CSS transition, settle, 40 ms delay) and the new dot popping
 *  .88→1 at 140 ms (180, pop). A completed step's dot turns gold with a check. */
export function railTo(rail: HTMLElement, step: number, total: number, labels: string[]) {
  const fill = rail.querySelector<HTMLElement>('.wiz-fill');
  const dots = rail.querySelector<HTMLElement>('.wiz-dots');
  if (!fill || !dots) {
    rail.innerHTML = `<div class="wiz-track" aria-hidden="true"><div class="wiz-fill"></div></div><ol class="wiz-dots" aria-label="Steps"></ol>`;
    return railTo(rail, step, total, labels);
  }
  const prev = Number(rail.dataset.step || 0);
  rail.dataset.step = String(step);
  rail.style.setProperty('--progress', String(Math.min(1, step / total)));
  dots.innerHTML = labels
    .slice(0, total)
    .map((l, i) => {
      const n = i + 1;
      const cls = n < step ? 'done' : '';
      return `<li class="${cls}" ${n === step ? 'aria-current="step"' : ''}><span class="dot" aria-hidden="true">${n < step ? '✓' : n}</span><span class="lbl">${l}</span></li>`;
    })
    .join('');
  if (prev && prev !== step) {
    const cur = dots.children[step - 1]?.querySelector('.dot');
    animate(cur, [{ transform: 'scale(.88)' }, { transform: 'scale(1)' }], 'pop', { duration: 180, delay: 140 });
    if (step > prev) {
      const check = dots.children[prev - 1]?.querySelector('.dot');
      animate(check, [{ transform: 'scale(.7)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], 'quick');
    }
  }
}

/** 2C · live preview: tiny confirmations, cancelled and restarted on every keystroke (animate() cancels). */
export const previewPulse = {
  name: (el: Element | null) => animate(el, [{ opacity: 0.82 }, { opacity: 1 }], 'instant'),
  date: (el: Element | null) => animate(el, [{ transform: 'translateY(4px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], 'quick'),
  budget: (el: Element | null) => animate(el, [{ transform: 'scale(.97)' }, { transform: 'scale(1)' }], 'quick'),
};

/** 2D · the invitation stamp (1440 ms). The seal lands on the preview card and stays; Celebrate at 240. */
export function stampTimeline(card: HTMLElement, ready: HTMLElement, share: HTMLElement, fredKey = 'wizard'): Timeline {
  const seal = card.querySelector<HTMLElement>('.stamp-seal')!;
  const ring = card.querySelector<HTMLElement>('.stamp-ring')!;
  return new Timeline()
    .at(0, () => animate(card, [{ transform: 'scale(1)' }, { transform: 'scale(1.025)' }], 'settle', { duration: 180 }))
    .at(80, () =>
      animate(seal, [{ transform: 'translateY(-36px) scale(1.45)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], 'ceremony', { duration: 160 }),
    )
    .at(240, () => {
      card.classList.add('stamped');
      cue(fredKey, 'Celebrate');
      animate(card, [{ transform: 'scale(1.025)' }, { transform: 'scale(.98)' }], 'instant');
      return animate(ring, [{ transform: 'scale(.7)', opacity: 0.8 }, { transform: 'scale(1.4)', opacity: 0 }], 'settle');
    })
    .at(340, () => animate(card, [{ transform: 'scale(.98)' }, { transform: 'scale(1)' }], 'pop', { duration: 300 }))
    .at(400, () => {
      ready.hidden = false;
      return animate(ready, [{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], 'settle', { duration: 240 });
    })
    .at(640, () => {
      share.hidden = false;
      return animate(share, [{ opacity: 0 }, { opacity: 1 }], 'quick');
    });
}
