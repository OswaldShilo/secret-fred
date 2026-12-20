// Ported from reference/index.html: icons, toast(), confetti(), snow(), sparkle(), ringSVG(), helpers.
export const RM = typeof window !== 'undefined' && !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const esc = (s: unknown) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const AV = ['#FBE4E5', '#E3F3E8', '#FDF0D5', '#E6EEF8', '#F3E6F5', '#E8F1EC'];
export const AV_INK = ['#A9262E', '#2E7D4F', '#8A5A00', '#2F5D8A', '#7A3E87', '#1F4D3A'];
/** Stable avatar colour per member (the prototype used the numeric part of m1, m2...). */
export const avIndex = (key: string) => {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % AV.length;
};
export function avatar(m: { sub: string; name: string }) {
  const i = avIndex(m.sub);
  return `<span class="avatar" style="background:${AV[i]};color:${AV_INK[i]}" aria-hidden="true">${esc(m.name[0] || '?')}</span>`;
}
export function listNames(n: string[]) {
  if (n.length <= 1) return n.join('');
  return n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
}
export function ago(t: number) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return m + ' min ago';
  return Math.round(m / 60) + ' h ago';
}

export const ICON = {
  camera:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
  qr:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h3v3"/></svg>',
  whatsapp:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.3-1.8-1-.9.8a4 4 0 0 1-2.5-2.5l.8-.9-1-1.8z" fill="currentColor" stroke="none"/></svg>',
  copy:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  arrow:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  check:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
  info:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 8v.01M12 11v6"/></svg>',
  home:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  heart:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  gift:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="9" width="18" height="12" rx="1.5"/><path d="M2 9h20M12 9v12M12 9c-1.5-4-6-4-5.5-1S12 9 12 9zm0 0c1.5-4 6-4 5.5-1S12 9 12 9z"/></svg>',
  users:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/></svg>',
  shield:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L15.5 10"/></svg>',
  shuffle:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  x:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  trash:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  link:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  lock:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  ban:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>',
  plus:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  star:'<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 6.9H22l-6 4.5 2.3 7.1L12 16l-6.3 4.5L8 13.4 2 8.9h7.6z" fill="#F2B33D"/></svg>'
};

/** Toasts (docs/enhance/motion-spec.md section 8): bottom-right, role="status", enter 12 px + fade (CSS),
 *  hold 4000 ms (paused while hovered or focused), exit 6 px + fade (180 ms), the stack reflows with FLIP (320).
 *  `error: true` persists (with a close button) until dismissed or until the next success toast. */
export function toast(msg: string, icon?: string, opts: { error?: boolean } = {}) {
  const host = document.getElementById('toasts');
  if (!host) return;
  if (!opts.error) host.querySelectorAll<HTMLElement>('.toast-error').forEach((e) => dismissToast(e)); // resolved
  const t = document.createElement('div');
  t.className = opts.error ? 'toast toast-error' : 'toast';
  t.setAttribute('role', opts.error ? 'alert' : 'status');
  const face = '<img src="/brand/fredrick-face.svg" width="22" height="22" alt="">';
  t.innerHTML = `<span class="dot${icon ? '' : ' face'}">${icon || face}</span><span>${msg}</span>${opts.error ? `<button type="button" class="toast-close" aria-label="Dismiss">${ICON.x}</button>` : ''}`;
  host.appendChild(t);
  if (opts.error) {
    t.querySelector('button')!.addEventListener('click', () => dismissToast(t));
    return;
  }
  let left = 4000;
  let since = Date.now();
  let timer = setTimeout(() => dismissToast(t), left);
  const pause = () => {
    clearTimeout(timer);
    left -= Date.now() - since;
  };
  const resume = () => {
    since = Date.now();
    clearTimeout(timer);
    timer = setTimeout(() => dismissToast(t), Math.max(800, left));
  };
  t.addEventListener('mouseenter', pause);
  t.addEventListener('mouseleave', resume);
  t.addEventListener('focusin', pause);
  t.addEventListener('focusout', resume);
}
export const toastError = (msg: string) => toast(msg, ICON.info, { error: true });

/** Exit (6 px + fade, 180 ms), then remove and let the rest of the stack glide into place (FLIP, 320 ms). */
export function dismissToast(t: HTMLElement) {
  if (t.classList.contains('out')) return;
  t.classList.add('out');
  setTimeout(() => {
    const host = t.parentElement;
    if (!host) return;
    const rest = [...host.children].filter((c) => c !== t) as HTMLElement[];
    const before = rest.map((c) => c.getBoundingClientRect().top);
    t.remove();
    if (RM || !('animate' in Element.prototype)) return;
    rest.forEach((c, i) => {
      const dy = before[i] - c.getBoundingClientRect().top;
      if (dy) c.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
    });
  }, RM ? 0 : 180);
}
/**
 * A modal yes/no question on a native <dialog>: Esc or "Cancel" says no, focus starts on Cancel (the safe
 * choice). Resolves true only when the confirm button is pressed. `title`/`body` are plain text.
 */
