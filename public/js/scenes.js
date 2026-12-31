// The screens of a year. Each one paints itself at any size and at any
// moment t (in seconds since it opened), in the browser and on the server.

import { BIG, BODY, Canvas, GIANT, HUGE, MINI, bayer, capHeight, fit, hex, mix, plain, random, tone, width, wrap } from './canvas.js';
import { UP } from './catfox.js';
import { lay } from './fine.js';
import { PORTRAIT } from './portrait.js';
import { CUP, METAL } from './trophies.js';
import { SKIES, cloud, cone, fireworks, joglo, lantern, moon, paddies, palm, plume, ridge, sky, starfield, trees, twinkle, volcano } from './scenery.js';
import { MONTHS, count, levels, many } from './facts.js';

const GOLD = ['#fff6d0', '#ffc94d', '#f08a3c'], ICE = ['#ffffff', '#bdeef0', '#5fb9cf'], ROSE = ['#fff0f4', '#ffa9c0', '#e2648f'], LIME = ['#f8ffd8', '#b9ec74', '#5fae58'], LILAC = ['#ffffff', '#dcc4ff', '#a47be8'];
const INK = '#1a1233';
export const LANGUAGE_COLORS = {
  JavaScript: '#e8c93d', TypeScript: '#3f82d6', Python: '#4b8bc4', Rust: '#d98a5b', Go: '#35b9dc', Java: '#c07a35', 'C++': '#e0608d', C: '#8b95a5', 'C#': '#4fa653', PHP: '#7a83c4',
  Ruby: '#c0392f', Swift: '#f0673f', Kotlin: '#a675f0', Dart: '#22b8ae', Shell: '#8fd45e', HTML: '#e2623f', CSS: '#7a5fd0', SCSS: '#d0669a', Vue: '#46b883', Svelte: '#f0603a', Lua: '#4a58c9', Blade: '#e2574c',
  Haskell: '#7d6bb0', Scala: '#d0453f', Elixir: '#8a5f9e', Clojure: '#6f9edb', R: '#3f8ae0', Julia: '#a56fc0', Zig: '#ec9a3c', Nix: '#7f9fe0', 'Jupyter Notebook': '#e07a35', 'Vim Script': '#3f9a4f', 'Emacs Lisp': '#b07ac9', Perl: '#4a8fb0', OCaml: '#e58a35', Assembly: '#a58a5a',
};

/** A cloud's width: a share of the screen, never a whole bank of fog. */
const puff = (s, k, most = 104) => Math.min(s.w * k, most);

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v) => 1 - (1 - clamp(v)) ** 3;
/** Past the end and back, for things that land. */
const bounce = (v) => { v = clamp(v); return 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2; };

// ------------------------------------------------------------------- words ---
/** A headline: a small line, the big thing, and what it counts. Returns the y below it. */
function headline(c, s, t, { kicker, value, colors = GOLD, label, note, drop = null, small = false, max = null }) {
  const cx = s.w / 2, room = max ?? Math.min(s.w - 14, 420);
  let y = s.top;
  if (kicker) {
    const k = clamp((t - 0.05) / 0.25);
    if (k > 0) for (const [i, line] of wrap(kicker, room).entries()) c.otext(cx, y + i * 11 + Math.round((1 - ease(k)) * -8), line, '#ffffff', INK, BODY, 0.5);
    y += wrap(kicker, room).length * 11 + 5;
  }
  if (value !== undefined) {
    let font = small ? BIG : HUGE, text = plain(value);
    if (width(text, font) > room - 6) font = BIG;
    if (width(text, font) > room - 4) { font = BODY; text = fit(text, room - 4); }
    const k = clamp((t - 0.2) / 0.4);
    if (k > 0 && font === BODY) c.otext(cx, y, text, colors[1], INK, BODY, 0.5);
    else if (k > 0) c.title(cx, y + Math.round((1 - bounce(k)) * -26), text, colors, { font, drop, edge: INK });
    y += capHeight(font) + (font === HUGE ? 12 : 9);
  }
  if (label && t > 0.55) for (const line of wrap(label, room)) { c.otext(cx, y, line, '#ffffff', INK, BODY, 0.5); y += 11; }
  else if (label) y += wrap(label, room).length * 11;
  if (note) {
    y += 2;
    for (const line of wrap(note, Math.min(room, 260))) { if (t > 0.9) c.otext(cx, y, line, '#cfd3f2', INK, BODY, 0.5); y += 10; }
  }
  return y;
}

// --------------------------------------------------------------- the cat fox ---
// Each leaves its place in c.cat, so that the page knows where to click.
/** Sitting, feet at (x, y), x its middle. */
export function sitting(c, x, y, colors, t, { back = false, flip = false, scale = 1, shut = false } = {}) {
  x = Math.round(x) - 14 * scale; y = Math.round(y);
  const beat = (t * 1.25) % 4, { art } = colors, tail = art.TAILS[beat < 1.7 ? 0 : beat < 2.1 ? 1 : beat < 3.4 ? 2 : 1];
  c.sprite(flip ? x - 13 * scale : x + 23 * scale, y - 20 * scale, tail, colors, { flip, scale });
  const blink = shut || (t % 4.3 > 4.1 && t > 1);
  c.sprite(x, y - (34 + UP) * scale, back ? art.BACK : blink ? art.SHUT : art.SIT, colors, { flip, scale });
  c.cat = [x, y - 34 * scale, 28 * scale, 34 * scale];
}
export function sleeping(c, x, y, colors, t, scale = 1) {
  const rows = t % 3.4 < 1.9 ? colors.art.SLEEP : colors.art.SLEEP_IN;
  c.sprite(Math.round(x - 21 * scale), Math.round(y - rows.length * scale), rows, colors, { scale });
  c.cat = [Math.round(x - 21 * scale), Math.round(y - rows.length * scale), rows[0].length * scale, rows.length * scale];
  for (let i = 0; i < 3; i++) {
    const a = ((t + i * 1.5) / 4.5) % 1, px = x - (19 + a * 9) * scale + Math.sin(a * 9) * 2, py = y - (17 + a * 24) * scale;
    if (a < 0.9) c.otext(px, py, a < 0.4 ? 'z' : 'Z', '#e8ecff', INK);
  }
}
export function walking(c, x, y, colors, t, flip = false) {
  c.sprite(Math.round(x) - 27, Math.round(y) - 39 - UP, colors.art.WALK[Math.floor(t * 7) % 4], colors, { flip });
  c.cat = [Math.round(x) - 27, Math.round(y) - 39, 54, 39];
}

// ------------------------------------------------------------------- times ---
// When things happen, on the beat of the music (0.375 seconds). cues.js puts a sound to them.
export const COVER = { walk: 1.125, hop: 2.625, land: 3 };
export const WINDOWS = { from: 0.375, secs: 2.625 };
export const GARDEN = { tree: (i) => 0.375 + i * 0.1875, walk: 0.375, bloom: 3 };
export const LANTERNS = { from: 0.375, secs: 2.625, at: (i, n) => 0.375 + (i / n) * 2.625 };
export const VOLCANO = { rumble: 1.5, boom: 3 };
export const HOURS = { from: 0.375, step: 0.046875, peak: 1.5 };
export const BOOKS = { at: (i) => 0.375 + i * 0.1875, secs: 0.1875 };
export const ARCADE = { from: 0.75, secs: 1.5 };
export const CUPS = { at: (i) => 0.375 + i * 0.1875 };

const layer = (s, paint) => { const c = new Canvas(s.w, s.h); paint(c); return c; };
/** Stars only where the sky is open, and none beside the words. */
function openStars(s, far, stops, y1, seed, per, words = 96) {
  const bare = new Canvas(s.w, s.h), box = Math.min(s.w / 2, s.w > 300 ? 150 : 96);
  sky(bare, stops, y1);
  return starfield(s.w, y1, seed, per).filter(({ x, y }) => far.get(x, y) === bare.get(x, y) && !(y > s.top - 6 && y < s.top + words && Math.abs(x - s.w / 2) < box) && !(y < s.top - 5 && (x * 7 + y * 13) % 5 > 1));
}
/** Ground colors by time of night. */
const LAND = {
  dusk: { far: '#6d4a86', mid: '#4d3568', near: '#31244f', edge: '#8f5a8f', tree: '#2a2047', treeLight: '#4a3566' },
  night: { far: '#2c4478', mid: '#1f3160', near: '#141f45', edge: '#3f5f96', tree: '#101a3c', treeLight: '#22386b' },
  teal: { far: '#1a5564', mid: '#113f50', near: '#0a2a3a', edge: '#2d7a80', tree: '#08222f', treeLight: '#14485a' },
  violet: { far: '#5a3385', mid: '#3d2168', near: '#25144a', edge: '#8450a8', tree: '#1c0f3b', treeLight: '#41266a' },
  dawn: { far: '#8f86b0', mid: '#5f6f95', near: '#3f5a6f', edge: '#ffd3a3', tree: '#37525f', treeLight: '#6f8f7f' },
};
const HOUSE = { roof: '#8a4a4f', roofLight: '#b8685e', roofDark: '#5f3245', wall: '#7a5a68', wood: '#43293f' };
const dim = (o, k) => Object.fromEntries(Object.entries(o).map(([a, b]) => [a, tone(b, k)]));
const NIGHT = [0.5, 0.52, 0.8], DUSK = [0.8, 0.68, 0.86];

function village(c, at, seed, house, { from = 0, to = c.w, min = 20, max = 34, gap = 12, y = 0 } = {}) {
  const rnd = random(seed);
  for (let x = from + rnd() * 8; x < to; ) {
    const w = Math.round(min + rnd() * (max - min));
    joglo(c, Math.round(x), Math.round(at(x + w / 2)) + 5 + y, w, { ...house, glow: rnd() > 0.15 });
    x += w + gap * (0.4 + rnd() * 1.4);
  }
}

