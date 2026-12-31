// Part of a picture can be finer than its pixels: the profile photo, and the
// small picture in the download box. The canvas holds a coarse copy of that part
// like anything else, and `canvas.fine` says what to show there in the end. Where
// something was drawn over the copy, that stays on top.

import { Canvas } from './canvas.js';

/** Puts big into the box of w by h at (x, y), as finely as the picture is shown in the end. */
export function lay(c, x, y, w, h, big) {
  const base = resized(big, w, h);
  c.paste(base, x, y);
  c.fine = { x, y, base, big };
  return c;
}

const MADE = new WeakMap(); // the same box is drawn many times a second
/** big at another size, each pixel the average of what it covers. */
export function resized(big, w, h) {
  const all = MADE.get(big) ?? new Map(), key = `${w}x${h}`;
  if (!MADE.has(big)) MADE.set(big, all);
  if (!all.has(key)) { if (all.size > 5) all.clear(); all.set(key, scaled(big, w, h)); }
  return all.get(key);
}
/** Which pixels each new one covers along one side, and how much of each. */
function spans(from, to) {
  const k = from / to;
  return Array.from({ length: to }, (_, i) => {
    const a = i * k, b = Math.min(from, a + k), out = [];
    for (let j = Math.floor(a); j < b - 1e-9; j++) out.push([j, (Math.min(b, j + 1) - Math.max(a, j)) / (b - a)]);
    return out;
  });
}
function scaled(big, w, h) {
  const out = new Canvas(w, h), across = spans(big.w, w), down = spans(big.h, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xs = across[x], ys = down[y];
    if (xs.length === 1 && ys.length === 1) { out.px[y * w + x] = big.px[ys[0][0] * big.w + xs[0][0]]; continue; }
    let r = 0.5, g = 0.5, b = 0.5;
    for (const [j, q] of ys) for (const [i, p] of xs) { const c = big.px[j * big.w + i], part = p * q; r += (c & 255) * part; g += ((c >> 8) & 255) * part; b += ((c >> 16) & 255) * part; }
    out.px[y * w + x] = (0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r)) >>> 0;
  }
  return out;
}

/** The fine part with every pixel of the canvas k times as big: {x, y, w, h, px}, 0 where something lies over it. */
export function patch(c, k, room = null) {
  if (!c.fine) return null;
  const { x, y, base, big } = c.fine, w = base.w * k, h = base.h * k, from = resized(big, w, h).px, px = room?.length === w * h ? room : new Uint32Array(w * h);
  const free = (i, j) => x + i >= 0 && x + i < c.w && y + j >= 0 && y + j < c.h && c.px[(y + j) * c.w + x + i] === base.px[j * base.w + i];
  for (let j = 0; j < base.h; j++) for (let i = 0; i < base.w;) {
    const on = free(i, j), start = i;
    while (i < base.w && free(i, j) === on) i++;
    for (let r = j * k; r < (j + 1) * k; r++) if (on) px.set(from.subarray(r * w + start * k, r * w + i * k), r * w + start * k); else px.fill(0, r * w + start * k, r * w + i * k);
  }
  return { x: x * k, y: y * k, w, h, px };
}

/** The whole canvas k times as big, its fine part included. */
export function enlarged(c, k) {
  const out = new Canvas(c.w * k, c.h * k), p = patch(c, k);
  for (let y = 0; y < c.h; y++) {
    const at = y * k * out.w;
    for (let x = 0; x < c.w; x++) out.px.fill(c.px[y * c.w + x], at + x * k, at + (x + 1) * k);
    for (let r = 1; r < k; r++) out.px.copyWithin(at + r * out.w, at, at + out.w);
  }
  if (p) out.paste(Object.assign(new Canvas(0, 0), { w: p.w, h: p.h, px: p.px }), p.x, p.y);
  return out;
}

/** For the browser: draws the fine part over a canvas element that shows c enlarged k times. */
export function overlay() {
  const own = document.createElement('canvas');
  let room = null;
  return (g, c, k) => {
    const p = patch(c, k, room);
    if (!p) return;
    room = p.px;
    if (own.width !== p.w || own.height !== p.h) { own.width = p.w; own.height = p.h; }
    own.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.px.buffer), p.w, p.h), 0, 0);
    g.drawImage(own, p.x, p.y);
  };
}