export function confirmDialog(o: { title: string; body: string; confirm: string; cancel?: string }): Promise<boolean> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sf-dialog';
    d.setAttribute('aria-labelledby', 'sfDialogT');
    d.innerHTML = `<h2 id="sfDialogT">${esc(o.title)}</h2><p>${esc(o.body)}</p><div class="sf-dialog-actions"><button type="button" class="btn btn-ghost btn-sm" data-answer="no" autofocus>${esc(o.cancel ?? 'Cancel')}</button><button type="button" class="btn btn-red btn-sm" data-answer="yes">${esc(o.confirm)}</button></div>`;
    d.addEventListener('close', () => {
      resolve(d.returnValue === 'yes'); // Esc closes with returnValue '' → no
      d.remove();
    });
    // Plain buttons, not <form method="dialog">: pages with a document-wide submit handler that calls
    // preventDefault() (Manage group) would stop a form from closing the dialog.
    d.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-answer]');
      if (b) d.close(b.dataset.answer);
      else if (e.target === d) d.close('no'); // a click on the backdrop (outside the box) cancels too
    });
    document.body.appendChild(d);
    d.showModal();
  });
}

/**
 * A toast with an Undo button. Resolves true if Undo was pressed within `ms`, false when time ran out.
 * The caller does the irreversible thing only after it resolves false.
 */
export function toastUndo(msg: string, ms = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.getElementById('toasts');
    if (!host) return resolve(false);
    const t = document.createElement('div');
    t.className = 'toast toast-undo';
    t.setAttribute('role', 'status');
    t.innerHTML = `<span class="dot">${ICON.info}</span><span>${msg}</span><button type="button" class="toast-btn">Undo</button><span class="toast-timer" style="animation-duration:${ms}ms" aria-hidden="true"></span>`;
    host.appendChild(t);
    let done = false;
    const finish = (undone: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      dismissToast(t);
      resolve(undone);
    };
    const timer = setTimeout(() => finish(false), ms);
    t.querySelector('button')!.addEventListener('click', () => finish(true));
  });
}

export function confetti() {
  if (RM) return;
  const cols = ['#F2B33D', '#C8323A', '#FFF8EF', '#1F6B4F'];
  for (let i = 0; i < 36; i++) {
    const c = document.createElement('span');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = cols[i % 4];
    c.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
    c.style.animationDelay = Math.random() * 0.4 + 's';
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3600);
  }
}

export const snow = (w: number, h: number, n: number) =>
  `<svg class="snow" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><g fill="#FFF8EF" opacity=".16">${Array.from({ length: n }, (_, i) => `<circle cx="${(i * 97) % w}" cy="${(i * 61 + 30) % h}" r="${2 + (i % 3)}"/>`).join('')}</g></svg>`;
export const sparkle = (x: string, y: string, s: number, d: number) =>
  `<svg class="sparkle" style="left:${x};top:${y};animation-delay:${d}s" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" fill="#F2B33D"/></svg>`;

/** The ornament ring: the draw without names. Takes cycle lengths (the API never sends pairs). */
export function ringSVG(cycleLengths: number[]) {
  const big = cycleLengths.length === 1;
  const R = big ? 84 : 46,
    sz = big ? 220 : 130;
  return `<div class="ring-wrap">${cycleLengths
    .map((n) => {
      const cx = sz / 2,
        cy = sz / 2,
        len = Math.round(2 * Math.PI * R);
      const orn = Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / n,
          x = cx + R * Math.cos(a),
          y = cy + R * Math.sin(a);
        return `<g class="orn" style="animation-delay:${i * 70}ms;transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px"><rect x="${(x - 3.5).toFixed(1)}" y="${(y - 15).toFixed(1)}" width="7" height="5" rx="1" fill="#C98A1E"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? 11 : 8}" fill="#F2B33D"/><circle cx="${(x - 3).toFixed(1)}" cy="${(y - 3).toFixed(1)}" r="${big ? 3.5 : 2.5}" fill="#fff" opacity=".55"/></g>`;
      }).join('');
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" role="img" aria-label="Everyone matched in a circle of ${n}, names hidden"><circle cx="${cx}" cy="${cy}" r="${R + 14}" fill="#F2B33D" opacity=".08"/><circle class="ring-loop" style="--len:${len}" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#F2B33D" stroke-width="2.5" stroke-dasharray="${len}" transform="rotate(-90 ${cx} ${cy})"/>${orn}</svg>`;
    })
    .join('')}</div>${cycleLengths.length > 1 ? `<p style="font-size:13px;opacity:.8;text-align:center">Everyone is matched in ${cycleLengths.length} smaller circles, because of the don't-pair rules.</p>` : ''}`;
}

/** Re-attach 3D Fredrick to any .fred3d placeholders that were just rendered. */
export function hydrate3D() {
  const w = window as unknown as { SF3D?: { hydrate(): void }; __sf3dPending?: boolean };
  if (w.SF3D) w.SF3D.hydrate();
  else w.__sf3dPending = true;
}

/** Switch the clip on a 3D Fredrick slot (crossfades; one-shot clips settle into Idle). */
export function play3D(key: string, clip: string) {
  const el = document.querySelector<HTMLElement>(`.fred3d[data-key="${key}"]`);
  if (el) el.dataset.anim = clip;
  (window as unknown as { SF3D?: { play(k: string, c: string): void } }).SF3D?.play(key, clip);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, RM ? 0 : ms));
