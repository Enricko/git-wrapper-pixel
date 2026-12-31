// The controls, drawn in the same pixels as the screens. Each one is also a
// real button or field on the page, invisible and in the same place, so
// keyboards, screen readers and phones all work as usual.

import { BIG, BODY, HUGE, Canvas, fit, mix, width, wrap } from './canvas.js';
import { home as roof, walking } from './scenes.js';
import { SKIES, ridge, sky, starfield, twinkle, joglo } from './scenery.js';

const INK = '#1a1233', PLUM = '#3a2a6e';
const GOLD = ['#fff6d0', '#ffc94d', '#f08a3c'], ICE = ['#ffffff', '#bdeef0', '#5fb9cf'];

/** How many device pixels one drawn pixel takes, and the size that leaves. */
export function measure(cssW, cssH, dpr) {
  const W = Math.max(1, Math.round(cssW * dpr)), H = Math.max(1, Math.round(cssH * dpr));
  const k = Math.max(1, W >= H ? Math.round(H / 270) : Math.floor(W / 176), 1);
  const fits = Math.max(1, Math.min(k, Math.floor(W / 172), Math.max(1, Math.floor(H / 208))));
  return { k: fits, w: Math.ceil(W / fits), h: Math.ceil(H / fits), css: fits / dpr };
}

// ------------------------------------------------------------------ pieces ---
const ICONS = {
  back: ['...X.', '..XX.', '.XXX.', 'XXXX.', '.XXX.', '..XX.', '...X.'],
  next: ['.X...', '.XX..', '.XXX.', '.XXXX', '.XXX.', '.XX..', '.X...'],
  pause: ['XX.XX', 'XX.XX', 'XX.XX', 'XX.XX', 'XX.XX', 'XX.XX', 'XX.XX'],
  play: ['X....', 'XXX..', 'XXXX.', 'XXXXX', 'XXXX.', 'XXX..', 'X....'],
  save: ['...X...', '...X...', '.X.X.X.', '..XXX..', '...X...', 'X.....X', 'XXXXXXX'],
  loud: ['...X.....', '..XX...X.', 'XXXX.X..X', 'XXXX..X.X', 'XXXX.X..X', '..XX...X.', '...X.....'],
  soft: ['...X', '..XX', 'XXXX', 'XXXX', 'XXXX', '..XX', '...X'].map((r) => r + '.....'),
  mute: ['...X.....', '..XX.....', 'XXXX.X..X', 'XXXX..XX.', 'XXXX..XX.', '..XX.X..X', '...X.....'],
  close: ['X...X', 'XX.XX', '.XXX.', '..X..', '.XXX.', 'XX.XX', 'X...X'],
};

export function button(c, b, { hot = false, focus = false, down = false } = {}) {
  const [x, y0, w, h] = b.box, y = y0 + (down ? 1 : 0), main = b.main;
  const face = main ? (hot ? '#ffd976' : '#ffc94d') : hot ? '#5a45a0' : '#3f2f80', lite = main ? '#fff6d0' : '#8a74d8', dark = main ? '#d97f35' : '#251a55', words = main ? '#3a1f3d' : '#ffffff';
  if (focus) c.rrect(x - 3, y0 - 3, w + 6, h + 7, '#ffffff', 2);
  c.rrect(x - 1, y0 - 1, w + 2, h + 3, INK, 1);
  if (!down) c.rrect(x, y0 + 1, w, h, dark, 1);
  c.rrect(x, y, w, h - 1, face, 1).rect(x + 1, y, w - 2, 1, lite);
  if (b.icon) { const g = ICONS[b.icon]; c.sprite(x + Math.floor((w - g[0].length) / 2), y + Math.floor((h - 1 - g.length) / 2), g, { X: words }); } else {
    const label = fit(b.label, w - 4);
    c.ctext(x + w / 2, y + Math.floor((h - 8) / 2), label, words);
  }
}

/** A row of buttons, as wide as their words, centred. */
function row(items, cx, y, h, { gap = 4, pad = 14, min = 0, max = Infinity } = {}) {
  const ws = items.map((b) => (b.icon ? h + 4 : Math.max(min, width(b.label) + pad)));
  let total = ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
  if (total > max) { const cut = (max - gap * (items.length - 1)) / (total - gap * (items.length - 1)); ws.forEach((v, i) => { ws[i] = Math.floor(v * cut); }); total = ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1); }
  let x = Math.round(cx - total / 2);
  return items.map((b, i) => { const box = [x, y, ws[i], h]; x += ws[i] + gap; return { ...b, box }; });
}