// ------------------------------------------------------------------ screens ---
/** The front page: the cat and fox on a roof, looking out for the new year. */
export function home(s) {
  const L = LAND.dusk, ground = Math.round(s.h * (s.w > s.h ? 0.8 : 0.78)), peak = Math.round(s.w * (s.w > s.h ? 0.72 : 0.6));
  const tall = Math.min(s.h * 0.34, s.w * 0.46);
  const roofY = s.h - Math.round(s.h * 0.085), far = layer(s, (c) => {
    sky(c, SKIES.dusk, ground + 6);
    cloud(c, s.w * 0.02, ground - tall * 0.62, puff(s, 0.34, 116), '#ffb08a', '#d9697f', '#9c4a80', 3);
    cloud(c, s.w * 0.78, ground - tall * 0.95, puff(s, 0.3, 96), '#f79a88', '#c25a7e', '#83417b', 6);
    cloud(c, s.w * 0.3, ground - tall * 0.33, puff(s, 0.2, 60), '#ffc79a', '#ee8a7c', '#b85a80', 8);
    volcano(c, peak, ground, tall, { light: '#c0708f', main: '#8f4f86', shade: '#653a74', dark: '#452a60', haze: '#a85a86', lit: -1 });
    ridge(c, ground + 4, { rise: 12, wave: 70, seed: 3, color: L.far, edge: L.edge });
    const at = ridge(c, ground + 14, { rise: 12, wave: 46, seed: 8, color: L.mid });
    trees(c, at, { color: L.mid, light: L.far, seed: 5, every: 10, size: 5 });
    village(c, at, 12, dim(HOUSE, DUSK), { min: 18, max: 30, gap: 20 });
    const near = ridge(c, ground + 30, { rise: 10, wave: 38, seed: 21, color: L.near });
    trees(c, near, { color: L.near, light: L.treeLight, seed: 9, every: 13, size: 7 });
  });
  const stars = openStars(s, far, SKIES.dusk, ground + 6, 4, 260, 0);
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t, '#ffe9d6', '#a07fc0');
    plume(c, peak, ground - tall + 2, t + 20, { size: s.w > 300 ? 1.1 : 0.8, color: '#e8a0a0', shade: '#a8628f', wind: -0.7, alpha: 0.75 });
    if (t > 1) fireworks(c, t - 1, { y: s.h * 0.03, h: s.h * 0.4, every: 2.3, seed: 5, size: 0.9 });
    for (const [i, u] of [0.1, 0.92].entries()) palm(c, s.w * u, roofY + 12, s.h * 0.2 - i * 12, { trunk: '#2a1c42', leaf: '#241a40', leafLight: '#3f2c5c' }, Math.sin(t * 0.9 + i) * 1.6, i + 2);
    // the roof in front
    const w = Math.min(s.w * 1.05, 240), x0 = Math.round(s.w / 2 - w / 2);
    for (let y = roofY; y < s.h; y++) {
      const j = y - roofY, half = w * 0.3 + j * 2.1;
      c.rect(s.w / 2 - half, y, half * 2, 1, j % 5 === 4 ? '#4a2440' : '#7d3f50');
      if (j % 5 === 0) for (let x = Math.ceil(s.w / 2 - half); x < s.w / 2 + half; x += 6) c.dot(x + ((j / 5) % 2) * 3, y, '#a85960');
    }
    c.rect(s.w / 2 - w * 0.3 - 4, roofY - 3, w * 0.6 + 8, 4, '#a85f5c').rect(s.w / 2 - w * 0.3 - 4, roofY - 3, w * 0.6 + 8, 1, '#e0937a').rect(s.w / 2 - w * 0.3 - 4, roofY + 1, w * 0.6 + 8, 1, '#4a2440');
    for (const side of [-1, 1]) c.rect(s.w / 2 + side * (w * 0.3 + 4) - 2, roofY - 7, 4, 5, '#e0937a').rect(s.w / 2 + side * (w * 0.3 + 6) - 1, roofY - 10, 3, 4, '#e0937a');
    void x0;
    sitting(c, s.w / 2 + (s.w > s.h ? 0 : 0), roofY - 2, s.coat.small, t);
  };
}

/** The cover: whose year, which year. */
function cover(s) {
  const f = s.f, L = LAND.dusk, wide = s.w > s.h, base = s.h - s.bottom - (wide ? 22 : 46);
  const font = width(String(f.year), GIANT) < s.w - 20 && s.h - s.top - s.bottom > 190 ? GIANT : HUGE, cap = capHeight(font);
  const far = layer(s, (c) => {
    const ground = base - 16;
    sky(c, SKIES.dusk, ground + 10);
    const tall = Math.min(s.h * 0.36, s.w * 0.6), peak = s.w * (wide ? 0.8 : 0.72);
    cloud(c, s.w * (wide ? 0.06 : -0.05), ground - tall * 0.75, puff(s, 0.45, 110), '#ffb08a', '#d9697f', '#9c4a80', 3);
    cloud(c, s.w * (wide ? 0.72 : 0.55), ground - tall * (wide ? 1.12 : 1.02), puff(s, 0.4, 88), '#f79a88', '#c25a7e', '#83417b', 6);
    volcano(c, peak, ground, tall, { light: '#c0708f', main: '#8f4f86', shade: '#653a74', dark: '#452a60', haze: '#a85a86' });
    ridge(c, ground + 6, { rise: 14, wave: 64, seed: 5, color: L.far, edge: L.edge });
    const at = ridge(c, ground + 12, { rise: 10, wave: 50, seed: 2, color: L.mid });
    trees(c, at, { color: L.mid, light: L.far, seed: 4, every: 11, size: 5 });
    village(c, at, 7, dim(HOUSE, DUSK), { min: 18, max: 30, gap: 16 });
    paddies(c, base - 2, { bank: '#3a2a55', bankLight: '#7a4a7a', water: '#b0567e', shine: '#ffb08a', plant: '#4a3566' }, 0, 6);
  });
  return (c, t) => {
    c.copy(far);
    const y = s.top + 4, face = [HUGE, BIG, BODY].find((q) => width(f.user, q) <= s.w - 22) ?? BODY;
    // the longest names take two lines
    const cut = f.user.indexOf('-', f.user.length * 0.4) + 1 || Math.ceil(f.user.length / 2), names = width(f.user, face) <= s.w - 14 ? [f.user] : [f.user.slice(0, cut), f.user.slice(cut)], tall = capHeight(face) + 5;
    if (t > 0.1) names.forEach((n, i) => c.title(s.w / 2, y + i * tall - Math.round((1 - bounce((t - 0.1) / 0.45)) * 30), fit(n, s.w - 14, face), ICE, { font: face, edge: INK, drop: face === HUGE ? '#3a2a7a' : null }));
    if (t > 0.5) c.otext(s.w / 2, y + names.length * tall + 8, 'a year on GitHub, in pixels', '#ffffff', INK, BODY, 0.5);
    // the year, standing in the fields
    const ty = base - cap + 6, k = t < 0.5 ? 0 : bounce((t - 0.5) / 0.6);
    const mark = String(f.year), left = s.w / 2 - width(mark, font) / 2;
    if (k > 0) {
      const yy = ty + Math.round((1 - k) * 60);
      c.title(s.w / 2, yy, mark, ['#fff6d0', '#ffc94d', '#f0803c'], { font, edge: INK, drop: '#6d2f5c' });
      // little lights along the letters
      if (t > 1.2) for (let i = 0; i < 34; i++) {
        const u = (i * 0.618) % 1, v = (i * 0.377) % 1, px = Math.round(left + u * width(mark, font)), py = Math.round(yy + v * cap);
        const here = c.get(px, py);
        if ((here === hex('#ffc94d') || here === hex('#f0803c') || here === hex('#fff6d0')) && Math.sin(t * 2 + i * 1.7) > 0.4) c.dot(px, py, '#ffffff');
      }
    }
    // the cat and fox walks in and hops up
    const spot = left + width(mark, font) * (font === GIANT ? 0.655 : 0.62), top = ty + 1, go = clamp((t - COVER.walk) / (COVER.hop - COVER.walk));
    if (go > 0 && go < 1) walking(c, -20 + (left - 14 + 20) * go, base + 22, s.coat.small, t);
    else if (go >= 1) {
      const j = clamp((t - COVER.hop) / (COVER.land - COVER.hop)), x = left - 14 + (spot - left + 14) * j, yy = base + 22 + (top - base - 22) * ease(j) - Math.sin(j * Math.PI) * 26;
      if (j < 1) walking(c, x, yy, s.coat.small, 0); else sitting(c, spot, top, s.coat.small, t - 3.1);
    }
  };
}

