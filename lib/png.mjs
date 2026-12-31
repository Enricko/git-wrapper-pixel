// A PNG writer for pixel drawings: few colors, whole-number enlarging, small files.

import { deflateSync } from 'node:zlib';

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

/** The canvas as a PNG, each pixel drawn scale times as big. */
export function png(canvas, scale = 1, level = 7) {
  const { w, h, px } = canvas;
  const colors = new Map();
  for (const c of px) if (!colors.has(c)) { colors.set(c, colors.size); if (colors.size > 256) break; }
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
    // repeated rows say "same as above", which packs to almost nothing
    for (let k = 1; k < scale; k++) raw[at + k * line] = 2;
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
