// The controls, drawn in the same pixels as the screens. Each one is also a
// real button or field on the page, invisible and in the same place, so
// keyboards, screen readers and phones all work as usual.

import { BIG, BODY, HUGE, Canvas, fit, mix, width, wrap } from './canvas.js';
import { home as roof, walking } from './scenes.js';
import { SKIES, ridge, sky, starfield, twinkle, joglo } from './scenery.js';
import { lay } from './fine.js';
import { STAR, SUPPORT } from './links.js';
import { EACH, MOST, ago, broken, clean } from './remarks.js';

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
  x: ['XXX....XX', '.XX...XX.', '.XXX.XX..', '..XXXX...', '...XX....', '..XXXX...', '.XX.XXX..', 'XX...XX..', 'XX...XXX.'],
  instagram: ['.XXXXXXX.', 'X.......X', 'X..XXX.XX', 'X.X...X.X', 'X.X...X.X', 'X.X...X.X', 'X..XXX..X', 'X.......X', '.XXXXXXX.'],
  facebook: ['...XXX', '..XX..', '..XX..', 'XXXXXX', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..'],
  whatsapp: ['..XXXXX..', '.X.....X.', 'X.XX....X', 'X.XX....X', 'X..XX...X', 'X...XXX.X', '.X...XX.X', 'X.X....X.', 'XX.XXXX..'],
  linkedin: ['XX.......', 'XX.......', '.........', 'XX.XXXXX.', 'XX.XX..XX', 'XX.XX..XX', 'XX.XX..XX', 'XX.XX..XX', 'XX.XX..XX'],
  copy: ['XXXXXX...', 'X....X...', 'X..XXXXXX', 'X..X....X', 'X..X....X', 'XXXX....X', '...X....X', '...X....X', '...XXXXXX'],
  coffee: ['..X..X...', '...X..X..', '.........', 'XXXXXXX..', 'XXXXXXXXX', 'XXXXXXX.X', 'XXXXXXXXX', 'XXXXXXX..', '.XXXXX...'],
  saweria: ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
  star: ['....X....', '....X....', '...XXX...', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '..XXXXX..', '.XXX.XXX.', '.X.....X.'],
  share: ['......XX.', '......XX.', '...XX....', '.XX......', '.XX......', '...XX....', '......XX.', '......XX.'],
  talk: ['.XXXXXXX.', 'XXXXXXXXX', 'XX.X.X.XX', 'XXXXXXXXX', '.XXXXXXX.', '..XX.....', '..X......'],
  more: ['XX.XX.XX', 'XX.XX.XX'],
  tall: ['XXXXXX', 'X....X', 'X....X', 'X....X', 'X....X', 'X....X', 'X....X', 'X....X', 'XXXXXX'],
  wide: ['XXXXXXXXXXX', 'X.........X', 'X.........X', 'X.........X', 'X.........X', 'X.........X', 'XXXXXXXXXXX'],
};

// the colors people know each place by: face, light, dark, words
const BRAND = {
  x: ['#17171f', '#4a4a5a', '#000000', '#ffffff'], instagram: ['#d6336c', '#ff8a5c', '#7a2a9a', '#ffffff'], facebook: ['#1877f2', '#6fb0ff', '#0d4a9e', '#ffffff'],
  whatsapp: ['#1fae58', '#7fe8a0', '#0f6e38', '#ffffff'], linkedin: ['#0a66c2', '#5fa8ee', '#063f7a', '#ffffff'], coffee: ['#ffdd3c', '#fff6b0', '#c79a10', '#3a1f3d'], saweria: ['#f9a826', '#ffdf9a', '#b06a10', '#3a1f3d'], star: ['#2b3137', '#6e7b88', '#0d1117', '#ffe066'],
};
const wash = (color, on) => (on ? mix(color, '#ffffff', 0.2) : color);