/** Every window is a day: twelve houses, one a month. */
function town(s) {
  const f = s.f, wide = s.w > 300, rows = wide ? 1 : 2, per = 12 / rows, lv = levels(f.days);
  const pitch = Math.max(4, Math.floor((s.w - 12) / per / 5 - (wide ? 1.1 : 0.6))), bw = pitch * 5 + 3, gap = (s.w - 8 - bw * per) / Math.max(1, per - 1 + 0.001);
  const street = s.h - s.bottom - (wide ? 18 : 22), fl = Math.min(pitch + 3, Math.floor((street - s.top - 100) / rows / 9.2)), ww = pitch - 2, wh = Math.max(2, fl - 3);
  const WALLS = ['#3b3f7a', '#4a3a78', '#2f4a7c', '#553a6e', '#33557a', '#443f82'];
  const spots = [];
  const far = layer(s, (c) => {
    sky(c, SKIES.night, street);
    moon(c, s.w * (wide ? 0.9 : 0.88), s.top + (wide ? 30 : 76), wide ? 13 : 8);
    ridge(c, street - fl * 6, { rise: 22, wave: 60, seed: 3, color: '#1c2d5e' });
    const rnd = random(31);
    for (let r = 0; r < rows; r++) {
      const ground = street - (rows - 1 - r) * (fl * 7 + 17);
      if (r === 0 && rows === 2) c.rect(0, ground - 4, s.w, s.h, '#18224c');
      for (let k = 0; k < per; k++) {
        const m = r * per + k, x = Math.round(4 + k * (bw + gap)), wall = WALLS[m % WALLS.length], lite = mix(wall, '#8f9ae0', 0.35), dark = mix(wall, '#0a0f2e', 0.5);
        const h = 7 * fl + 11, y = ground - h;
        c.rect(x, y, bw, h, wall).rect(x, y, 1, h, lite).rect(x + bw - 1, y, 1, h, dark).rect(x, y, bw, 1, lite);
        // what is on the roof
        const kind = m % 6;
        if (kind === 0) for (let j = 0; j < 5; j++) c.rect(x - 1 + j * 1.6, y - 1 - j, bw + 2 - j * 3.2, 1, j ? '#8a4a5f' : '#5f3250');
        if (kind === 1) c.rect(x + 4, y - 7, 9, 5, '#59629c').rect(x + 4, y - 7, 9, 1, '#8f9ae0').rect(x + 5, y - 2, 1, 2, dark).rect(x + 11, y - 2, 1, 2, dark);
        const mast = r ? 5 : 12; // under another row, short enough to stay off the sign above
        if (kind === 2) c.rect(x + bw - 7, y - mast, 1, mast, '#6f7cc0').rect(x + bw - 9, y - mast + 3, 5, 1, '#6f7cc0').dot(x + bw - 7, y - mast - 1, '#ff6f7d');
        if (kind === 3) c.disc(x + 7, y - 3, 4, '#2f6a58').disc(x + 13, y - 2, 3, '#3f8a66').rect(x + 3, y - 1, 14, 1, '#7a5a68');
        if (kind === 4) { for (let j = 0; j < 4; j++) c.rect(x + 2 + j, y - 1 - j, bw - 4 - 2 * j, 1, '#a0606a'); c.rect(x + bw - 9, y - 7, 3, 5, '#6a4058'); }
        if (kind === 5) c.line(x + 3, y - 6, x + bw - 4, y - 6, '#8f9ae0').rect(x + 3, y - 6, 1, 6, '#6f7cc0').rect(x + bw - 4, y - 6, 1, 6, '#6f7cc0').rect(x + 7, y - 5, 4, 4, '#e07a8a').rect(x + 13, y - 5, 3, 3, '#7fe3d4');
        // the shop on the ground floor carries the month
        c.rect(x + 1, ground - 9, bw - 2, 9, dark);
        c.rect(x, ground - 11, bw, 3, m % 2 ? '#d9705f' : '#3fa8a0');
        for (let i = 2; i < bw - 1; i += 4) c.rect(x + i, ground - 11, 2, 3, '#f4e9d6');
        c.ctext(x + bw / 2, ground - 7, MONTHS[m].slice(0, 3).toUpperCase(), '#ffe9b8', MINI);
        const days = new Date(Date.UTC(f.year, m + 1, 0)).getUTCDate(), first = Math.round((Date.UTC(f.year, m, 1) - Date.UTC(f.year, 0, 1)) / 864e5);
        for (let i = 0; i < days; i++) spots.push({ x: x + 2 + Math.floor(i / 7) * pitch, y: y + 3 + (i % 7) * fl, level: lv[first + i] ?? 0, i: first + i, blink: rnd() });
      }
      if (rows === 2 && r === 0) c.rect(0, ground, s.w, 3, '#222e63').rect(0, ground, s.w, 1, '#3a4a8f');
    }
    c.rect(0, street, s.w, s.h - street, '#1a2150').rect(0, street, s.w, 2, '#4a5aa0').rect(0, street + 2, s.w, 1, '#101538');
    for (let x = 3; x < s.w; x += 16) c.rect(x, street + (wide ? 22 : 30), 8, 1, '#5a68b0');
  });
  const stars = openStars(s, far, SKIES.night, street, 6, 130);
  const LIT = ['#1b2150', '#8a5f78', '#d08a5a', '#ffc255', '#fff2b0'];
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t);
    const run = clamp((t - WINDOWS.from) / WINDOWS.secs), upto = ease(run) * f.days.length;
    let sum = 0;
    for (const w of spots) {
      const on = w.i < upto;
      if (on) sum += f.days[w.i] ?? 0;
      const lvl = on ? w.level : 0, fresh = on && upto - w.i < 14 && run < 1;
      c.rect(w.x, w.y, ww, wh, fresh && lvl ? '#ffffff' : LIT[lvl]);
      if (lvl > 1 && !fresh) c.rect(w.x, w.y, ww, 1, mix(LIT[lvl], '#ffffff', 0.4));
      if (lvl === 4 && w.blink > 0.5) c.glow(w.x + ww / 2, w.y + wh / 2, 6, '#ffcf6a', 0.3, 3);
    }
    for (let k = 1; k < per; k += 2) { // between two houses, clear of their signs
      const x = Math.round(4 + k * (bw + gap) - gap / 2) - 1;
      c.rect(x, street - 15, 1, 16, '#0c1130').rect(x - 2, street - 17, 5, 2, '#0c1130').rect(x - 1, street - 15, 3, 2, '#ffe9b0').glow(x + 0.5, street - 13, 15, '#ffcf6a', 0.3, 4);
    }
    const span = s.w + 90, at = s.still ? s.w * (wide ? 0.55 : 0.81) : ((t * 22) % span) - 45;
    walking(c, at, s.still || s.bottom > 40 ? street + 41 : s.h - s.bottom + (wide ? 3 : 5), s.coat.small, s.still ? 0 : t);
    headline(c, s, t, { kicker: 'Every window is a day', value: count(run < 1 ? Math.round((sum / Math.max(1, f.days.reduce((a, b) => a + b, 0))) * f.total) : f.total), label: `${f.total === 1 ? 'contribution' : 'contributions'} in ${f.year}`, note: f.private ? `${count(f.private)} of them in private repos` : undefined, drop: '#7a3a5c' });
  };
}

/** One tree. u is how big its month was, k how far it has grown, b how far it is in blossom. */
function tree(c, x, base, { tall, wide, u, seed }, k, b, t) {
  if (k <= 0) return;
  c.rect(x - 4, base - 1, 9, 2, '#3a2a3f').rect(x - 3, base - 2, 7, 1, '#5a4050'); // the bed
  if (u <= 0) return; // nothing grew that month
  if (u < 0.07) { // only a sprout
    const h = Math.round(5 * k);
    c.rect(x, base - 1 - h, 1, h, '#7fd07a'); if (k > 0.7) c.rect(x - 2, base - 2 - h, 2, 2, '#9be88a').rect(x + 1, base - 3 - h, 2, 2, '#5fb86a');
    return;
  }
  const h = tall * k, r = wide * k, cy = base - h + r, rnd = random(seed), sway = Math.sin(t * 1.1 + seed) * (0.4 + r / 30);
  for (let j = 0; j < h - r * 0.8; j++) { const w = Math.max(1, (1 + r * 0.16) * (1.25 - j / h)); c.rect(x - w / 2 + 0.5, base - 2 - j, w, 1, '#6a4650').rect(x - w / 2 + 0.5, base - 2 - j, 1, 1, '#9a6a66'); }
  const lumps = [[0, 0, 0.78]], n = r > 14 ? 9 : r > 7 ? 6 : 4;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd(); lumps.push([Math.cos(a) * 0.6, Math.sin(a) * 0.44, 0.38 + rnd() * 0.16]); }
  const tones = [mix('#1d5148', '#8a3a70', b), mix('#2f7d5c', '#e2648f', b), mix('#58b06c', '#ff9fc0', b), mix('#9be08a', '#ffd9e6', b)];
  tones.forEach((col, i) => { for (const [dx, dy, q] of lumps) { const rr = r * q * (1 - i * 0.2); if (rr > 0.6) c.disc(x + 0.5 + sway + (dx - i * 0.09) * r, cy + (dy - i * 0.11) * r, rr, col); } });
  for (let i = 0; i < r * r * 0.12; i++) { // leaves, and flowers once it blossoms
    const a = rnd() * 6.3, d = Math.sqrt(rnd()) * r * 0.86, px = Math.round(x + sway + Math.cos(a) * d), py = Math.round(cy + Math.sin(a) * d * 0.8), pick2 = rnd();
    if (b > 0.4 && pick2 < 0.3 && r > 12) c.rect(px - 1, py, 3, 1, '#fff6ee').rect(px, py - 1, 1, 3, '#fff6ee').dot(px, py, '#ffc94d');
    else c.dot(px, py, tones[pick2 < 0.6 ? 3 : 0]);
  }
}

/** A garden with a tree for each month, as big as the month was. The biggest breaks into blossom. */
function garden(s) {
  const f = s.f, best = f.month.index, most = f.month.count, base = s.h - s.bottom - 20, wide = s.w > 300;
  const pitch = Math.min(34, Math.floor((s.w - 10) / 12)), x0 = Math.round(s.w / 2 - pitch * 6 + pitch / 2);
  const tallest = Math.max(44, Math.min(base - s.top - 80, wide ? 118 : 140)), widest = Math.min(tallest * 0.36, wide ? 38 : 34);
  const at = (i) => x0 + i * pitch, grown = f.months.map((n, i) => { const u = n / most; return { u, seed: i * 7 + 3, tall: 12 + (i === best ? 1 : u * 0.72) * (tallest - 12), wide: 4 + (i === best ? 1 : u * 0.62) * (widest - 4) }; });
  const mx = clamp(at(best), 34, s.w - 34), my = base - tallest + widest * 0.7;
  const far = layer(s, (c) => {
    sky(c, SKIES.teal, base + 4);
    moon(c, mx, my, widest * 1.24, { light: '#fff6d6', shade: '#ecd9a6', halo: '#8fe0d0' });
    ridge(c, base - 6, { rise: 26, wave: 58, seed: 14, color: '#135162', edge: '#2d7a80' });
    trees(c, ridge(c, base - 2, { rise: 12, wave: 34, seed: 4, color: '#0f4450' }), { color: '#0f4450', light: '#1c6266', seed: 6, every: 12, size: 4 });
    c.rect(0, base, s.w, s.h - base, '#14473f').rect(0, base, s.w, 1, '#3f9a6f').rect(0, base + 1, s.w, 1, '#246a54');
    const rnd = random(8);
    for (let i = 0; i < s.w / 2; i++) { const x = rnd() * s.w, y = base + 3 + rnd() * (s.h - base - 3); c.rect(x, y, 1, 2, rnd() > 0.4 ? '#246a54' : '#0f382f'); if (rnd() > 0.93) c.dot(x, y - 1, rnd() > 0.5 ? '#ffe9a8' : '#ffb3d6'); }
  });
  const stars = openStars(s, far, SKIES.teal, base + 4, 12, 110), order = grown.map((_, i) => i).sort((a, b) => (a === best) - (b === best));
  // where it sits down: beside the trunk, on the side with more room
  const right = at(best) < s.w / 2, seat = clamp(at(best) + (right ? 1 : -1) * 23, 20, s.w - 20);
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t, '#f4ffe8', '#5fb0a8');
    const open = clamp((t - GARDEN.bloom) / 0.5), pop = open > 0 && open < 1 ? Math.sin(open * Math.PI) * 0.1 : 0;
    for (const i of order) tree(c, at(i), base, grown[i], bounce((t - GARDEN.tree(i)) / 0.45) + (i === best ? pop : 0), i === best ? ease(open) : 0, t);
    for (let i = 0; i < 12; i++) c.otext(at(i) + 0.5, base + 7, MONTHS[i][0], i === best ? '#ffd76a' : '#cfeeda', '#0a2f2b', BODY, 0.5);
    if (open > 0) for (let i = 0; i < 22; i++) { // petals in the wind
      const u = (t * 0.16 + i * 0.618) % 1, x = at(best) + (((i * 37) % 23) / 11.5 - 1) * widest * 1.1 + Math.sin(t * 1.6 + i) * 5 + u * 16, y = base - tallest + widest * 0.5 + u * (tallest - widest * 0.5);
      if (u < (t - GARDEN.bloom) * 0.5 || s.still) c.rect(x, y, i % 3 ? 2 : 1, 1, i % 2 ? '#ffd9e6' : '#ff9fc0');
    }
    const go = clamp((t - GARDEN.walk) / (GARDEN.bloom - GARDEN.walk));
    if (go < 1) walking(c, -26 + (seat + 26) * go, base + 5, s.coat.small, t); else sitting(c, seat, base + 5, s.coat.small, t, { flip: right });
    headline(c, s, t, { kicker: 'The biggest month', value: f.month.name, label: many(most, 'contribution') });
  };
}

