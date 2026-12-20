// Moment 5 · Pick names: docs/enhance/motion-spec.md. Two timelines around the API call:
// gather (0–720 ms: slips appear, converge with a 40 ms stagger, the bowl wobbles, slips drop behind the rim) and
// seal (from 720: lid, seal, "Names picked", Idle; Celebrate at 1040). If the API is slower than 720 ms the bowl
// holds there with Fredrick thinking. On failure the caller restores the controls. Reduced motion: a static bowl
// with "Picking names…", then the sealed bowl with "Names picked".
import { SLIPS } from '../../lib/bowl';
import { Timeline, animate, cue } from './core';

export function gatherTimeline(bowl: SVGSVGElement, fredKey = 'manage'): Timeline {
  const slips = [...bowl.querySelectorAll<SVGGElement>('.slip')];
  const body = bowl.querySelector('.bowl-body');
  const tl = new Timeline().at(0, () => cue(fredKey, 'Think'));
  slips.forEach((s, i) => {
    const [dx, dy, r] = SLIPS[i];
    const from = `translate(${dx}px, ${dy}px) rotate(${r}deg)`;
    tl.at(0, () => animate(s, [{ transform: `${from} scale(.9)`, opacity: 0 }, { transform: from, opacity: 1 }], 'settle', { duration: 240 }))
      .at(120 + i * 40, () => animate(s, [{ transform: from, opacity: 1 }, { transform: 'translate(0px, 0px) rotate(0deg)', opacity: 1 }], 'ceremony', { duration: 400 }))
      // 520 · the paper drops behind the rim (an inner group, so it never fights the converge on the outer one)
      .at(520, () =>
        animate(s.firstElementChild, [{ transform: 'translate(0px, 0px)', opacity: 1 }, { transform: 'translate(0px, 18px)', opacity: 0 }], 'quick', { duration: 200 }),
      );
  });
  tl.at(320, () =>
    animate(body, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(-1deg)' }, { transform: 'rotate(0deg)' }], 'settle'),
  );
  return tl;
}

export function sealTimeline(bowl: SVGSVGElement, status: HTMLElement, fredKey = 'manage'): Timeline {
  const lid = bowl.querySelector('.lid');
  const seal = bowl.querySelector('.bowl-seal');
  return new Timeline()
    .at(0, () => animate(lid, [{ transform: 'translateY(-24px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], 'settle', { duration: 180 }))
    .at(120, () => animate(seal, [{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 'pop', { duration: 200 }))
    .at(180, () => {
      status.textContent = 'Names picked';
      cue(fredKey, 'Idle');
      return animate(status, [{ opacity: 0 }, { opacity: 1 }], 'quick', { duration: 140 });
    })
    .at(320, () => {
      bowl.classList.add('sealed');
      bowl.setAttribute('aria-label', 'The names bowl, sealed');
      cue(fredKey, 'Celebrate');
    });
}