export function button(c, b, { hot = false, focus = false, down = false } = {}) {
  const [x, y0, w, h] = b.box, y = y0 + (down ? 1 : 0), main = b.main;
  const brand = BRAND[b.id];
  const [face, lite, dark, words] = brand ? [wash(brand[0], hot), ...brand.slice(1)] : main || b.on ? [hot ? '#ffd976' : '#ffc94d', '#fff6d0', '#d97f35', '#3a1f3d'] : [hot ? '#5a45a0' : '#3f2f80', '#8a74d8', '#251a55', '#ffffff'];
  if (focus) c.rrect(x - 3, y0 - 3, w + 6, h + 7, '#ffffff', 2);
  c.rrect(x - 1, y0 - 1, w + 2, h + 3, INK, 1);
  if (!down) c.rrect(x, y0 + 1, w, h, dark, 1);
  c.rrect(x, y, w, h - 1, face, 1).rect(x + 1, y, w - 2, 1, lite);
  if (b.icon && b.text) { // both: the icon, then the words
    const g = ICONS[b.icon], n = g[0].length, label = fit(b.label, w - n - 8), left = x + Math.floor((w - n - 5 - width(label)) / 2);
    c.sprite(left, y + Math.floor((h - 1 - g.length) / 2), g, { X: words }); c.text(left + n + 5, y + Math.floor((h - 8) / 2), label, words);
  } else if (b.icon) { const g = ICONS[b.icon]; c.sprite(x + Math.floor((w - g[0].length) / 2), y + Math.floor((h - 1 - g.length) / 2), g, { X: words }); } else {
    const label = fit(b.label, w - 4);
    c.ctext(x + w / 2, y + Math.floor((h - 8) / 2), label, words);
  }
}

/** A row of buttons, as wide as their words, centred. */
function row(items, cx, y, h, { gap = 4, pad = 14, min = 0, max = Infinity } = {}) {
  const ws = items.map((b) => (b.icon && !b.text ? h + 4 : Math.max(min, width(b.label) + pad + (b.text ? ICONS[b.icon][0].length + 1 : 0))));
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
    support: support(cx, h - (h < 300 ? 20 : wide ? 21 : 26), 16, w),
  };
}
/** The two buttons to say thanks with; the icons only where there is room for them. */
const support = (cx, y, h, w, more = []) => row([...SUPPORT.map(({ id, label }) => ({ id, label, icon: id, text: w > 220 })).map((b) => (b.text ? b : { id: b.id, label: b.label })), ...more], cx, y, h, { pad: 12, max: w - 10 });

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
/** The address in the corner needs a line of its own where the buttons reach that far. */
const low = (w) => (w < 410 ? 10 : 0);
const star = (label = STAR.label) => ({ id: STAR.id, label, icon: 'star', text: true });
/** How much of each screen the controls keep for themselves. */
export function insets(w, h, last) {
  const wide = w > h;
  if (last) return { top: wide ? 14 : 13, bottom: wide ? 65 : 108 };
  return { top: wide ? 19 : 21, bottom: wide ? 26 + low(w) : 44 };
}