/** Places in the sky for exactly n lanterns: clear of the words, the button and the cat, and each in sight. */
export function lanternSpots(s, n, shore) {
  const wide = s.w > 300, cells = [], rnd = random(17), mid = s.w / 2;
  for (let y = Math.max(12, s.top - 4); y < shore - 16; y++) for (let x = 9; x < s.w - 9; x++) {
    if (y < s.top + 86 && Math.abs(x - mid) < (wide ? 84 : 66)) continue;
    if (y > shore - 60 && Math.abs(x - mid) < 34) continue;
    if (y < 34 && x > s.w - 32) continue;
    cells.push([x, y]);
  }
  // spread them out: each new one takes the emptiest of a few places
  const spots = [], room = Math.sqrt(cells.length / n), tries = n > 150 ? 24 : 40;
  for (let i = 0; i < n; i++) {
    let best = null, far = -1;
    for (let k = 0; k < tries; k++) {
      const [x, y] = cells[Math.floor(rnd() * cells.length)];
      let d = Infinity;
      for (const q of spots) d = Math.min(d, (q.x - x) ** 2 + (q.y - y) ** 2);
      if (d > far) { far = d; best = { x, y }; }
    }
    spots.push({ ...best, phase: rnd() });
  }
  spots.sort((a, b) => a.y - b.y);
  // the nearer the bigger, as long as they don't hide each other
  spots.forEach((p, i) => { const u = (p.y - s.top) / (shore - s.top); p.size = room < 13 ? 2 : i % 5 === 4 && u > 0.35 && room > 24 ? 4 : u > 0.5 ? 3 : u > 0.2 ? (i % 2 ? 3 : 2) : 2; });
  return spots;
}

/** A sky lantern for every day of the longest streak, counted as they go up. */
function lanterns(s) {
  const f = s.f, n = f.streak.length, wide = s.w > 300, shore = s.h - s.bottom - (wide ? 34 : 50), spots = lanternSpots(s, n, shore);
  const far = layer(s, (c) => {
    sky(c, SKIES.deep, shore);
    ridge(c, shore - 2, { rise: 30, wave: 62, seed: 10, color: '#182456', edge: '#2f4387' });
    const at = ridge(c, shore + 1, { rise: 12, wave: 40, seed: 6, color: '#111a42' });
    village(c, at, 5, dim(HOUSE, NIGHT), { min: 16, max: 26, gap: 14 });
    c.rect(0, shore, s.w, s.h, '#142052').rect(0, shore, s.w, 1, '#3a5296');
  });
  const stars = openStars(s, far, SKIES.deep, shore, 9, 90), pier = s.h - s.bottom - 4;
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t);
    // the highest go first, so that none has to pass another
    let up = 0;
    spots.forEach((p, i) => {
      const k = clamp((t - LANTERNS.at(i, n)) / 1.5);
      if (t < LANTERNS.at(i, n)) return;
      up++;
      const drift = Math.sin(t * 0.5 + p.phase * 9) * 2.5, y = shore + (p.y - shore) * ease(k), x = p.x + drift;
      if (p.size > 2) for (let j = 0; j < 5; j++) {
        const yy = shore + 3 + (shore - y) * 0.14 + j * 4;
        if (yy < s.h && Math.sin(t * 2.4 + j * 1.8 + p.phase * 8) > -0.4) { const w = (p.size === 4 ? 9 : 6) - j; c.veil(x - w / 2, yy, w, 1, '#ff9d5c', 0.6 - j * 0.09); }
      }
      lantern(c, x, y, p.size, t, p.phase);
    });
    // a jetty to watch from
    const jw = wide ? 90 : 72, jx = Math.round(s.w / 2 - jw / 2);
    c.rect(jx, pier, jw, 5, '#6a4058').rect(jx, pier, jw, 1, '#b0707a').rect(jx, pier + 5, jw, 2, '#2c1c3f');
    for (let x = jx + 7; x < jx + jw; x += 9) c.rect(x, pier + 1, 1, 4, '#43293f');
    for (const x of [jx + 6, jx + jw - 10]) c.rect(x, pier + 5, 4, s.h - pier, '#43293f').rect(x, pier + 5, 1, s.h - pier, '#8a5468');
    c.glow(s.w / 2, pier - 14, 34, '#ff9d5c', 0.16, 4);
    sitting(c, s.w / 2, pier + 1, s.coat.small, t, { back: true });
    headline(c, s, t, { kicker: 'Longest streak', value: count(Math.max(1, up)), colors: ['#fff6d0', '#ffb85c', '#e8703f'], drop: '#7a3048', label: `${f.streak.length === 1 ? 'day' : 'days in a row'}`, note: f.streak.text });
  };
}

const EMBER = { W: '#ffb040', S: '#f0803c', V: '#e0553a', U: '#ffd878', O: '#7a2230', T: '#fff0a0', P: '#ffe6a0', E: '#fff6c8', K: '#5a1424', H: '#ffffff', L: '#7a2230', N: '#7a2230', D: '#c23a40', d: '#ff8a4d', B: '#ff6a4d', G: '#fff0a0', g: '#ffb040', R: '#c23a40', 1: '#ffd878', 2: '#e0553a', 3: '#c23a40', 4: '#ff8a4d', 5: '#fff0a0', 6: '#ffffff', 7: '#fff6c8', 8: '#ffb040', 9: '#7a2230', b: '#ffb040', w: '#c23a40', l: '#ffd878', m: '#e0553a' };
/** What lives in the volcano: the same cat and fox, made of fire. Its foot is at (x, y); k is how far it is out. */
function spirit(c, x, y, art, scale, k, t, hill) {
  const rows = (t % 2.7 > 2.5 ? art.SHUT : art.SIT).slice(0, 21 + UP), n = rows.length, w = rows[0].length, y0 = Math.round(y - n * scale * Math.min(1.08, k));
  const inside = (px, py) => py < hill(px);
  c.glow(x, y - 14 * scale, 34 * scale, '#ffd06a', 0.5 * Math.min(1, k), 6);
  for (let i = 0; i < 26; i++) { // flames around it
    const u = (t * 1.3 + i * 0.618) % 1, a = ((i * 7) % 26) / 25 - 0.5, px = x + a * w * scale * 1.12 + Math.sin(t * 7 + i) * 1.5, h = (5 + (i % 5) * 2) * scale * (1 - u) * Math.min(1, k), py = y - (4 + (1 - Math.abs(a) * 1.5) * 20 + u * 9) * scale * Math.min(1, k);
    for (let j = 0; j < h; j++) if (inside(px, py - j)) c.rect(px - (1 - j / h) * scale, py - j, (1 - j / h) * 2 * scale, 1, j < h * 0.35 ? '#ffb040' : '#f0603a');
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) {
    const col = EMBER[rows[j][i]];
    if (!col) continue;
    const low = clamp((j - UP - 13) / 8), half = (w / 2) * (1 - low * 0.72) + Math.sin(t * 6 + j * 0.9) * low * 2; // it narrows to a flame where it comes out
    if (Math.abs(i + 0.5 - w / 2) > half) continue;
    for (let q = 0; q < scale * scale; q++) { const px = Math.round(x - (w * scale) / 2) + i * scale + (q % scale), py = y0 + j * scale + Math.floor(q / scale); if (inside(px, py)) c.dot(px, py, col); }
  }
}
/** The whole picture a pixel or two to the side; the edge is filled with what was there. */
function shake(c, dx) {
  if (!dx) return;
  for (let y = 0; y < c.h; y++) { const a = y * c.w, edge = c.px[dx > 0 ? a : a + c.w - 1]; c.px.copyWithin(a + Math.max(0, dx), a + Math.max(0, -dx), a + c.w - Math.max(0, dx)); c.px.fill(edge, dx > 0 ? a : a + c.w + dx, dx > 0 ? a + dx : a + c.w); }
}

