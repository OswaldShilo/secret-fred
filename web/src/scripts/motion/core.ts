// Motion core: docs/enhance/motion-spec.md, "Architecture + budget". The spec's animate() helper (WAAPI, one
// running animation per element, commitStyles on finish, reduced motion = jump to the last frame), plus:
// - Timeline: schedules a sequence by offsets (ms) and can be skipped to its final state at any moment;
// - setBusy(): a button's loading label crossfade; never blocks the page;
// - cue(): Fredrick clip cues through the clip controller in public/fredrick/fred3d.js.
// No animation library: Web Animations API + CSS only.

type Token = 'instant' | 'quick' | 'settle' | 'pop' | 'ceremony';
type Frame = Keyframe & Partial<Record<'transform' | 'opacity', string | number>>;

export const motion: Record<Token, { duration: number; easing: string }> = {
  instant: { duration: 100, easing: 'cubic-bezier(.2,0,0,1)' },
  quick: { duration: 180, easing: 'cubic-bezier(.2,0,0,1)' },
  settle: { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' },
  pop: { duration: 400, easing: 'cubic-bezier(.34,1.42,.64,1)' },
  ceremony: { duration: 640, easing: 'cubic-bezier(.65,0,.35,1)' },
};

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let forced = false;
try {
  forced = localStorage.getItem('sf-motion') === 'reduce'; // testing override (no OS setting needed)
} catch {
  /* storage blocked */
}
/** True when motion should be skipped: the OS setting or the testing override. */
export const reduced = () => reducedMotion.matches || forced;
const syncClass = () => document.documentElement.classList.toggle('reduce-motion', reduced());
syncClass();

const active = new Map<Element, Animation>();
let instant = 0; // > 0 while a timeline is being skipped: every animate() jumps to its final frame

/** Animate `el` through `frames` with a motion token. Cancels the element's previous animation (never queues).
 *  Reduced motion or a skip: applies the last frame and resolves at once. Never rejects on cancel. */
export function animate(el: Element | null | undefined, frames: Frame[], token: Token = 'settle', opts: KeyframeAnimationOptions = {}): Promise<void> {
  if (!el) return Promise.resolve();
  active.get(el)?.cancel();
  const last = frames[frames.length - 1] as Record<string, string>;
  if (reduced() || instant) {
    Object.assign((el as HTMLElement).style, last);
    return Promise.resolve();
  }
  const h = el as HTMLElement;
  h.style.willChange = 'transform, opacity';
  const a = el.animate(frames, { ...motion[token], fill: 'both', ...opts });
  active.set(el, a);
  return a.finished
    .then(() => {
      if (active.get(el) !== a) return;
      try {
        a.commitStyles();
      } catch {
        Object.assign(h.style, last); // element left the DOM: keep the final state anyway
      }
      a.cancel();
      active.delete(el);
      h.style.willChange = '';
    })
    .catch((e) => {
      if (e?.name !== 'AbortError') throw e;
    });
}

/** Jump every running animation to its end (used by skip and when reduced motion turns on mid-session). */
export function finishAll() {
  for (const a of [...active.values()]) {
    try {
      a.finish();
    } catch {
      /* already done */
    }
  }
}

reducedMotion.addEventListener('change', (e) => {
  syncClass();
  if (e.matches) finishAll();
});

/** A sequence of steps at offsets (ms from the trigger). play() resolves when every step's promise settles;
 *  skip() runs the remaining steps instantly (final states) and finishes running animations. */
export class Timeline {
  private steps: { t: number; run: () => unknown }[] = [];
  private timers: number[] = [];
  private pending: Promise<unknown>[] = [];
  private done = false;
  at(t: number, run: () => unknown) {
    this.steps.push({ t, run });
    return this;
  }
  play(): Promise<void> {
    this.steps.sort((a, b) => a.t - b.t);
    if (reduced()) {
      this.skip();
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const remaining = new Set(this.steps);
      const settle = () => Promise.allSettled(this.pending).then(() => resolve());
      if (!remaining.size) return settle();
      for (const s of this.steps)
        this.timers.push(
          window.setTimeout(() => {
            remaining.delete(s);
            this.pending.push(Promise.resolve().then(s.run).catch(() => {}));
            if (!remaining.size) settle();
          }, s.t),
        );
      this.resolveSkip = () => {
        for (const s of remaining) this.pending.push(Promise.resolve(s.run()).catch(() => {}));
        remaining.clear();
        settle();
      };
    });
  }
  private resolveSkip: (() => void) | null = null;
  /** Jump to the end: remaining steps run with instant animations; running animations finish. */
  skip() {
    if (this.done) return;
    this.done = true;
    this.timers.forEach(clearTimeout);
    instant++;
    try {
      finishAll();
      if (this.resolveSkip) this.resolveSkip();
      else for (const s of this.steps) s.run();
      finishAll();
    } finally {
      instant--;
    }
  }
}

/** Fredrick clip cue (priority, crossfade, hold: see public/fredrick/fred3d.js). Safe before 3D has loaded. */
export function cue(key: string, clip: string, opts: { fade?: number; hold?: number; force?: boolean } = {}) {
  const el = document.querySelector<HTMLElement>(`.fred3d[data-key="${key}"]`);
  if (el) el.dataset.anim = clip;
  (window as unknown as { SF3D?: { play(k: string, c: string, o?: object): void } }).SF3D?.play(key, clip, opts);
}

/** Put a button into (or out of) its loading state: the label crossfades, aria-busy is set, it is disabled so
 *  the action can't run twice. Returns a function that restores the original label. */
export function setBusy(btn: HTMLButtonElement | null, label: string): () => void {
  if (!btn) return () => {};
  const original = btn.innerHTML;
  btn.setAttribute('aria-busy', 'true');
  btn.disabled = true;
  const swap = (html: string) => {
    btn.innerHTML = `<span class="btn-label">${html}</span>`;
    animate(btn.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], 'quick');
  };
  swap(label);
  return () => {
    btn.removeAttribute('aria-busy');
    btn.disabled = false;
    swap(original);
  };
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));