export function storyLayout(w, h, last, { sound = true, comments = null } = {}) {
  const cx = w / 2, wide = w > h;
  if (last) {
    const act = [{ id: 'get', label: 'Download', icon: 'save', text: true, main: true }, { id: 'share', label: 'Share', icon: 'share', text: true }];
    // comments is how many there are; null where the site keeps none
    const talk = comments === null ? [] : [{ id: 'talk', label: comments ? `Comments ${comments > 999 ? '999+' : comments}` : 'Comments', icon: 'talk', text: true }];
    const more = [{ id: 'again', label: 'Replay' }, { id: 'new', label: 'New name' }, sound && { id: 'sound', icon: 'loud' }].filter(Boolean);
    if (wide) return [...row([...act, ...talk, ...(w < 420 ? [star()] : [])], cx, h - 58, 20, { min: 60, max: w - 10 }), ...beside(row(more, cx, h - 31, 16, { min: 50 }), support(cx, h - 31, 16, w, w < 420 ? [] : [star()]), cx)];
    const max = Math.min(w - 10, 200);
    return [...row(act, cx, h - 103, 21, { min: Math.floor((max - 4) / 2), max }), ...row([...talk, star(talk.length ? 'Star' : STAR.label)], cx, h - 77, 20, { max }), ...row(more, cx, h - 52, 16, { min: 60, max }), ...support(cx, h - 31, 16, w)];
  }
  const y = h - (wide ? 21 + low(w) : 37), bh = wide ? 16 : 20;
  return row([{ id: 'prev', icon: 'back', label: 'Previous screen' }, { id: 'pause', icon: 'pause', label: 'Pause' }, { id: 'get', icon: 'save', label: 'Download this screen or the video' }, { id: 'next', icon: 'next', label: 'Next screen' }], cx, y, bh);
}
/** Where a year can be shared, in the order of the menu: what the button says, and what it does. */
export const PLACES = [
  { id: 'x', label: 'X / Twitter', say: 'Share on X' }, { id: 'instagram', label: 'Instagram', say: 'Share on Instagram' }, { id: 'facebook', label: 'Facebook', say: 'Share on Facebook' },
  { id: 'whatsapp', label: 'WhatsApp', say: 'Share on WhatsApp' }, { id: 'linkedin', label: 'LinkedIn', say: 'Share on LinkedIn' }, { id: 'copy', label: 'Copy link', say: 'Copy the link' },
];
/** The menu above the Share button. more: whether this device can share to its own apps. */
export function menuLayout(w, h, [sx, sy, sw], { more = false } = {}) {
  const list = [...PLACES, ...(more ? [{ id: 'more', label: 'Other apps', say: 'Share with another app' }] : [])], W = Math.min(192, w - 6), col = Math.floor((W - 16) / 2), H = Math.ceil(list.length / 2) * 23 + 9;
  const x = Math.max(3, Math.min(w - W - 3, Math.round(sx + sw / 2 - W / 2))), y = sy - H - 8;
  return { box: [x, y, W, H], tip: Math.round(sx + sw / 2), items: list.map((p, i) => ({ ...p, icon: p.id, text: true, pop: true, box: [x + 6 + (i % 2) * (col + 4), y + 6 + Math.floor(i / 2) * 23, i % 2 || i < list.length - 1 ? col : W - 12, 18] })) };
}
export function menuScreen(c, { box: [x, y, w, h], tip }) {
  c.rrect(x - 2, y - 2, w + 4, h + 5, INK, 3);
  for (let i = 0; i < 6; i++) c.rect(tip - 6 + i, y + h + 2 + i, 12 - i * 2, 1, INK);
  c.rrect(x - 1, y - 1, w + 2, h + 2, '#ffd98a', 3).rrect(x, y, w, h, '#2b1f5c', 2);
  for (let i = 0; i < 4; i++) c.rect(tip - 4 + i, y + h + i, 8 - i * 2, 1, '#2b1f5c');
}

