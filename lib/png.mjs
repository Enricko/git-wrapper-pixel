// A PNG writer for pixel drawings: few colors, whole-number enlarging, small files.

import { deflateSync } from 'node:zlib';

import { patch } from '../public/js/fine.js';

const TABLE = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  let c = 0xffffffff;
  for (let i = 4; i < data.length + 8; i++) c = TABLE[(c ^ out[i]) & 255] ^ (c >>> 8);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, data.length + 8);
  return out;
}

/** The canvas as a PNG, each pixel drawn scale times as big, and what is finer than that as fine as it is. */
export function png(canvas, scale = 1, level = 7) {
  const { w, h, px } = canvas, fine = patch(canvas, scale);
  const under = (x, y) => fine && x >= fine.x && y >= fine.y && x < fine.x + fine.w && y < fine.y + fine.h && fine.px[(y - fine.y) * fine.w + x - fine.x] !== 0;
  const colors = new Map(), more = (c) => { if (!colors.has(c)) colors.set(c, colors.size); return colors.size > 256; };
  if (!px.some((c, i) => !under((i % w) * scale, Math.floor(i / w) * scale) && more(c))) fine?.px.some((c) => c && more(c));
  const flat = colors.size <= 256;
  const size = flat ? 1 : 3, line = w * scale * size + 1;
  const raw = Buffer.alloc(line * h * scale);
  for (let y = 0; y < h; y++) {
    const at = y * scale * line;
    let i = at + 1;
    for (let x = 0; x < w; x++) {
      const c = px[y * w + x];
      for (let k = 0; k < scale; k++) {
        if (flat) raw[i++] = colors.get(c);
        else { raw[i++] = c & 255; raw[i++] = (c >> 8) & 255; raw[i++] = (c >> 16) & 255; }
      }
    }
    if (fine && y * scale >= fine.y && y * scale < fine.y + fine.h) {
      for (let k = 1; k < scale; k++) raw.copy(raw, at + k * line, at, at + line);
      for (let k = 0; k < scale; k++) for (let x = Math.max(0, -fine.x); x < Math.min(fine.w, w * scale - fine.x); x++) {
        const c = fine.px[(y * scale + k - fine.y) * fine.w + x], o = at + k * line + 1 + (fine.x + x) * size;
        if (!c) continue;
        if (flat) raw[o] = colors.get(c); else { raw[o] = c & 255; raw[o + 1] = (c >> 8) & 255; raw[o + 2] = (c >> 16) & 255; }
      }
    } else for (let k = 1; k < scale; k++) raw[at + k * line] = 2; // repeated rows say "same as above", which packs to almost nothing
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w * scale, 0);
  head.writeUInt32BE(h * scale, 4);
  head.set([8, flat ? 3 : 2, 0, 0, 0], 8);
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head)];
  if (flat) {
    const plte = Buffer.alloc(colors.size * 3);
    for (const [c, i] of colors) plte.set([c & 255, (c >> 8) & 255, (c >> 16) & 255], i * 3);
    parts.push(chunk('PLTE', plte));
  }
  parts.push(chunk('IDAT', deflateSync(raw, { level })), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}
