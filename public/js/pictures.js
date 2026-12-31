// The pictures people share, upright, wide or as a post, the preview a link
// shows, and the whole story as a film.

import { BIG, BODY, Canvas, HUGE, capHeight, fit, width } from './canvas.js';
import { PORTRAIT } from './portrait.js';
import { SKIES, fireworks, ridge, sky, starfield, twinkle, volcano } from './scenery.js';
import { coat } from './coats.js';
import { cues } from './cues.js';
import { count, many } from './facts.js';
import { photo, screens, sitting } from './scenes.js';

export const SIZES = { // pixels drawn, and how many times each one is enlarged
  story: { w: 180, h: 320, scale: 6, top: 42, bottom: 58, card: 31 }, // 1080 x 1920, clear of the app's own buttons; the card reaches lower, for the whole photo
  wide: { w: 480, h: 270, scale: 4, top: 19, bottom: 26 },  // 1920 x 1080
  post: { w: 180, h: 225, scale: 6, top: 5, bottom: 19 },   // 1080 x 1350
  link: { w: 240, h: 126, scale: 5 },                       // 1200 x 630
};

/** look is the cat and fox someone has on screen; without one it goes by the name. */
export const stage = (f, w, h, top, bottom, still = false, look = f.user) => ({ w, h, top, bottom, f, coat: coat(look), still });

/** Where it comes from, in the bottom right corner. */
export const credit = (c, site) => c.otext(c.w - 4, c.h - 11, fit(site || 'Pixel Year', c.w - 10), '#fff3c4', '#1a1233', BODY, 1);

const foot = (size, id) => (id === 'card' && size.card) || size.bottom;

/** One picture. id is the screen it shows; the card when left out. site is the address in the corner. */
export function picture(f, kind, id = 'card', site = '', look = f.user) {
  const size = SIZES[kind];
  if (kind === 'link') return { canvas: linkCard(f, size, coat(look), site), scale: size.scale };
  const all = screens(f), one = all.find((x) => x.id === id) ?? all.at(-1);
  const c = new Canvas(size.w, size.h);
  one.make(stage(f, size.w, size.h, size.top, foot(size, one.id), true, look))(c, 99);
  credit(c, site);
  return { canvas: c, scale: size.scale };
}

// whole bars of the music (1.5 seconds each), so every screen changes on the beat, and under a minute in all
const SECS = { cover: 6, days: 6, month: 6, streak: 6, day: 6, hours: 4.5, languages: 4.5, repo: 4.5, shelf: 4.5, card: 9, quiet: 9 }, TURN = 0.3;
/** The whole story as a film: how long it is, its music, and paint(c, t) for any moment, one after the other. */
export function film(f, kind, site = '', look = f.user) {
  const size = SIZES[kind], { w, h, scale, top } = size, parts = screens(f).map(({ id, make }) => ({ id, make, secs: SECS[id] ?? 4.5 })), last = new Canvas(w, h), s = (id) => stage(f, w, h, top, foot(size, id), false, look);
  let at = -1, from = 0, paint = null;
  return {
    w, h, scale, secs: parts.reduce((n, p) => n + p.secs, 0), music: parts.map(({ id, secs }) => [id, secs, cues(id, f)]),
    paint(c, t) {
      c.fine = null;
      while (at < 0 || (at < parts.length - 1 && t >= from + parts[at].secs - 1e-6)) { if (at >= 0) { from += parts[at].secs; last.copy(c); } at++; paint = parts[at].make(s(parts[at].id)); }
      paint(c, t - from);
      credit(c, site);
      if (at > 0 && t - from < TURN) c.dissolve(last, (t - from) / TURN);
    },
  };
}