// -------------------------------------------------------------- the comments ---
const LINE = 10;
/** Where everything is in the comments box: the part to write in, and the list. */
export function wallLayout(w, h, { pages = 1, full = false } = {}) {
  const wide = w > h, W = wide ? Math.min(344, w - 8) : Math.min(188, w - 8), H = wide ? 190 : Math.min(338, h - 10), x = Math.round((w - W) / 2), y = Math.round((h - H) / 2);
  const lx = x + 10, lw = wide ? 138 : W - 20, rows = wide ? 7 : 3, fy = y + 36, fh = rows * LINE + 7, under = fy + fh + 5;
  const rx = wide ? lx + lw + 14 : lx, rw = x + W - 10 - rx, foot = y + H - 24, ry = wide ? y + 12 : under + 28;
  const turn = pages > 1 ? [{ id: 'newer', icon: 'back', label: 'Newer comments', box: [rx, foot, 18, 16] }, { id: 'older', icon: 'next', label: 'Older comments', box: [wide ? rx + rw - 18 : rx + 58, foot, 18, 16] }] : [];
  return {
    box: [x, y, W, H], title: [lx, y + 9], as: [lx, y + 22, lw], field: [lx, fy, lw, fh], rows, count: [lx + 1, under + 5], wide,
    list: [rx, ry, rw, foot - 6 - ry], split: wide ? [rx - 7, y + 10, 1, H - 20] : [lx, ry - 5, lw, 1], page: [wide ? rx + rw / 2 : rx + 38, foot + 4],
    items: [...(full ? [] : [{ id: 'post', label: 'Post', main: true, box: [lx + lw - 52, under, 52, 18] }]), ...turn, { id: 'close', label: 'Close', box: wide ? [lx, foot, lw, 16] : [lx + lw - 62, foot, 62, 16] }],
  };
}
/** The comments on pages that fit the list: [{user, when, lines, high}] on each. */
export function pagesOf(comments, [, , w, h], now = Date.now()) {
  const pages = [[]];
  let left = h;
  for (const one of comments) {
    const lines = broken(one.text, w).map((l) => l.text).slice(0, Math.max(1, Math.floor((h - 11) / LINE))), high = 11 + lines.length * LINE + 7;
    if (high - 7 > left && pages.at(-1).length) { pages.push([]); left = h; }
    pages.at(-1).push({ user: one.user, when: ago(one.at, now), lines, high }); left -= high;
  }
  return pages;
}
/** user writes; text is what is in the field, with the caret at a place in it (null when it is not there). */
export function wallScreen(c, L, { user, text = '', caret = null, blink = true, pages = [[]], page = 0, total = 0, state = '', busy = false, full = false }) {
  const [x, y, w, h] = L.box, [fx, fy, fw, fh] = L.field, [rx, ry, rw] = L.list;
  c.rrect(x - 2, y - 2, w + 4, h + 5, INK, 3).rrect(x - 1, y - 1, w + 2, h + 2, '#ffd98a', 3).rrect(x, y, w, h, '#2b1f5c', 2).rect(...L.split, '#4a3a86');
  c.text(...L.title, 'Comments', '#fff6d0'); if (total) c.text(L.title[0] + width('Comments') + 6, L.title[1], String(total), '#b8a8e8');
  c.text(L.as[0], L.as[1], 'as', '#b8a8e8'); c.text(L.as[0] + 14, L.as[1], fit(user, L.as[2] - 14), '#8fe3e8');
  // the field, with the lines around the caret when there are more than fit
  c.rrect(fx - 2, fy - 2, fw + 4, fh + 4, caret !== null ? '#ffe9a8' : INK, 1).rrect(fx - 1, fy - 1, fw + 2, fh + 2, INK, 1).rect(fx, fy, fw, fh, '#fbf4e6').rect(fx, fy, fw, 1, '#cdbfae');
  const lines = broken(text, fw - 11), on = caret === null ? lines.length - 1 : lines.findLastIndex((l) => l.from <= caret), from = Math.max(0, Math.min(lines.length - L.rows, on - 1));
  lines.slice(from, from + L.rows).forEach((l, i) => c.text(fx + 5, fy + 4 + i * LINE, l.text, INK));
  if (full) wrap(`This name has written its ${EACH} comments. Thank you!`, fw - 11).forEach((l, i) => c.text(fx + 5, fy + 4 + i * LINE, l, '#7a6a98'));
  else if (!text && caret === null) c.text(fx + 5, fy + 4, fit('Write something nice', fw - 10), '#a08fb8');
  if (caret !== null && blink) { const l = lines[on]; c.rect(fx + 5 + (l && caret > l.from ? Math.min(fw - 9, width(text.slice(l.from, caret)) + 1) : -1), fy + 3 + Math.max(0, on - from) * LINE, 1, 9, '#c64d88'); }
  if (!full) c.text(...L.count, busy ? 'Posting...' : `${clean(text).length}/${MOST}`, '#b8a8e8');
  if (state) wrap(state, rw).forEach((l, i) => c.text(rx, ry + i * LINE, l, '#b8a8e8'));
  let at = ry;
  for (const one of pages[page] ?? []) {
    const wd = width(one.when);
    c.text(rx, at, fit(one.user, rw - wd - 8), '#8fe3e8'); c.text(rx + rw - wd, at, one.when, '#8a78c8');
    one.lines.forEach((l, i) => c.text(rx, at + 11 + i * LINE, l, '#ffffff'));
    at += one.high;
  }
  if (pages.length > 1) c.ctext(...L.page, `${page + 1}/${pages.length}`, '#b8a8e8');
}

/** Two rows as one, still in the middle. */
function beside(a, b, cx) {
  const w = (r) => r.at(-1).box[0] + r.at(-1).box[2] - r[0].box[0], all = w(a) + 8 + w(b), x = Math.round(cx - all / 2);
  const move = (r, to) => { const by = to - r[0].box[0]; return r.map((o) => ({ ...o, box: [o.box[0] + by, ...o.box.slice(1)] })); };
  return [...move(a, x), ...move(b, x + w(a) + 8)];
}