// -------------------------------------------------------------- front page ---
/** Where things are on the front page. */
export function homeLayout(w, h, { sample = 'Enricko' } = {}) {
  const wide = w > h, cx = Math.round(w / 2), top = wide ? Math.max(8, Math.round(h * 0.07)) : Math.max(12, Math.round(h * 0.075));
  const fw = Math.min(w - 20, 172), logo = top, sub = top + (wide ? 41 : 76), fy = sub + (wide ? 18 : 28), fh = wide ? 20 : 22, bw = 42;
  return {
    wide, cx, logo, sub,
    field: { id: 'name', box: [cx - fw / 2, fy, fw - bw - 4, fh] },
    go: { id: 'go', label: 'Start', main: true, box: [cx + fw / 2 - bw, fy, bw, fh] },
    sample: sample ? { id: 'sample', label: `See ${sample}'s`, box: [Math.round(cx - (width(`See ${sample}'s`) + 14) / 2), fy + fh + (wide ? 8 : 10), width(`See ${sample}'s`) + 14, wide ? 16 : 20] } : null,
    note: fy + fh + (wide ? 8 : 10),
  };
}

/** The front page: name, field, and a word when something went wrong. */
export function homeScreen(s, year) {
  const paint = roof(s);
  return (c, t, L, { text = '', focus = false, hot = null, down = null, message = '', busy = false, focused = null } = {}) => {
    paint(c, t);
    if (L.wide) {
      const a = width('PIXEL YEAR', HUGE), one = a < s.w - 20, f = one ? HUGE : BIG;
      c.title(L.cx, L.logo, 'PIXEL YEAR', GOLD, { font: f, edge: INK, drop: '#7a3a5c' });
    } else {
      c.title(L.cx, L.logo, 'PIXEL', GOLD, { font: HUGE, edge: INK, drop: '#7a3a5c' });
      c.title(L.cx, L.logo + 37, 'YEAR', GOLD, { font: HUGE, edge: INK, drop: '#7a3a5c' });
    }
    const lines = L.wide ? [`Any GitHub name, all of ${year}, in pixels`] : ['Any GitHub name,', `all of ${year}, in pixels`];
    lines.forEach((line, i) => c.otext(L.cx, L.sub + i * 10, line, '#ffffff', INK, BODY, 0.5));
    // the field
    const [x, y, w, h] = L.field.box;
    c.rrect(x - 2, y - 2, w + 4, h + 5, focus ? '#ffe9a8' : INK, 1).rrect(x - 1, y - 1, w + 2, h + 2, INK, 1).rect(x, y, w, h, '#fbf4e6').rect(x, y, w, 1, '#cdbfae');
    const ty = y + Math.floor((h - 8) / 2), room = w - 20;
    c.text(x + 5, ty, '@', '#a08fb8');
    let shown = text;
    while (width(shown) > room) shown = shown.slice(1);
    if (shown) c.text(x + 14, ty, shown, INK); else if (!focus || t % 1 < 0.5) c.text(x + 14, ty, fit('username', room), '#a08fb8');
    if (focus && t % 1 < 0.55) c.rect(x + 14 + (shown ? width(shown) + 1 : -1), ty - 1, 1, 9, '#c64d88');
    button(c, busy ? { ...L.go, label: '.'.repeat(1 + (Math.floor(t * 3) % 3)) } : L.go, { hot: hot === 'go', focus: focused === 'go', down: down === 'go' });
    if (message) {
      const lines = wrap(message, Math.min(s.w - 30, 190)), mw = Math.max(...lines.map((l) => width(l))) + 14, mh = lines.length * 10 + 7, mx = Math.round(L.cx - mw / 2);
      c.rrect(mx - 1, L.note - 1, mw + 2, mh + 2, INK, 1).rrect(mx, L.note, mw, mh, '#fff0c8', 1);
      lines.forEach((l, i) => c.ctext(L.cx, L.note + 4 + i * 10, l, '#8a2f45'));
    } else if (L.sample) button(c, L.sample, { hot: hot === 'sample', focus: focused === 'sample', down: down === 'sample' });
  };
}

/** While a year is being looked up. */
export function waitScreen(s, name) {
  const base = s.h - Math.round(s.h * 0.2), far = new Canvas(s.w, s.h);
  sky(far, SKIES.night, base);
  ridge(far, base - 2, { rise: 24, wave: 60, seed: 4, color: '#1c2d5e', edge: '#3f5f96' });
  for (let x = 8, i = 0; x < s.w; x += 44 + (i % 3) * 9, i++) joglo(far, x, base + 1, 24 + (i % 2) * 6, { roof: '#4a2f55', roofLight: '#6f4a72', roofDark: '#33214a', wall: '#3f3558', wood: '#2a2145', glow: i % 3 !== 1 });
  far.rect(0, base, s.w, s.h - base, '#141f45').rect(0, base, s.w, 1, '#3f5f96');
  for (let x = 4; x < s.w; x += 18) far.rect(x, base + 25, 9, 1, '#2c4478');
  const stars = starfield(s.w, base - 40, 8, 120);
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t);
    walking(c, ((t * 34) % (s.w + 60)) - 30, base + 20, s.coat.small, t);
    const y = Math.round(s.h * 0.26);
    c.otext(s.w / 2, y, 'Counting the days of', '#ffffff', INK, BODY, 0.5);
    c.title(s.w / 2, y + 16, fit(name, s.w - 20, BIG), ICE, { font: BIG, edge: INK });
    for (let i = 0; i < 12; i++) c.rect(s.w / 2 - 42 + i * 7, y + 42, 5, 5, Math.floor(t * 6) % 12 >= i ? '#ffc94d' : '#2c4478');
  };
}

