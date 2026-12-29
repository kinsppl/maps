// B1 Ring from kinsppl/design-system (js/ring.js): the same picture, timing and colours.
// Here it sets --ring on the page for the round cape button and its sheet, and stops while neither is on screen.
let d, w, h, on = false, last = 0;
const FPS = 60, FADE = .4, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, shown = () => [...document.querySelectorAll('.ringline, .btn.ring')].filter(e => e.offsetWidth);
function paint(s, all) {
  let t = s % (h / FPS + FADE), i, j, m;
  if (t <= (h - 1) / FPS) { i = Math.floor(t * FPS); j = (i + 1) % h; m = t * FPS - i; }
  else { i = h - 1; j = 0; m = Math.min(1, (t - (h - 1) / FPS) / (FADE + 1 / FPS)); }
  let g = 'conic-gradient(from 0deg';
  for (let a = 0; a <= w; a += 4) { const p = (i * w + a % w) * 4, q = (j * w + a % w) * 4; g += `,rgb(${[0, 1, 2].map(k => d[p + k] + (d[q + k] - d[p + k]) * m | 0)}) ${a * 360 / w}deg`; }
  all.forEach(e => e.style.setProperty('--ring', g + ')'));
}
function tick(n) { if (document.hidden) { on = false; return; } if (n - last > 66) { last = n; const all = shown(); if (!all.length) { on = false; return; } paint(n / 1000, all); if (reduced) { on = false; return; } } requestAnimationFrame(tick); }
export function ring() { if (!d || on || !shown().length) return; on = true; requestAnimationFrame(tick); }
const img = new Image();
img.onload = () => { const c = document.createElement('canvas'); w = c.width = img.width; h = c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); d = x.getImageData(0, 0, w, h).data; ring(); };
img.src = 'icons/ring.png'; document.addEventListener('visibilitychange', () => ring());