// -------------------------------------------------------------- the download ---
/** Where everything is in the box that asks what to save. */
export function sheetLayout(w, h, { busy = false, video = true } = {}) {
  const wide = w > h, W = wide ? Math.min(326, w - 8) : Math.min(188, w - 8), H = wide ? 184 : Math.min(338, h - 10), x = Math.round((w - W) / 2), y = Math.round((h - H) / 2);
  const view = wide ? [x + 8, y + 12, 164, 162] : [x + 7, y + 20, W - 14, H - 158]; // the picture as it will be
  const rx = wide ? x + 182 : x + 10, rw = wide ? W - 192 : W - 20, half = Math.floor((rw - 4) * 0.45), at = (top) => (wide ? y + top : y + H - 132 + top - 24);
  const items = busy ? [{ id: 'cancel', label: 'Cancel', box: [rx, at(wide ? 100 : 90), rw, 18] }] : [
    { id: 'tall', label: 'Portrait', icon: 'tall', text: true, box: [rx, at(24), half, 18] }, { id: 'wide', label: 'Landscape', icon: 'wide', text: true, box: [rx + half + 4, at(24), rw - half - 4, 18] },
    { id: 'before', icon: 'back', label: 'The part before', box: [rx, at(50), 18, 18] }, { id: 'after', icon: 'next', label: 'The part after', box: [rx + rw - 18, at(50), 18, 18] },
    { id: 'png', label: 'Save PNG', main: true, box: [rx, at(76), rw, 20] },
    ...(video ? [{ id: 'video', label: 'Save whole video', main: true, box: [rx, at(102), rw, 20] }] : []),
    { id: 'close', label: 'Close', box: [rx, at(128), rw, 16] },
  ];
  return { box: [x, y, W, H], view, title: [wide ? rx + rw / 2 : x + W / 2, y + (wide ? 9 : 7)], part: [rx + rw / 2, at(50)], bar: [rx, at(wide ? 66 : 56), rw], items };
}

/** The box itself: small is the picture to show in it. */
export function sheetScreen(c, L, { small, big = null, part, count: n, busy = null, note = '' }) {
  const [x, y, w, h] = L.box, [vx, vy, vw, vh] = L.view;
  c.rrect(x - 2, y - 2, w + 4, h + 5, INK, 3).rrect(x - 1, y - 1, w + 2, h + 2, '#ffd98a', 3).rrect(x, y, w, h, '#2b1f5c', 2);
  c.ctext(L.title[0], L.title[1], busy ? 'Making the video' : 'Download', '#fff6d0');
  c.rect(vx, vy, vw, vh, '#1a1240');
  const px = Math.round(vx + (vw - small.w) / 2), py = Math.round(vy + (vh - small.h) / 2);
  c.rect(px - 1, py - 1, small.w + 2, small.h + 2, INK);
  if (big) lay(c, px, py, small.w, small.h, big); else c.paste(small, px, py);
  if (busy) {
    const [bx, by, bw] = L.bar;
    c.ctext(bx + bw / 2, by - 14, `${Math.floor(busy.done * 100)}%`, '#ffffff');
    c.rect(bx, by, bw, 8, INK).rect(bx + 1, by + 1, bw - 2, 6, '#4a3a86').rect(bx + 1, by + 1, Math.round((bw - 2) * busy.done), 6, '#ffc94d');
    c.ctext(bx + bw / 2, by + 14, 'Keep this page open', '#b8a8e8');
  } else {
    c.ctext(L.part[0], L.part[1] + 1, fit(part, L.bar[2] - 42), '#ffffff'); c.ctext(L.part[0], L.part[1] + 11, n, '#b8a8e8');
  }
  if (note) c.ctext(L.part[0], L.items.at(-1).box[1] + 20, fit(note, L.bar[2]), '#b8a8e8');
}
/** A picture k times smaller, each pixel the average of those it stands for. */
export function shrink(c, k) {
  const out = new Canvas(Math.floor(c.w / k), Math.floor(c.h / k));
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = c.px[(y * k + j) * c.w + x * k + i]; r += p & 255; g += (p >> 8) & 255; b += (p >> 16) & 255; }
    const n = k * k; out.px[y * out.w + x] = (0xff000000 | (Math.round(b / n) << 16) | (Math.round(g / n) << 8) | Math.round(r / n)) >>> 0;
  }
  return out;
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