/** The busiest day, on the volcano. It rumbles, it bursts, and then someone looks out. */
function eruption(s) {
  const f = s.f, wide = s.w > 300, base = s.h - s.bottom - (wide ? 24 : 36), cx = Math.round(s.w / 2), big = base - s.top > 172 ? 2 : 1, tall = Math.min(base - s.top - (big === 2 ? 112 : 92), s.w * 0.62), rim = base - tall;
  const far = layer(s, (c) => {
    sky(c, SKIES.ember, base + 6);
    c.glow(cx, rim, tall * 1.1, '#ff7a3c', 0.5, 7);
    volcano(c, cx, base + 4, tall + 4, { light: '#8a3f52', main: '#5f2b48', shade: '#3f1f3d', dark: '#2a1631', haze: '#7f2f45', lit: -1, seed: 11 });
    // lava down the gullies
    const rnd = random(5);
    for (const [dx, len, lean] of [[-3, 0.62, -0.42], [2, 0.85, 0.16], [5, 0.45, 0.62], [-1, 0.38, -0.12]]) {
      let x = cx + dx;
      for (let j = 0; j < tall * len; j++) {
        const y = rim + 3 + j, w = j < 6 ? 2 : 1 + (rnd() > 0.45 ? 1 : 0);
        x += lean * (0.45 + (j / tall) * 1.5) + (rnd() - 0.5) * 0.8;
        c.rect(x, y, w, 1, j < tall * len * 0.3 ? '#fff0a0' : j < tall * len * 0.65 ? '#ffb040' : '#f0603a');
        c.glaze(x - 1, y, '#f0603a', 0.65); c.glaze(x + w, y, '#c23a40', 0.65);
      }
    }
    const at = ridge(c, base + 6, { rise: 16, wave: 48, seed: 9, color: '#2a1233', edge: '#7f2f45' });
    trees(c, at, { color: '#2a1233', light: '#5a2442', seed: 3, every: 9, size: 5 });
    village(c, (x) => at(x) + 2, 9, dim(HOUSE, [0.62, 0.45, 0.6]), { min: 18, max: 28, gap: 26 });
    ridge(c, base + 24, { rise: 14, wave: 36, seed: 17, color: '#170a24', edge: '#4d1a38' });
  });
  const stars = starfield(s.w, s.h * 0.4, 2, 170).filter(({ x, y }) => !(y > s.top - 6 && y < s.top + 90 && Math.abs(x - cx) < Math.min(s.w / 2, 140)) && Math.hypot(x - cx, y - rim) > tall * 0.7), fy = s.h - s.bottom - 2;
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t, '#ffd9b8', '#8f5070');
    const boom = t - VOLCANO.boom, go = clamp((t - 0.3) / 0.6) * (boom < 0 ? 0.6 : 1 + 0.45 * Math.exp(-boom * 1.5));
    plume(c, cx, rim + 2, t + 30, { size: tall / 88, color: '#a0586a', shade: '#5f2f52', wind: 0.9, rate: 1.5, puffs: 11, alpha: 0.85 });
    // the fountain: glowing rocks thrown up and out
    if (go > 0) for (let i = 0; i < 46; i++) {
      const life = 1.5 + ((i * 0.37) % 1) * 0.9, u = ((t + i * 0.71) % life) / life, k = Math.floor((t + i * 0.71) / life), r = random(i * 97 + k * 13), vx = (r() - 0.5) * tall * 0.95, vy = tall * (0.45 + r() * 0.42) * go;
      const x = cx + vx * u, y = rim - vy * u * 2 + tall * 1.15 * u * u, col = u < 0.3 ? '#fff6c8' : u < 0.6 ? '#ffc04d' : '#f0603a';
      if (y > rim + cone(0, 0, 1, 1) * 0 + (Math.abs(x - cx) > tall * 0.07 ? tall - cone(x, cx, tall, tall * 0.72) : 2)) continue;
      c.dot(x, y, col); if (i % 3 === 0) c.dot(x + 1, y, col).dot(x, y + 1, '#f0603a').dot(x + 1, y + 1, '#f0603a');
    }
    c.glow(cx, rim + 1, 20 + Math.sin(t * 9) * 1.5, '#ffd06a', 0.55, 5);
    for (let i = 0; i < s.w / 9; i++) { const u = (t * 0.12 + i * 0.618) % 1; c.glaze((i * 53 + Math.sin(t + i) * 5) % s.w, base - u * (base - s.top), '#ff9d4d', 0.8 * (1 - u)); }
    // the surprise
    if (boom > 0) {
      if (boom < 0.7) { // a ring of light runs over the sky
        const r = 12 + boom * tall * 2.6, a = 1 - boom / 0.7;
        for (let i = 0; i < 150; i++) { const g = (i / 150) * Math.PI * 2, px = cx + Math.cos(g) * r, py = rim + Math.sin(g) * r * 0.8; if (py < base - cone(px, cx, tall, tall * 0.72)) { c.glaze(px, py, '#fff0a0', a); c.glaze(px + 1, py, '#ffb040', a * 0.7); } }
        c.glow(cx, rim, 20 + 50 * a, '#fff6c8', 0.8 * a, 6);
      }
      if (boom > 0.1) spirit(c, cx, rim + 4 * big, s.coat.small.art, big, bounce((boom - 0.1) / 0.55), t, (px) => base - cone(px, cx, tall, tall * 0.72) + 2);
    }
    // a small fire to sit at
    const fx = s.w / 2 + 24, k = Math.floor(t * 9) % 3;
    c.glow(fx, fy - 6, 34, '#ff9d4d', 0.32, 5);
    c.rect(fx - 7, fy - 2, 14, 2, '#6a3a3f').rect(fx - 5, fy - 4, 10, 2, '#8a4d42');
    for (const [col, w, h] of [['#f0603a', 9, 11], ['#ffb040', 6, 8], ['#fff0a0', 3, 5]]) for (let j = 0; j < h; j++) { const half = (w / 2) * (1 - j / h) ** 0.7; c.rect(fx - half + Math.sin((j + k * 2) * 1.1) * (j / h) * 1.6, fy - 4 - j, half * 2, 1, col); }
    const start = boom > 0 && boom < 0.45 ? Math.sin((boom / 0.45) * Math.PI) * 11 : 0;
    sitting(c, s.w / 2 - 14, fy - start, s.coat.small, t, { back: true, flip: true });
    if (boom > 0 && boom < 1.4) c.title(s.w / 2 - 14, fy - 54 - start - UP, '!', ['#ffffff', '#ffe066', '#ff9d4d'], { font: BIG, edge: INK });
    const rumble = clamp((t - VOLCANO.rumble) / (VOLCANO.boom - VOLCANO.rumble));
    if (rumble > 0 && boom < 0.4) shake(c, Math.round(Math.sin(t * 46) * (boom > 0 ? 2.4 * (1 - boom / 0.4) : rumble * 1.3)));
    headline(c, s, t, { kicker: 'The busiest day', value: f.day.date, colors: ['#fff6c8', '#ffb040', '#f0603a'], drop: '#5f1f3d', label: `${many(f.day.count, 'contribution')} on one ${f.day.weekday}` });
  };
}

/** The clock of the year: a ray for each hour, midnight at the top. */
function hours(s) {
  const f = s.f, wide = s.w > 300, area = s.h - s.bottom - s.top - 86, r0 = Math.min(27, Math.floor(area * 0.2)), reach = Math.min(Math.floor(s.w / 2 - r0 - 19), Math.floor(area / 2 - r0 - 14), 64);
  const cx = Math.round(s.w / 2), cy = s.top + 84 + Math.round(area / 2), most = Math.max(...f.hours.list), night = f.hours.peak >= 18 || f.hours.peak < 6;
  const far = layer(s, (c) => {
    sky(c, SKIES.violet, s.h);
    for (let i = Math.ceil(s.w / 74); i >= 0; i--) cloud(c, i * 74 - 30, s.h + 6 - (i % 3) * 5, 96 + (i % 2) * 22, '#8d4ba4', '#743a90', '#52267a', 12 + i);
    for (let i = Math.ceil(s.w / 88); i >= 0; i--) cloud(c, i * 88 - 50, s.h + 14 - (i % 2) * 5, 112, '#b56ab8', '#96529f', '#6a3288', 32 + i);
    c.glow(cx, cy, r0 + reach + 26, '#ffb0e0', 0.22, 6);
  });
  const stars = openStars(s, far, SKIES.violet, s.h, 14, 110).filter(({ x, y }) => Math.hypot(x - cx, y - cy) > r0 + reach + 14);
  const R = r0 + 5 + reach, dial = new Canvas(R * 2 + 12, R * 2 + 12);
  let settled = false;
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t, '#ffeaff', '#a880d8');
    if (settled && t > 2.4) c.paste(dial, cx - R - 6, cy - R - 6); else {
    for (let a = 0; a < 24; a++) { const g = (a / 24) * Math.PI * 2; c.dot(Math.round(cx + Math.cos(g) * (R + 2)), Math.round(cy + Math.sin(g) * (R + 2)), a % 6 === 0 ? '#ffffff' : '#c99be8'); }
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y);
      if (d < r0 + 4 || d > R) continue;
      let h = ((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2)) * 24;
      if (h < 0) h += 24;
      const i = Math.floor(h) % 24, off = Math.abs(h - Math.floor(h) - 0.5) * (Math.PI * 2 / 24) * d;
      if (off > (Math.PI * 2 / 24) * d * 0.5 - 0.9) continue;
      const k = ease((t - HOURS.from - i * HOURS.step) / 0.5), len = 3 + (f.hours.list[i] / most) * (reach - 3) * k;
      if (d > r0 + 4 + len) { if ((x + y) % 4 === 0 && (x - y) % 4 === 0) c.glaze(cx + x, cy + y, '#8a5ab8', 0.6); continue; }
      const day = i >= 6 && i < 18, hot = i === f.hours.peak && t > HOURS.peak;
      const col = hot ? ['#fff6d0', '#ffd45c', '#ff9d4d'] : day ? ['#ffd9b0', '#f59a72', '#c9627c'] : ['#cfe0ff', '#8f9ff0', '#6266c9'];
      c.dot(cx + x, cy + y, off > (Math.PI * 2 / 24) * d * 0.5 - 1.9 ? col[2] : d > r0 + 2 + len ? '#ffffff' : (d - r0) / reach > 0.5 ? col[0] : col[1]);
    }
    if (t > 2.4) {
      settled = true;
      for (let y = 0; y < dial.h; y++) for (let x = 0; x < dial.w; x++) { const X = x + cx - R - 6, Y = y + cy - R - 6; if (Math.hypot(X - cx, Y - cy) < R + 5 && c.get(X, Y) !== far.get(X, Y)) dial.dot(x, y, c.get(X, Y)); }
    }
    }
    // the middle: a moon or a sun to sit in
    c.disc(cx, cy, r0 + 1, INK).disc(cx, cy, r0, night ? '#d9c9f5' : '#ffd45c').disc(cx - 1, cy - 1, r0 - 2, night ? '#f3ebff' : '#ffe9a0');
    if (night) for (const [x, y, k] of [[-0.55, -0.45, 0.16], [0.6, -0.2, 0.2], [-0.6, 0.35, 0.12]]) c.disc(cx + x * r0, cy + y * r0, k * r0, '#d9c9f5');
    c.sprite(cx - 14, cy - 15 - UP, (t % 4.3 > 4.1 ? s.coat.small.art.SHUT : s.coat.small.art.SIT).slice(0, 32 + UP), s.coat.small);
    c.cat = [Math.round(cx) - 14, Math.round(cy) - 15, 28, 32];
    // twelve at the top with a moon, twelve at the foot with a sun
    c.otext(cx, cy - R - 14, '12', '#ffffff', INK, BODY, 0.5); c.otext(cx, cy + R + 7, '12', '#ffffff', INK, BODY, 0.5);
    c.disc(cx + 13, cy - R - 10, 3.6, '#d9c9f5').disc(cx + 15, cy - R - 11.5, 3, far.get(cx + 24, cy - R - 10));
    c.disc(cx + 13, cy + R + 10.5, 3, '#ffd45c'); for (const [dx, dy] of [[0, -5], [0, 5], [-5, 0], [5, 0]]) c.dot(cx + 12.5 + dx, cy + R + 10 + dy, '#ffd45c');
    if (cx + R + 11 <= s.w) { c.otext(cx + R + 8, cy - 3, '6', '#ffffff', INK, BODY, 0.5); c.otext(cx - R - 7, cy - 3, '6', '#ffffff', INK, BODY, 0.5); }
    headline(c, s, t, { kicker: 'Most commits land around', value: f.hours.text, colors: LILAC, drop: '#4a2278', label: `${count(f.hours.from)}${f.hours.capped ? '+' : ''} public commits, ${f.hours.utc ? 'in UTC' : 'local time'}` });
  };
}

/** A wall of the room, for the screens indoors. */
function room(c, floor, { wall = '#33706b', stripe = '#2f6863', wood = '#27504f', trim = '#d9c7a2', k = [0.62, 0.66, 0.86] } = {}) {
  const T = (x) => tone(x, k);
  c.rect(0, 0, c.w, floor, T(wall));
  for (let x = Math.floor((c.w / 2) % 16) - 16; x < c.w; x += 16) c.rect(x, 0, 8, floor, T(stripe));
  const y = floor - 34;
  c.rect(0, y, c.w, 34, T(wood)).rect(0, y, c.w, 2, T(trim)).rect(0, y + 2, c.w, 1, T('#1d403f'));
  for (let x = Math.floor((c.w / 2) % 26) - 26; x < c.w; x += 26) c.frame(x + 3, y + 7, 20, 20, T('#1d403f')).rect(x + 4, y + 26, 19, 1, T('#3f7a74'));
  c.rect(0, floor - 3, c.w, 3, T(trim)).rect(0, floor - 1, c.w, 1, T('#8f7f5f'));
  // tiles
  const horizon = floor - 60, cs = ['#c97f5e', '#b86c4e', '#f0dcb4', '#4c8079', '#8a4a34'].map((x) => hex2(T(x)));
  for (let yy = floor; yy < c.h; yy++) {
    const d = yy - horizon;
    for (let x = 0; x < c.w; x++) {
      const u = ((x + 0.5 - c.w / 2) / d) * 3.4 + 0.5, v = 640 / d, iu = Math.floor(u), iv = Math.floor(v), fu = Math.abs(u - iu - 0.5), fv = Math.abs(v - iv - 0.5);
      let q = (iu + iv) & 1 ? cs[0] : cs[1];
      if (fu + fv < 0.17) q = cs[2]; else if (fu + fv < 0.3) q = cs[3]; else if (fu + fv > 0.84) q = cs[2]; else if (Math.max(fu, fv) > 0.465) q = cs[4];
      c.px[yy * c.w + x] = q;
    }
  }
  c.rect(0, floor, c.w, 1, T('#8a4a34'));
}
const hex2 = (v) => (typeof v === 'number' ? v : hex(v));

