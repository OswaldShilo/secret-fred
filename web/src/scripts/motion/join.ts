// Moment 3 · Join via code: docs/enhance/motion-spec.md.
// 3A code boxes: ONE real, labelled input sits on top of six styled boxes (screen readers and autofill see a
// normal text field). A typed character drops in (5→0, .9→1, 180 quick); a deleted one fades (100); a paste
// fills with a 45 ms stagger and Fredrick peeks. Invalid → a shake and a persistent inline error; the
// characters stay. 3B: the join envelope (980 ms) once you've joined; navigation may start at 960.
import { Timeline, animate, cue } from './core';

export function mountCodeBoxes(input: HTMLInputElement, boxes: HTMLElement, fredKey = 'hero') {
  const cells = [...boxes.querySelectorAll<HTMLElement>('.cbox')];
  let shown = '';
  const paint = (pasted: boolean) => {
    const raw = input.value;
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, cells.length);
    if (clean !== raw) input.value = clean;
    cells.forEach((c, i) => {
      const was = shown[i] ?? '';
      const now = clean[i] ?? '';
      c.classList.toggle('next', i === Math.min(clean.length, cells.length - 1));
      if (was === now) return;
      const span = c.firstElementChild as HTMLElement;
      if (now) {
        span.textContent = now;
        animate(span, [{ transform: 'translateY(5px) scale(.9)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], 'quick', {
          delay: pasted ? (i - shown.length) * 45 : 0,
        });
      } else {
        animate(span, [{ opacity: 1 }, { opacity: 0 }], 'instant').then(() => {
          if (!(input.value[i] ?? '')) span.textContent = '';
          span.style.opacity = '';
        });
      }
    });
    shown = clean;
  };
  input.addEventListener('paste', (e) => {
    // a pasted invite link works too: keep just its code
    const text = e.clipboardData?.getData('text') ?? '';
    const m = text.match(/join\/([A-Za-z0-9]{6})/);
    if (m) {
      e.preventDefault();
      input.value = m[1];
      input.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste' }));
    }
  });
  input.addEventListener('input', (e) => {
    const pasted = (e as InputEvent).inputType === 'insertFromPaste' || input.value.length - shown.length > 1;
    clearError(boxes);
    paint(pasted);
    if (pasted && input.value.length) cue(fredKey, 'Peek');
  });
  paint(false);
  return {
    /** Fill programmatically (QR scan): same stagger + Peek as a paste. */
    fill(code: string) {
      input.value = code;
      input.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste' }));
    },
  };
}

/** Invalid code: shake the boxes (240) and show an inline error that stays until the code changes. */
export function codeError(boxes: HTMLElement, err: HTMLElement, msg: string) {
  err.textContent = msg;
  err.hidden = false;
  boxes.classList.add('invalid');
  animate(boxes, [{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }], 'quick', {
    duration: 240,
  });
}
function clearError(boxes: HTMLElement) {
  boxes.classList.remove('invalid');
  const err = document.getElementById(boxes.dataset.error || '');
  if (err) err.hidden = true;
}

/** 3B · joined: the form steps back, an envelope rises and opens, your name card lands, your seat pops in,
 *  "You're in!". Resolves at 960 ms (when navigation may start); reduced motion resolves at once. */
export function joinedTimeline(stage: HTMLElement, fredKey = 'join'): Timeline {
  const q = <T extends Element>(s: string) => stage.querySelector<T & HTMLElement>(s);
  return new Timeline()
    .at(0, () => {
      cue(fredKey, 'Think');
      return animate(q('.join-form-old'), [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-8px)', opacity: 0 }], 'quick');
    })
    .at(80, () => {
      cue(fredKey, 'Peek');
      return animate(q('.join-env'), [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], 'settle');
    })
    .at(240, () => animate(q('.join-env .env-flap'), [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(180deg)' }], 'ceremony', { duration: 320 }))
    .at(400, () => {
      const f = q('.join-env .env-flap');
      if (f) f.style.zIndex = '2';
    })
    .at(480, () => animate(q('.join-env .env-card'), [{ transform: 'translateY(-32px) scale(.96)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], 'pop', { duration: 320 }))
    .at(640, () => {
      cue(fredKey, 'Celebrate');
      return animate(q('.join-seat'), [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 'pop', { duration: 320 });
    })
    .at(760, () => animate(q('.join-in'), [{ opacity: 0 }, { opacity: 1 }], 'quick'))
    .at(960, () => undefined);
}