function linkCard(f, { w, h }, own, site) {
  const c = new Canvas(w, h), ink = '#1a1233';
  sky(c, SKIES.dusk, h);
  twinkle(c, starfield(w, 60, 5, 170).filter((s) => s.x < 100), 0, '#ffe9d6', '#a07fc0');
  volcano(c, 34, h - 8, 62, { light: '#c0708f', main: '#8f4f86', shade: '#653a74', dark: '#452a60', haze: '#a85a86' });
  ridge(c, h - 2, { rise: 12, wave: 50, seed: 3, color: '#4d3568', edge: '#8f5a8f' });
  fireworks(c, 41.3, { x: 0, w: 60, y: 0, h: 60, every: 1.2, seed: 4, size: 0.8 });
  const side = Math.min(96, h - 39); // the photo stands on the lower edge, whole
  if (f.face) {
    c.rect(0, 36, side + 2, h - 36, ink).rect(0, 37, side + 1, h - 37, '#ffd98a').rect(0, 38, side, h - 38, ink);
    photo(c, 0, 39, f.face, side);
    sitting(c, side * 0.58, 37, own.small, 0);
  } else c.sprite(2, h - 96, PORTRAIT, { ...own.portrait, '.': undefined });
  const x = f.face ? side + 8 : 104, room = w - x - 6;
  c.rrect(x - 6, 7, w - x + 2, h - 14, ink, 3).rrect(x - 5, 8, w - x, h - 16, '#ffd98a', 3).rrect(x - 4, 9, w - x - 2, h - 18, '#241a4f', 2);
  const mid = x - 4 + (w - x - 2) / 2;
  const nf = width(f.user, BIG) <= room - 4 ? BIG : BODY;
  let y = 16;
  c.title(mid, y, fit(f.user, room - 4, nf), ['#ffffff', '#bdeef0', '#5fb9cf'], { font: nf, edge: ink });
  y += capHeight(nf) + 9;
  if (f.total) {
    const big = count(f.total), hf = width(big, HUGE) <= room - 6 ? HUGE : BIG;
    c.title(mid, y, big, ['#fff6d0', '#ffc94d', '#f08a3c'], { font: hf, edge: ink, drop: '#7a3a5c' });
    y += capHeight(hf) + 13;
    c.ctext(mid, y, f.total === 1 ? 'contribution' : 'contributions', '#ffffff');
    c.ctext(mid, y + 11, `in ${f.year}`, '#ffffff');
    if (f.streak?.length > 1 && y + 33 < h - 10) c.ctext(mid, y + 25, `${many(f.streak.length, 'day')} in a row`, '#b8a8e8');
  } else {
    c.title(mid, y + 8, 'A quiet', ['#fff6d0', '#ffc94d', '#f08a3c'], { font: BIG, edge: ink }); c.title(mid, y + 28, String(f.year), ['#fff6d0', '#ffc94d', '#f08a3c'], { font: BIG, edge: ink });
  }
  credit(c, site);
  return c;
}

/** The preview for the front page, with nobody's numbers on it. */
export function frontPicture(year, names = ['octo', 'fennec', 'mika', 'juno']) {
  const { w, h, scale } = SIZES.link, c = new Canvas(w, h), ink = '#1a1233';
  sky(c, SKIES.dusk, h);
  twinkle(c, starfield(w, 60, 5, 150), 0, '#ffe9d6', '#a07fc0');
  volcano(c, 120, h - 6, 74, { light: '#c0708f', main: '#8f4f86', shade: '#653a74', dark: '#452a60', haze: '#a85a86' });
  ridge(c, h - 2, { rise: 12, wave: 50, seed: 3, color: '#4d3568', edge: '#8f5a8f' });
  fireworks(c, 41.3, { x: 0, w: 70, y: 0, h: 50, every: 1.2, seed: 4 }); fireworks(c, 41.9, { x: 170, w: 70, y: 0, h: 50, every: 1.2, seed: 8 });
  names.slice(0, 2).forEach((n, i) => c.sprite(i ? w - 76 : -20, h - 74, PORTRAIT, { ...coat(n).portrait, '.': undefined }, { flip: !!i }));
  c.title(w / 2, 14, 'PIXEL YEAR', ['#fff6d0', '#ffc94d', '#f08a3c'], { font: BIG, edge: ink, drop: '#7a3a5c' });
  c.title(w / 2, 40, String(year), ['#ffffff', '#bdeef0', '#5fb9cf'], { font: HUGE, edge: ink, drop: '#3a2a7a' });
  c.otext(w / 2, 83, 'any GitHub name,', '#ffffff', ink, BODY, 0.5); c.otext(w / 2, 94, 'one year, in pixels', '#ffffff', ink, BODY, 0.5);
  return { canvas: c, scale };
}
