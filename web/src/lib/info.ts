// The ⓘ button + popover. A real <button> with aria-expanded/aria-controls; the popover is a non-modal
// dialog that takes focus when it opens, and closes on Esc, on its close button, or on a click outside
// (focus goes back to the ⓘ button). One set of document listeners serves every popover on the page.
import { ICON, esc } from './ui';

const INFO_SVG =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.01"/></svg>';

export function infoHTML(id: string, label: string, title: string, steps: string[]) {
  return `<span class="info-wrap"><button class="info-btn" type="button" data-info="${id}" aria-expanded="false" aria-controls="${id}" aria-label="${esc(label)}">${INFO_SVG}</button><div class="info-pop" id="${id}" role="dialog" aria-labelledby="${id}-t" tabindex="-1" hidden><div class="info-head"><b id="${id}-t">${esc(title)}</b><button class="icon-btn info-close" type="button" aria-label="Close">${ICON.x}</button></div><ol>${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div></span>`;
}

function close(pop: HTMLElement, refocus: boolean) {
  pop.hidden = true;
  const btn = document.querySelector<HTMLButtonElement>(`[data-info="${pop.id}"]`);
  btn?.setAttribute('aria-expanded', 'false');
  if (refocus) btn?.focus();
}
const openPops = () => [...document.querySelectorAll<HTMLElement>('.info-pop:not([hidden])')];

let mounted = false;
export function mountInfo() {
  if (mounted) return;
  mounted = true;
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const btn = t.closest<HTMLButtonElement>('[data-info]');
    if (btn) {
      const pop = document.getElementById(btn.dataset.info!)!;
      const opening = pop.hidden;
      openPops().forEach((p) => close(p, false));
      if (opening) {
        pop.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        pop.focus();
      }
      return;
    }
    if (t.closest('.info-close')) {
      const pop = t.closest<HTMLElement>('.info-pop');
      if (pop) close(pop, true);
      return;
    }
    for (const p of openPops()) if (!p.contains(t)) close(p, false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const pops = openPops();
    if (!pops.length) return;
    e.stopPropagation();
    pops.forEach((p) => close(p, true));
  });
}
