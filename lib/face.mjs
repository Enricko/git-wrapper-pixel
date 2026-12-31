// A profile photo as pixel art: 96 x 96, in a few colors of its own. Only this
// small drawing leaves the server, never the photo or its address.

import { decode } from './photo.mjs';

export const SIDE = 96;
const COLORS = 22, LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const HOST = 'https://avatars.githubusercontent.com/', HEAVIEST = 1 << 20;

/** The photo at GitHub, drawn. Null when there is none that can be read. */
export async function face(url, { fetch: get = fetch, timeout = 6000 } = {}) {
  try {
    if (!String(url).startsWith(HOST)) return null;
    // no token goes along: this is another server than the one that needs it
    const res = await get(url, { signal: AbortSignal.timeout(timeout), redirect: 'error', headers: { Accept: 'image/png, image/jpeg', 'User-Agent': 'pixel-year' } });
    if (!res.ok || !res.body || Number(res.headers.get('content-length')) > HEAVIEST) return null;
    const parts = [];
    let size = 0;
    for await (const part of res.body) { size += part.length; if (size > HEAVIEST) return null; parts.push(part); }
    return drawn(decode(Buffer.concat(parts)));
  } catch { return null; } // the year stands without it
}

// Colors as the eye sees them (Oklab), so that "near" means looks alike.
const bend = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
function lab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function css([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const out = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${out.map((v) => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); }).join('')}`;
}

/** {colors: {letter: color}, rows}: the way every other sprite here is kept. */
export function drawn({ w, h, rgb }, side = SIDE) {
  // the middle square, each new pixel the average of what it covers
  const cut = Math.min(w, h), x0 = (w - cut) / 2, y0 = (h - cut) / 2, k = cut / side, n = side * side, px = new Float32Array(n * 3);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const sum = [0, 0, 0];
    let all = 0;
    for (let j = Math.floor(y0 + y * k); j < y0 + (y + 1) * k && j < h; j++) for (let i = Math.floor(x0 + x * k); i < x0 + (x + 1) * k && i < w; i++) {
      const part = (Math.min(i + 1, x0 + (x + 1) * k) - Math.max(i, x0 + x * k)) * (Math.min(j + 1, y0 + (y + 1) * k) - Math.max(j, y0 + y * k)), o = (j * w + i) * 3;
      if (part <= 0) continue;
      for (let c = 0; c < 3; c++) sum[c] += bend[rgb[o + c]] * part;
      all += part;
    }
    px.set(lab(sum[0] / all, sum[1] / all, sum[2] / all), (y * side + x) * 3);
  }

  // a flat photo gets some contrast around its own brightness, so nobody turns lighter or darker
  const light = Float32Array.from({ length: n }, (_, i) => px[i * 3]).sort(), lo = light[Math.floor(n * 0.02)], hi = light[Math.floor(n * 0.98)];
  const stretch = Math.max(1, Math.min(1.3, 0.75 / Math.max(0.05, hi - lo))), mean = light.reduce((a, b) => a + b, 0) / n;
  for (let i = 0; i < n; i++) { px[i * 3] = Math.max(0.1, Math.min(0.98, mean + (px[i * 3] - mean) * stretch)); px[i * 3 + 1] *= 1.12; px[i * 3 + 2] *= 1.12; }

  // edges drawn in: what is darker than its surroundings gets darker still
  const soft = blur(px, side, 2);
  for (let i = 0; i < n; i++) { const d = px[i * 3] - soft[i]; px[i * 3] = Math.max(0.08, Math.min(0.99, px[i * 3] + d * (d < 0 ? 0.9 : 0.45))); }

  const palette = few(px, n), own = new Uint8Array(n);
  for (let i = 0; i < n; i++) own[i] = nearest(palette, px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
  tidy(own, side);
  const order = palette.map((c, i) => i).sort((a, b) => palette[a][0] - palette[b][0]), letter = [];
  order.forEach((i, at) => { letter[i] = LETTERS[at]; });
  return { colors: Object.fromEntries(order.map((i) => [letter[i], css(palette[i])])), rows: Array.from({ length: side }, (_, y) => Array.from(own.subarray(y * side, (y + 1) * side), (i) => letter[i]).join('')) };
}

/** The light alone, averaged over a square around each pixel. */
function blur(px, side, r) {
  const out = new Float32Array(side * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let sum = 0, all = 0;
    for (let j = Math.max(0, y - r); j <= Math.min(side - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(side - 1, x + r); i++) { sum += px[(j * side + i) * 3]; all++; }
    out[y * side + x] = sum / all;
  }
  return out;
}

const HUE = 1.6; // a change of hue counts for more than the same change of light
const far = (c, l, a, b) => (c[0] - l) ** 2 + HUE * ((c[1] - a) ** 2 + (c[2] - b) ** 2);
function nearest(palette, l, a, b) {
  let best = 0, least = Infinity;
  for (let i = 0; i < palette.length; i++) { const d = far(palette[i], l, a, b); if (d < least) { least = d; best = i; } }
  return best;
}

/** The colors that say most: each new one is what the others miss most, then all settle. */
function few(px, n) {
  const at = (i) => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]], mean = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) mean[c] += px[i * 3 + c] / n;
  const palette = [mean], miss = Float32Array.from({ length: n }, (_, i) => far(mean, ...at(i)));
  while (palette.length < COLORS) {
    let most = 0;
    for (let i = 1; i < n; i++) if (miss[i] > miss[most]) most = i;
    if (miss[most] < 0.0004) break; // a flat picture has fewer
    const c = at(most);
    palette.push(c);
    for (let i = 0; i < n; i++) miss[i] = Math.min(miss[i], far(c, ...at(i)));
  }
  for (let round = 0; round < 10; round++) {
    const sums = palette.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) { const s = sums[nearest(palette, px[i * 3], px[i * 3 + 1], px[i * 3 + 2])]; for (let c = 0; c < 3; c++) s[c] += px[i * 3 + c]; s[3]++; }
    sums.forEach((s, i) => { if (s[3]) palette[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return palette;
}

/** A pixel alone among others of one color joins them, as one would draw it. */
function tidy(own, side) {
  const was = own.slice();
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const i = y * side + x, near = new Map();
    let same = 0;
    for (let j = Math.max(0, y - 1); j <= Math.min(side - 1, y + 1); j++) for (let k = Math.max(0, x - 1); k <= Math.min(side - 1, x + 1); k++) {
      const o = j * side + k;
      if (o === i) continue;
      if (was[o] === was[i]) same++;
      near.set(was[o], (near.get(was[o]) ?? 0) + 1);
    }
    const [most, count] = [...near].sort((a, b) => b[1] - a[1])[0];
    if (same <= 1 && count >= 4) own[i] = most;
  }
}
