// Moment 4 · Who's in: docs/enhance/motion-spec.md. First paint: avatars pop in with a 55 ms stagger (first 8,
// the rest together). Live updates: existing seats glide to their new place (FLIP, 320 settle), a new avatar
// pops in (.65→1, 400 pop) with a gold halo, Fredrick peeks (at most one greeting per 6 s). Reduced motion:
// the new seat gets a static gold outline for 1200 ms.
import { animate, cue, reduced } from './core';

const KEY = '[data-sub]';
let lastGreet = 0;

/** Entrance for a freshly rendered list. */
export function seatsIn(list: Element | null) {
  if (!list || reduced()) return;
  [...list.querySelectorAll<HTMLElement>(KEY)].forEach((li, i) => {
    const delay = i < 8 ? i * 55 : 8 * 55;
    animate(li, [{ transform: 'translateY(8px) scale(.78)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], 'pop', { duration: 320, delay });
  });
}

/** Replace `host`'s HTML and animate the list inside it (`listSel`) from the old seats to the new ones. */
export function replaceWithFlip(host: HTMLElement, html: string, listSel: string, fredKey = 'home') {
  const before = new Map<string, DOMRect>();
  host.querySelectorAll<HTMLElement>(`${listSel} ${KEY}`).forEach((li) => before.set(li.dataset.sub!, li.getBoundingClientRect()));
  host.innerHTML = html;
  const seats = [...host.querySelectorAll<HTMLElement>(`${listSel} ${KEY}`)];
  const added = seats.filter((li) => !before.has(li.dataset.sub!));
  if (reduced()) {
    added.forEach((li) => {
      li.classList.add('seat-new');
      setTimeout(() => li.classList.remove('seat-new'), 1200);
    });
  } else {
    for (const li of seats) {
      const was = before.get(li.dataset.sub!);
      if (!was) continue;
      const now = li.getBoundingClientRect();
      const dx = was.left - now.left;
      const dy = was.top - now.top;
      if (dx || dy) animate(li, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], 'settle');
    }
    added.forEach((li, i) => {
      animate(li, [{ transform: 'scale(.65)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 'pop', { delay: i * 60 });
      const halo = document.createElement('span');
      halo.className = 'seat-halo';
      halo.setAttribute('aria-hidden', 'true');
      li.appendChild(halo);
      animate(halo, [{ transform: 'scale(.8)', opacity: 0.8 }, { transform: 'scale(1.45)', opacity: 0 }], 'settle', { duration: 480, delay: i * 60 }).then(() => halo.remove());
    });
  }
  if (added.length && Date.now() - lastGreet > 6000) {
    lastGreet = Date.now();
    cue(fredKey, 'Peek'); // one-shot, back to Idle by itself
  }
  return added.length;
}
