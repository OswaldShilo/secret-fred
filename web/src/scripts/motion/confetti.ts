// Gold confetti around a card's edges: docs/enhance/motion-spec.md moment 6. 16–20 particles, 70% gold /
// 20% cream / 10% red, 3–6 × 6–12 px, x ±60–140, up 30–70 then down 60–120, rotation 120–360°, life 500–760 ms,
// stagger 0–120 ms, a three-keyframe WAAPI animation each. They start on the card's left/right edges and fly
// outwards, so the name in the middle stays readable. Reduced motion: two static gold stars instead.
import { reduced } from './core';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const colour = (r: number) => (r < 0.7 ? '#F2B33D' : r < 0.9 ? '#FFF8EF' : '#C8323A');

/** `layer`: an absolutely positioned, pointer-events:none element; `card`: the element to frame. */
export function confettiAround(layer: HTMLElement, card: HTMLElement, count = 18) {
  layer.replaceChildren();
  const L = layer.getBoundingClientRect();
  const C = card.getBoundingClientRect();
  if (reduced()) {
    for (const [x, y] of [
      [C.left - L.left - 18, C.top - L.top + 8],
      [C.right - L.left + 6, C.top - L.top + 20],
    ]) {
      const s = document.createElement('span');
      s.className = 'static-star';
      s.textContent = '✦';
      s.style.cssText = `position:absolute;left:${x}px;top:${y}px;color:#F2B33D;font-size:16px;`;
      layer.appendChild(s);
    }
    return;
  }
  const n = Math.max(16, Math.min(20, count));
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1; // alternate left/right edge
    const p = document.createElement('i');
    const w = rand(3, 6);
    const h = rand(6, 12);
    const x0 = (side < 0 ? C.left : C.right) - L.left;
    const y0 = C.top - L.top + rand(0, C.height * 0.6);
    p.style.cssText = `position:absolute;left:${x0}px;top:${y0}px;width:${w}px;height:${h}px;border-radius:1px;background:${colour(Math.random())};`;
    layer.appendChild(p);
    const dx = side * rand(60, 140);
    const up = rand(30, 70);
    const down = rand(60, 120);
    const rot = rand(120, 360) * (Math.random() < 0.5 ? -1 : 1);
    const a = p.animate(
      [
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx * 0.6}px,${-up}px) rotate(${rot * 0.5}deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx}px,${down - up}px) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: rand(500, 760), delay: rand(0, 120), easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' },
    );
    a.finished.then(() => p.remove()).catch(() => p.remove());
  }
}