function lamp(c, x, y, h) {
  c.rect(x - 1, y - h, 2, h, '#4a4166').rect(x - 1, y - h, 1, h, '#7a6f9c').rect(x - 6, y - 2, 12, 2, '#4a4166').rect(x - 6, y - 2, 12, 1, '#7a6f9c');
  for (let j = 0; j < 13; j++) c.rect(x - 5 - j * 0.55, y - h - 13 + j, 10 + j * 1.1, 1, j < 1 ? '#ffd9a0' : j > 11 ? '#fff2c2' : j % 4 === 3 ? '#e8906a' : '#f3a878');
}

/** The languages, as a pile of books with someone asleep on top. */
function books(s) {
  const f = s.f, wide = s.w > 300, list = f.languages, floor = s.h - s.bottom + (wide ? 2 : -6), desk = floor - (wide ? 20 : 30);
  const bh = Math.min(20, Math.max(13, Math.floor((desk - s.top - 104) / list.length))), full = Math.min(s.w - 34, 210), cx = s.w / 2, lx = wide ? cx + full / 2 + 34 : s.w - 13;
  const far = layer(s, (c) => {
    room(c, floor);
    // a window on the night
    const ww = wide ? 74 : 0;
    if (ww) for (const x of [Math.round(s.w * 0.1), Math.round(s.w * 0.9) - ww]) {
      const y = s.top + 12, h = 74;
      const v = new Canvas(ww, h); sky(v, SKIES.night, h); if (x < s.w / 2) moon(v, 20, 22, 8); else for (const q of starfield(ww, 50, 7, 160)) v.dot(q.x, q.y, '#dfe6ff'); ridge(v, h - 4, { rise: 14, wave: 24, seed: x, color: '#1c2d5e' });
      c.rect(x - 4, y - 4, ww + 8, h + 8, '#8f7f86').rect(x - 4, y - 4, ww + 8, 1, '#c9b8b0').rect(x - 7, y + h + 4, ww + 14, 3, '#a8968f').paste(v, x, y).rect(x + ww / 2 - 1, y, 2, h, '#8f7f86').rect(x, y + h / 2 - 1, ww, 2, '#8f7f86');
    }
    c.rect(0, desk, s.w, 5, '#b0785a').rect(0, desk, s.w, 1, '#e0a87c').rect(0, desk + 5, s.w, 2, '#5f3a44').rect(0, desk + 7, s.w, floor - desk - 7, '#7a4d4a');
    lamp(c, lx, desk, wide ? 46 : 40);
    c.glow(lx, desk - (wide ? 46 : 40), wide ? 120 : 90, '#ffcf8a', 0.42, 7);
    for (let x = 14; x < s.w; x += 46) c.rect(x, desk + 9, 38, Math.max(0, floor - desk - 11), '#8f5f54').rect(x + 15, desk + 9 + Math.floor((floor - desk - 11) / 2), 8, 2, '#e0a87c');
  });
  const items = list.map((l, i) => ({ ...l, w: Math.max(74, Math.round(full * (1 - i * 0.105))), dx: [0, 5, -4, 3, -2][i], color: LANGUAGE_COLORS[l.name] ?? '#8f98b8' }));
  return (c, t) => {
    c.copy(far);
    let y = desk;
    items.forEach((b, i) => {
      const k = clamp((t - BOOKS.at(i)) / BOOKS.secs), yy = y - bh - Math.round((1 - k) * (y - bh + 30)), x = Math.round(cx - b.w / 2 + b.dx), h = bh - 1;
      if (k > 0) {
        const lite = mix(b.color, '#ffffff', 0.35), dark = mix(b.color, '#1a1233', 0.45), deep = mix(b.color, '#1a1233', 0.7);
        c.rrect(x - 1, yy - 1, b.w + 2, h + 2, deep, 1).rect(x, yy, b.w, h, b.color).rect(x, yy, b.w, 2, lite).rect(x, yy + h - 2, b.w, 2, dark);
        // pages at the open end, bands on the spine
        const p = i % 2 ? x : x + b.w - 7;
        c.rect(p, yy + 2, 7, h - 4, '#f4ead2'); for (let j = 3; j < h - 3; j += 2) c.rect(p, yy + j, 7, 1, '#d6c6a4');
        const q = i % 2 ? x + b.w - 6 : x + 4; c.rect(q, yy + 2, 2, h - 4, '#ffe29a');
        const share = b.share < 0.01 ? 'under 1%' : `${Math.round(b.share * 100)}%`, L = i % 2 ? x + 13 : x + 11, R = i % 2 ? x + b.w - 11 : x + b.w - 12, ty = yy + Math.floor((h - 7) / 2);
        c.text(L + 1, ty + 1, fit(b.name, R - L - width(share) - 6), deep); c.text(L, ty, fit(b.name, R - L - width(share) - 6), '#ffffff');
        c.rtext(R + 1, ty + 1, share, deep); c.rtext(R, ty, share, '#fff3c4');
      }
      y -= bh;
    });
    const all = BOOKS.at(items.length) + 0.1875;
    if (t > all) { const k = clamp((t - all) / 0.3); sleeping(c, cx, y + 1 - Math.round((1 - k) * 60), s.coat.small, k < 1 ? 0 : t); }
    const share = list[0].share;
    headline(c, s, t, { kicker: 'Top language', value: list[0].name, colors: GOLD, label: share > 0.995 ? 'All public commits' : `${Math.round(share * 100)}% of public commits`, note: "by each repo's main language" });
  };
}

/** The repository with the most commits, as an arcade machine. */
function arcade(s) {
  const f = s.f, r = f.top, wide = s.w > 300, floor = s.h - s.bottom - (wide ? 8 : 16), cw = Math.min(104, Math.round(s.w * 0.56)), chh = Math.min(floor - s.top - 74, Math.round(cw * 1.55)), cx = Math.round(s.w / 2), top = floor - chh;
  const body = LANGUAGE_COLORS[r.language] ?? '#7a83c4', side = mix(body, '#1a1233', 0.55), deep = mix(body, '#0c0820', 0.75), lite = mix(body, '#ffffff', 0.4);
  const machine = (c, x, w, y0, h, colors, on) => {
    const [bo, si, de, li] = colors, mh = Math.round(h * 0.13), sy = y0 + mh + 5, sh = Math.round(h * 0.42), py = sy + sh + 4, ph = Math.round(h * 0.13);
    c.rrect(x - 2, y0 - 2, w + 4, h + 2, de, 2).rrect(x, y0, w, h, si, 2).rect(x, y0 + 3, 5, h - 3, bo).rect(x + w - 5, y0 + 3, 5, h - 3, bo).rect(x, y0 + 3, 1, h - 3, li);
    c.rrect(x + 3, y0 + 2, w - 6, mh, de, 1);
    c.rect(x + 7, sy - 1, w - 14, sh + 2, de);
    // the panel leans out
    for (let j = 0; j < ph; j++) c.rect(x - 1 - j * 0.4, py + j, w + 2 + j * 0.8, 1, j === 0 ? li : j < ph - 2 ? mix(bo, '#1a1233', 0.25) : de);
    c.rect(x + 9, py + ph + 5, w - 18, h - (py - y0) - ph - 9, de).rect(x + 10, py + ph + 6, w - 20, h - (py - y0) - ph - 11, si);
for (const q of [x + 14, x + w - 20]) c.rect(q, py + ph + 11, 6, 9, de).rect(q + 2, py + ph + 14, 2, 4, on ? '#ff6f7d' : '#4a3050');
    return { mx: x + 3, my: y0 + 2, mw: w - 6, mh, sx: x + 8, sy, sw: w - 16, sh, py, ph };
  };
  let m;
  const far = layer(s, (c) => {
    sky(c, ['#0d0a26', '#15103a', '#20164f', '#2c1c60'], floor);
    // neon on the back wall
    for (let x = cx % 24; x < s.w; x += 24) c.rect(x, 0, 1, floor, '#1c1444');
    for (let y = 12; y < floor; y += 24) c.rect(0, y, s.w, 1, '#1c1444');
    for (let yy = floor; yy < c.h; yy++) for (let x = 0; x < c.w; x++) {
      const d = yy - floor + 9, u = (x - cx) / d * 5, v = 160 / d, on = Math.abs(u - Math.round(u)) < 0.35 / Math.sqrt(d) + 0.03 || Math.abs(v - Math.round(v)) < 0.06 + 0.4 / d;
      c.dot(x, yy, on ? '#b14fd0' : '#1a0f3d');
    }
    c.rect(0, floor - 2, s.w, 2, '#ff6fc8').rect(0, floor - 3, s.w, 1, '#7a2f7c');
    c.veil(0, floor, s.w, 5, '#ff6fc8', 0.3);
    for (const side2 of [-1, 1]) for (let k = 1; k < 5; k++) {
      const w2 = Math.round(cw * 0.72), x = Math.round(cx + side2 * (cw * 0.5 + 12 + (k - 1) * (w2 + 12)) - (side2 < 0 ? w2 : 0));
      if (x > s.w || x + w2 < 0) continue;
      const hue = ['#4a58c9', '#22a89e', '#c04a7a', '#7049ba'][(k + (side2 > 0 ? 1 : 0)) % 4], q = [mix(hue, '#15103a', 0.6), mix(hue, '#0d0a26', 0.75), '#0a0720', mix(hue, '#15103a', 0.35)];
      const g = machine(c, x, w2, floor - Math.round(chh * 0.74), Math.round(chh * 0.74), q, false);
      c.rect(g.sx, g.sy, g.sw, g.sh, mix(hue, '#0a0720', 0.72)); for (let j = 0; j < g.sh; j += 3) c.rect(g.sx, g.sy + j, g.sw, 1, mix(hue, '#0a0720', 0.82));
      c.rect(g.mx + 2, g.my + 2, g.mw - 4, g.mh - 4, mix(hue, '#0a0720', 0.3));
    }
    m = machine(c, cx - Math.round(cw / 2), cw, top, chh, [body, side, deep, lite], true);
  });
  const gem = ['..XXXX..', '.XLLXXX.', 'XLXXXXDX', '.XXXXDX.', '..XXDX..', '...XX...'];
  return (c, t) => {
    c.copy(far);
    // the lit sign
    const flick = t < 0.9 && Math.floor(t * 14) % 3 === 0;
    c.glow(cx, m.my + m.mh / 2, cw * 0.75, lite, flick ? 0.1 : 0.3, 5);
    c.rect(m.mx + 1, m.my + 1, m.mw - 2, m.mh - 2, flick ? deep : '#fff2c4').rect(m.mx + 1, m.my + m.mh - 3, m.mw - 2, 2, flick ? deep : '#ffc94d');
    if (!flick) c.ctext(cx, m.my + Math.round((m.mh - 8) / 2), fit(r.name, m.mw - 6), INK);
    for (let i = 0; i < m.mw; i += 5) c.dot(m.mx + i, m.my, Math.floor(t * 6 + i / 5) % 2 ? '#ffe29a' : '#8a5a3c').dot(m.mx + i, m.my + m.mh - 1, Math.floor(t * 6 + i / 5) % 2 ? '#8a5a3c' : '#ffe29a');
    // the game
    c.rect(m.sx, m.sy, m.sw, m.sh, '#070b1f');
    const rnd = random(4);
    for (let i = 0; i < 26; i++) { const sp = 6 + rnd() * 16; c.dot(m.sx + Math.floor(rnd() * m.sw), m.sy + Math.floor((rnd() * m.sh + t * sp) % m.sh), rnd() > 0.5 ? '#46589a' : '#8f9ff0'); }
    const done = ease((t - ARCADE.from) / ARCADE.secs), num = count(done * r.commits), nf = width(num, HUGE) < m.sw - 8 && m.sh > 56 ? HUGE : BIG;
    c.ctext(cx, m.sy + 4, 'COMMITS', '#7df5a5');
    c.title(cx, m.sy + 15, num, ['#fff6d0', '#ffd45c', '#ff9d4d'], { font: nf, edge: '#2a1140' });
    const ey = m.sy + 15 + capHeight(nf) + 9;
    for (let k = 0; k < 3; k++) if (ey + 6 < m.sy + m.sh - 3) c.sprite(cx - 22 + k * 18, ey + (Math.floor(t * 3) % 3 === k ? -1 : 0), gem, { X: ['#ff6fc8', '#6fe0ea', '#b9ec74'][k], L: '#ffffff', D: ['#a83a8a', '#2b8f90', '#5fae58'][k] });
    for (let j = 1; j < m.sh; j += 3) c.veil(m.sx, m.sy + j, m.sw, 1, '#070b1f', 0.28);
    c.glow(cx, m.sy + m.sh / 2, cw * 0.8, '#8fb4ff', 0.12, 4);
    // stick and buttons
    const js = Math.round(Math.sin(t * 5) * 2);
    c.rect(cx - cw * 0.28, m.py - 1, 2, 6, '#d6d9ea').disc(cx - cw * 0.28 + 1 + js, m.py - 3, 3, '#ff5f6d').dot(cx - cw * 0.28 + js, m.py - 4, '#ffd0d4');
    ['#ffe066', '#6fe0ea', '#ff6fc8'].forEach((q, i) => c.disc(cx + cw * 0.14 + i * 9, m.py + 5 - i, 3, deep).disc(cx + cw * 0.14 + i * 9, m.py + 4 - i + (Math.floor(t * 4) % 3 === i ? 1 : 0), 2.6, q));
    // the player, on a stool
    const sy = s.h - s.bottom + (wide ? 6 : 2), sx = cx - (wide ? 0 : 0);
    c.rect(sx - 13, sy - 14, 26, 4, '#ff6f9d').rect(sx - 13, sy - 14, 26, 1, '#ffc0d4').rect(sx - 13, sy - 10, 26, 1, '#7a2f5c').rect(sx - 2, sy - 9, 4, 9, '#8f98c8').rect(sx - 10, sy, 20, 2, '#5a628f');
    sitting(c, sx, sy - 13, s.coat.small, t, { back: true });
    const own = r.owner.toLowerCase() === f.user.toLowerCase();
    headline(c, s, t, { kicker: 'Most commits went to', value: r.name, colors: ROSE, drop: '#6d2150', label: own ? (r.stars > 0 ? `${many(r.stars, 'star')} on it today` : undefined) : `by ${r.owner}${r.stars > 0 ? `, ${many(r.stars, 'star')}` : ''}` });
  };
}