// ----------------------------------------------------------------- the story ---
/** How much of each screen the controls keep for themselves. */
export function insets(w, h, last) {
  const wide = w > h;
  if (last) return { top: wide ? 14 : 13, bottom: wide ? 56 : 80 };
  return { top: wide ? 19 : 21, bottom: wide ? 26 : 34 };
}

export function storyLayout(w, h, last, { canShare = true, canSave = true, links = true, sound = true } = {}) {
  const cx = w / 2, wide = w > h;
  if (last) {
    const act = [canShare && { id: 'share', label: 'Share', main: true }, canSave && { id: 'story', label: 'Story' }, canSave && { id: 'post', label: 'Post' }].filter(Boolean);
    const out = [{ id: 'copy', label: 'Copy link' }, links && { id: 'x', label: 'X' }, links && { id: 'linkedin', label: 'LinkedIn' }].filter(Boolean);
    const more = [{ id: 'again', label: 'Replay' }, { id: 'new', label: 'New name' }, sound && { id: 'sound', icon: 'loud' }].filter(Boolean);
    if (wide) return [...row([...act, ...out], cx, h - 49, 20, { min: 40 }), ...row(more, cx, h - 22, 16, { min: 56 })];
    const max = Math.min(w - 10, 200);
    return [...row(act, cx, h - 74, 22, { min: Math.floor((max - 4 * (act.length - 1)) / Math.max(1, act.length)), max }), ...row(out, cx, h - 47, 20, { min: out.length === 1 ? 90 : 34, pad: 16, max }), ...row(more, cx, h - 21, 16, { min: 66, max })];
  }
  const y = h - (wide ? 21 : 27), bh = wide ? 16 : 20;
  return row([{ id: 'prev', icon: 'back', label: 'Previous screen' }, { id: 'pause', icon: 'pause', label: 'Pause' }, canSave && { id: 'save', icon: 'save', label: 'Save this screen as a picture' }, { id: 'next', icon: 'next', label: 'Next screen' }].filter(Boolean), cx, y, bh);
}

/** Where the music button is, but for the last screen, which has it in its rows. */
export const soundBox = (w, story) => [w - 22, story ? 11 : 6, 17, 14];

/** A burst of stars around the cat and fox when it changes: k from 0 to 1. */
export function sparkle(c, [x, y, w, h], k) {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, far = 0.55 + k * 0.5 + (i % 3) * 0.08, px = x + w / 2 + Math.cos(a) * w * far, py = y + h / 2 + Math.sin(a) * h * far;
    c.rect(px, py, k < 0.5 ? 2 : 1, k < 0.5 ? 2 : 1, i % 2 ? '#fff6d0' : '#ffc94d');
  }
}

/** The bars along the top: one for each screen. */
export function progress(c, n, at, share) {
  const w = Math.min(c.w - 12, 420), x0 = Math.round((c.w - w) / 2), gap = 2, bw = (w - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + i * (bw + gap)), x1 = Math.round(x0 + i * (bw + gap) + bw);
    c.rect(x - 1, 4, x1 - x + 2, 4, INK).rect(x, 5, x1 - x, 2, mix('#5a4a90', '#ffffff', 0.1));
    const k = i < at ? 1 : i === at ? share : 0;
    if (k > 0) c.rect(x, 5, Math.max(1, (x1 - x) * k), 2, '#ffe9a8');
  }
}

export function toast(c, text, y, k) {
  const lines = wrap(text, Math.min(c.w - 30, 200)), w = Math.max(...lines.map((l) => width(l))) + 16, h = lines.length * 10 + 8, x = Math.round(c.w / 2 - w / 2);
  y = Math.round(y + (1 - k) * 10);
  c.rrect(x - 1, y - 1, w + 2, h + 2, INK, 1).rrect(x, y, w, h, PLUM, 1).rect(x + 1, y, w - 2, 1, '#8a74d8');
  lines.forEach((l, i) => c.ctext(c.w / 2, y + 5 + i * 10, l, '#fff6d0'));
}