/** A shelf of cups for the rest. */
function cups(s) {
  const f = s.f, wide = s.w > 300, all = [
    [f.active, 'active day', 'active days'], [f.pulls, 'pull request', 'pull requests'], [f.newRepos, 'new repo', 'new repos'],
    [f.languageCount > 1 ? f.languageCount : 0, 'language', 'languages'], [f.issues, 'issue', 'issues'], [f.reviews, 'review', 'reviews'],
  ].map(([n, one, more], i) => ({ n, label: n === 1 ? one : more, metal: METAL[i] })).filter((x) => x.n > 0);
  const cols = wide ? Math.min(6, all.length) : Math.min(2, all.length), list = all.slice(0, wide ? cols : Math.max(1, Math.floor(all.length / 2)) * 2), rows = Math.ceil(list.length / cols);
  const y0 = s.top + (wide ? 30 : 18), floor = s.h - s.bottom - (wide ? 6 : 10), rh = Math.min(100, Math.floor((floor - 34 - y0) / rows)), cw = Math.min(wide ? 74 : 84, Math.floor((s.w - 12) / cols)), scale = rh > 88 && cw > 60 ? 2 : 1;
  const x0 = s.w / 2 - (cw * cols) / 2, yy = (r) => y0 + rh * (r + 1) - (wide ? 26 : 24);
  const far = layer(s, (c) => {
    room(c, floor, { wall: '#7a4660', stripe: '#734059', wood: '#4d2a48', trim: '#e0b48a', k: [0.82, 0.78, 0.92] });
    c.glow(s.w / 2, y0 + rh * rows * 0.4, Math.min(s.w * 0.6, 240), '#ffcf8a', 0.24, 6);
    for (let r = 0; r < rows; r++) {
      const y = yy(r);
      c.rect(x0 - 2, y, cw * cols + 4, 5, '#c98f58').rect(x0 - 2, y, cw * cols + 4, 1, '#f0c08a').rect(x0 - 2, y + 5, cw * cols + 4, 2, '#5f3340').veil(x0 + 2, y + 7, cw * cols - 4, 3, '#1a1233', 0.3);
    }
  });
  return (c, t) => {
    c.copy(far);
    list.forEach((it, i) => {
      const k = clamp((t - CUPS.at(i)) / 0.35);
      if (k <= 0) return;
      const cx = x0 + cw * ((i % cols) + 0.5), y = yy(Math.floor(i / cols)), [L, H, M, O] = it.metal, up = Math.round((1 - bounce(k)) * 40);
      c.glow(cx, y - 14 * scale, 26 * scale, H, 0.3, 4);
      c.sprite(cx - 12 * scale, y - 21 * scale - up, CUP, { L, H, M, O, B: mix(O, H, 0.25) }, { scale });
      const gl = (t * 0.7 + i * 0.37) % 2.4;
      if (gl < 0.35 && k >= 1) { const g = cx + (-6 + gl * 30) * scale; for (let j = 0; j < 9 * scale; j++) if (Math.abs(g - cx) < 7 * scale) c.glaze(g - j * 0.5, y - 20 * scale + j, '#ffffff', 0.7); }
      const num = count(it.n);
      if (width(num, BIG) < cw - 10) c.title(cx, y - 21 * scale - 19 - up * 0.4, num, [L, H, M], { font: BIG, edge: INK }); else c.otext(cx, y - 21 * scale - 12, num, L, INK, BODY, 0.5);
      if (k >= 1) c.otext(cx, y + 11, fit(it.label, cw + 6), '#ffffff', INK, BODY, 0.5);
    });
    sitting(c, wide ? s.w / 2 : s.w * 0.5, s.h - s.bottom + (wide ? 5 : 3), s.coat.small, t);
    c.otext(s.w / 2, s.top, 'Also on the shelf', '#ffffff', INK, BODY, 0.5);
  };
}

// --------------------------------------------------------------- the card ---
const PHOTOS = new WeakMap();
/** The profile photo with its top left at (x, y): always all of it, and finer than what is around it. */
export function photo(c, x, y, face, side) {
  if (!PHOTOS.has(face)) PHOTOS.set(face, new Canvas(face.rows.length, face.rows.length).sprite(0, 0, face.rows, face.colors));
  return lay(c, x, y, side, side, PHOTOS.get(face));
}

/** The year on one card: what gets shared. Sized to the box it is given. */
export function card(c, s, x, y, w, h, t = 99, url = '') {
  const f = s.f, wide = w > h * 1.25, p = 6;
  // a ticket with a stitched edge
  c.rrect(x - 2, y - 2, w + 4, h + 6, '#120b2b', 3).rrect(x - 1, y - 1, w + 2, h + 2, '#ffd98a', 3).rrect(x, y, w, h, '#241a4f', 2);
  for (let i = x + 4; i < x + w - 4; i += 4) c.rect(i, y + 2, 2, 1, '#5a4590').rect(i, y + h - 3, 2, 1, '#5a4590');
  for (let j = y + 4; j < y + h - 4; j += 4) c.rect(x + 2, j, 1, 2, '#5a4590').rect(x + w - 3, j, 1, 2, '#5a4590');
  // the picture gets what the words leave over; a wide card's is as wide as the photo in it
  const high = h - 2 * p, beside = f.face ? Math.max(48, Math.min(96, high - 36)) : 96;
  const nf = width(f.user, BIG) <= (wide ? w - 2 * p - beside - 14 : w - 2 * p - 8) ? BIG : BODY, words = (r) => 5 + (nf === BIG ? 20 : 13) + 39 + r * 22 + 27;
  let rows = 2;
  while (rows > 0 && h - 2 * p - words(rows) < 52) rows--;
  const pw = wide ? beside : w - 2 * p, ph = wide ? high : Math.max(40, Math.min(96, h - 2 * p - words(rows)));
  const v = new Canvas(pw, ph);
  sky(v, SKIES.dusk, ph);
  if (wide) { if (ph > 110) fireworks(v, 41.2, { y: 0, h: ph * 0.3, every: 1.1, seed: 4, size: 0.7 }); } else {
    volcano(v, pw * (f.face ? 0.8 : 0.18), ph, ph * 0.62, { light: '#c0708f', main: '#8f4f86', shade: '#653a74', dark: '#452a60', haze: '#a85a86' });
    fireworks(v, 40 + (t > 90 ? 0.9 : t), { x: pw * 0.55, w: pw * 0.5, y: 0, h: ph * 0.75, every: 1.1, seed: 12, size: 0.8 });
  }
  const px = x + p, py = y + p;
  if (f.face && wide) { // the photo stands at the foot, and the cat and fox sits on its frame
    const top = ph - pw;
    photo(v, 0, top, f.face, pw);
    v.rect(0, top - 3, pw, 1, INK).rect(0, top - 2, pw, 1, '#ffd98a').rect(0, top - 1, pw, 1, INK);
    sitting(v, pw * 0.62, top - 2, s.coat.small, t);
  } else if (f.face) { // or side by side
    photo(v, 0, 0, f.face, ph);
    v.rect(ph, 0, 1, ph, INK).rect(ph + 1, 0, 1, ph, '#ffd98a').rect(ph + 2, 0, 1, ph, INK);
    sitting(v, ph + 2 + (pw - ph - 2) * 0.42, ph - 1, s.coat.small, t);
  } else {
    v.sprite(wide ? 0 : Math.round(pw / 2 - 40), wide ? Math.max(-7, ph - 96) : -5, PORTRAIT, { ...s.coat.portrait, '.': undefined });
    v.cat = [0, 0, pw, ph];
  }
  c.cat = [v.cat[0] + px, v.cat[1] + py, v.cat[2], v.cat[3]];
  c.rect(px - 1, py - 1, pw + 2, ph + 2, '#120b2b').paste(v, px, py);
  if (v.fine) c.fine = { ...v.fine, x: v.fine.x + px, y: v.fine.y + py };
  // words
  const lx = wide ? px + pw + 9 : x + p + 1, rw = wide ? x + w - p - 3 - lx : w - 2 * p - 2;
  let yy = wide ? py + 1 : py + ph + 5;
  const name = fit(f.user, rw - 2, nf);
  if (nf === BIG) c.title(lx + 1, yy, name, ICE, { font: BIG, edge: INK, align: 0 }); else c.text(lx, yy + 1, name, '#bdeef0');
  yy += nf === BIG ? 20 : 13;
  const num = count(f.total), hf = width(num, HUGE) < rw - 62 ? HUGE : BIG;
  const nx = lx + 2;
  c.title(nx, yy, num, GOLD, { font: hf, edge: INK, align: 0, drop: hf === HUGE ? '#7a3a5c' : null });
  const wx = nx + width(num, hf) + (hf === HUGE ? 8 : 6), wy = yy + (hf === HUGE ? 8 : 0);
  c.text(wx, wy, fit(f.total === 1 ? 'contribution' : 'contributions', x + w - p - wx), '#ffffff'); c.text(wx, wy + 10, `in ${f.year}`, '#b8a8e8');
  yy += capHeight(hf) + (hf === HUGE ? 11 : 9);
  // four facts, two by two
  const cells = [
    f.streak && ['Streak', many(f.streak.length, 'day')], f.month && ['Top month', f.month.name], f.languages && ['Language', f.languages[0].name], f.top && ['Top repo', f.top.name],
    f.day && ['Busiest day', f.day.date], ['Active', many(f.active, 'day')],
  ].filter(Boolean), cw2 = Math.floor(rw / 2), ch = 22;
  const foot = 0, heat = 3 * 7 + 1, space = y + h - p - yy - heat - 2 - foot;
  const nrow = Math.min(Math.ceil(cells.length / 2), wide ? 3 : rows, Math.max(0, Math.floor((space + 3) / ch)));
  cells.slice(0, nrow * 2).forEach(([k, val], i) => {
    const qx = lx + (i % 2) * cw2, qy = yy + Math.floor(i / 2) * ch;
    c.text(qx, qy, k, '#b8a8e8'); c.text(qx, qy + 10, fit(val, cw2 - 4), '#ffffff');
  });
  yy += nrow * ch + 1;
  // the year, day by day
  const lv = levels(f.days), first = new Date(Date.UTC(f.year, 0, 1)).getUTCDay(), HEAT = ['#35286a', '#7a4a7c', '#c8686f', '#ffa95c', '#fff0a8'], gx = lx, step = 3;
  const cols = 53, gw = cols * step, px0 = wide ? gx : Math.round(x + w / 2 - gw / 2), gy = y + h - p - heat - 1;
  if (gw <= rw + 6) f.days.forEach((_, i) => { const d = i + first; c.rect(px0 + Math.floor(d / 7) * step, gy + (d % 7) * step, 2, 2, HEAT[lv[i]]); });
  void url;
}

/** The last screen: dawn, fireworks and the card. */
function finale(s) {
  const wide = s.w > 300, base = s.h - (wide ? 40 : 60);
  const far = layer(s, (c) => {
    sky(c, SKIES.dawn, base + 8);
    cloud(c, s.w * (wide ? 0.04 : -0.08), base - 30, puff(s, 0.5, 120), '#fff0d0', '#ffc9a8', '#e09aa8', 4);
    cloud(c, s.w * 0.62, base - 56, puff(s, 0.46, 92), '#ffe9d0', '#f7b8a8', '#cf90ac', 9);
    volcano(c, s.w * (wide ? 0.84 : 0.8), base, Math.min(s.h * 0.4, 120), { light: '#d8a0b0', main: '#a57fa5', shade: '#7f6796', dark: '#5f5584', haze: '#e8b0a8', lit: -1 });
    ridge(c, base + 4, { rise: 14, wave: 56, seed: 6, color: LAND.dawn.far, edge: '#ffd3a3' });
    const at = ridge(c, base + 10, { rise: 12, wave: 40, seed: 9, color: LAND.dawn.mid });
    trees(c, at, { color: LAND.dawn.mid, light: '#8fa59f', seed: 3, every: 10, size: 5 });
    village(c, at, 15, { roof: '#b8605a', roofLight: '#f0957a', roofDark: '#7f4055', wall: '#e8cdb0', wood: '#7a5058' }, { min: 20, max: 32, gap: 16 });
    paddies(c, base + 14, { bank: '#4f7a5a', bankLight: '#9fc07a', water: '#f0b0a0', shine: '#fff0c8', plant: '#5f9a5f' }, 0, 3);
  });
  const stars = openStars(s, far, SKIES.dawn, base + 8, 3, 300, 0).filter(({ y }) => y < s.h * 0.35), fit2 = cardBox(s);
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t, '#ffffff', '#b0b8e0');
    fireworks(c, t + (s.still ? 0.35 : 0), { y: 0, h: s.h * 0.42, every: 0.8, seed: 21 });
    const k = bounce((t - 0.15) / 0.5), [x, y, w, h] = fit2;
    if (t > 0.15) card(c, s, x, y + Math.round((1 - k) * s.h), w, h, t);
  };
}
/** Where the card goes on the last screen. */
export function cardBox(s) {
  const room = s.h - s.top - s.bottom;
  if (s.w > 300) { const h = Math.min(152, room - 4), w = Math.min(312, s.w - 40); return [Math.round(s.w / 2 - w / 2), Math.round(s.top + (room - h) / 2), w, h]; }
  const w = Math.min(176, s.w - 10), h = Math.min(s.f.face ? 243 : 224, room - 4); // a photo of 96 rows needs the more
  return [Math.round(s.w / 2 - w / 2), Math.round(s.top + (room - h) / 2), w, h];
}

/** Nothing to count this year. */
function quiet(s) {
  const base = s.h - s.bottom - 26;
  const far = layer(s, (c) => {
    sky(c, SKIES.night, base + 4);
    moon(c, s.w * 0.72, s.top + 104, 17);
    ridge(c, base, { rise: 26, wave: 60, seed: 3, color: LAND.night.far, edge: LAND.night.edge });
    const at = ridge(c, base + 5, { rise: 12, wave: 42, seed: 7, color: LAND.night.mid });
    trees(c, at, { color: LAND.night.mid, light: LAND.night.far, seed: 2, every: 10, size: 5 });
    village(c, at, 3, dim(HOUSE, NIGHT), { min: 18, max: 30, gap: 24 });
    ridge(c, base + 30, { rise: 22, wave: 70, seed: 31, color: LAND.night.near, edge: '#2c4478' });
  });
  const stars = openStars(s, far, SKIES.night, base + 4, 5, 100);
  return (c, t) => {
    c.copy(far);
    twinkle(c, stars, t);
    c.glow(s.w / 2, s.h - s.bottom - 6, 46, '#8fb4ff', 0.3, 5);
    sleeping(c, s.w / 2, s.h - s.bottom + 2, s.coat.small, t);
    headline(c, s, t, { kicker: s.f.user, value: 'A quiet year', small: true, colors: ICE, label: `No contributions to show for ${s.f.year}`, note: 'Work in private repositories stays private, so it may simply not show here.' });
  };
}

// ------------------------------------------------------------------ in order ---
const ALL = [
  ['cover', cover, 6, () => true, (f) => `${f.user}: ${f.year}, a year on GitHub.`],
  ['days', town, 6, () => true, (f) => `${many(f.total, 'contribution')} in ${f.year}, on ${many(f.active, 'day')}.`],
  ['month', garden, 6, (f) => f.month, (f) => `The biggest month was ${f.month.name}, with ${many(f.month.count, 'contribution')}.`],
  ['streak', lanterns, 6, (f) => f.streak?.length > 1, (f) => `Longest streak: ${f.streak.length} days in a row, ${f.streak.text}.`],
  ['day', eruption, 6, (f) => f.day && f.total > 1, (f) => `The busiest day was ${f.day.weekday}, ${f.day.date}, with ${many(f.day.count, 'contribution')}.`],
  ['hours', hours, 6, (f) => f.hours, (f) => `The busiest hour starts at ${f.hours.text}, ${f.hours.utc ? 'in UTC' : 'local time'}, from ${count(f.hours.from)} public commits.`],
  ['languages', books, 6, (f) => f.languages, (f) => `Languages by public commits: ${f.languages.map((l) => `${l.name} ${l.share < 0.01 ? 'under 1' : Math.round(l.share * 100)}%`).join(', ')}.`],
  ['repo', arcade, 6, (f) => f.top, (f) => `Most commits went to ${f.top.name}: ${count(f.top.commits)}.${f.top.stars ? ` It has ${many(f.top.stars, 'star')} today.` : ''}`],
  ['shelf', cups, 6, (f) => [f.active, f.pulls, f.newRepos, f.issues, f.reviews].filter((n) => n > 0).length > 1, (f) => `Also: ${[[f.active, 'active day'], [f.pulls, 'pull request'], [f.newRepos, 'new repository', 'new repositories'], [f.issues, 'issue'], [f.reviews, 'review']].filter(([n]) => n > 0).map(([n, a, b]) => many(n, a, b)).join(', ')}.`],
  ['card', finale, Infinity, () => true, (f) => `The whole year on one card. ${f.user}.`],
];

/** The screens that have something to say about this year. */
export function screens(f) {
  if (!f.total) return [{ id: 'quiet', make: quiet, secs: Infinity, say: `${f.user}: no contributions to show for ${f.year}.` }];
  return ALL.filter(([, , , has]) => has(f)).map(([id, make, secs, , say]) => ({ id, make, secs, say: say(f) }));
}
export { MINI, bayer };
