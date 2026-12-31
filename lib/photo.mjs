// Reads a small profile photo, JPEG or PNG, into plain colors, with nothing to
// install. Only what GitHub sends for a resized photo: baseline JPEG, and PNG
// that isn't interlaced. Anything else is refused, and the cat takes its place.

import { inflateSync } from 'node:zlib';

const MOST = 1024; // no side of a photo is longer
const bad = (what) => { throw new Error(`photo: ${what}`); };
const sized = (w, h) => { if (!(w > 0 && h > 0 && w <= MOST && h <= MOST)) bad(`${w} x ${h}`); };

/** {w, h, rgb}: three bytes a pixel. */
export function decode(bytes) {
  const b = Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength);
  if (b[0] === 0xff && b[1] === 0xd8) return jpeg(b);
  if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47) return fromPng(b);
  return bad('neither JPEG nor PNG');
}

// -------------------------------------------------------------------- PNG ---
const PAPER = [244, 234, 216]; // behind a see-through picture

function fromPng(b) {
  let head = null, palette = null, clear = null;
  const data = [];
  for (let at = 8; at + 12 <= b.length; ) {
    const n = b.readUInt32BE(at), type = b.toString('latin1', at + 4, at + 8), body = b.subarray(at + 8, at + 8 + n);
    if (body.length < n) bad('cut short');
    if (type === 'IHDR') head = { w: body.readUInt32BE(0), h: body.readUInt32BE(4), depth: body[8], kind: body[9], laced: body[12] };
    else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') clear = body;
    else if (type === 'IDAT') data.push(body);
    else if (type === 'IEND') break;
    at += n + 12;
  }
  if (!head) bad('no size');
  const { w, h, depth, kind, laced } = head, parts = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[kind];
  sized(w, h);
  if (!parts || laced || ![1, 2, 4, 8, 16].includes(depth) || (depth < 8 && parts > 1) || (kind === 3 && !palette)) bad('a PNG of another kind');
  const line = Math.ceil((w * parts * depth) / 8), step = Math.max(1, (parts * depth) >> 3);
  const raw = inflateSync(Buffer.concat(data), { maxOutputLength: (line + 1) * h });
  if (raw.length < (line + 1) * h) bad('cut short');
  let above = new Uint8Array(line);
  const rgb = new Uint8Array(w * h * 3), top = 2 ** depth - 1;
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (line + 1)], row = raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1));
    for (let i = 0; i < line; i++) {
      const left = i >= step ? row[i - step] : 0, up = above[i], corner = i >= step ? above[i - step] : 0;
      let add = 0;
      if (filter === 1) add = left; else if (filter === 2) add = up; else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) { const p = left + up - corner, a = Math.abs(p - left), c = Math.abs(p - up), d = Math.abs(p - corner); add = a <= c && a <= d ? left : c <= d ? up : corner; }
      row[i] = (row[i] + add) & 255;
    }
    above = row;
    const get = (x, k) => { const i = x * parts + k; return depth === 8 ? row[i] : depth === 16 ? row[i * 2] : (row[(i * depth) >> 3] >> (8 - depth - ((i * depth) & 7))) & top; };
    for (let x = 0; x < w; x++) {
      let r, g, l, a = 255;
      if (kind === 3) { const i = get(x, 0); r = palette[i * 3] ?? 0; g = palette[i * 3 + 1] ?? 0; l = palette[i * 3 + 2] ?? 0; a = clear?.[i] ?? 255; }
      else if (parts < 3) { r = g = l = depth < 8 ? (get(x, 0) * 255) / top : get(x, 0); if (parts === 2) a = get(x, 1); }
      else { r = get(x, 0); g = get(x, 1); l = get(x, 2); if (parts === 4) a = get(x, 3); }
      const o = (y * w + x) * 3, k = a / 255;
      rgb[o] = r * k + PAPER[0] * (1 - k); rgb[o + 1] = g * k + PAPER[1] * (1 - k); rgb[o + 2] = l * k + PAPER[2] * (1 - k);
    }
  }
  return { w, h, rgb };
}

// ------------------------------------------------------------------- JPEG ---
// where each of the 64 numbers of a block goes
const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const WAVES = Array.from({ length: 8 }, (_, x) => Float32Array.from({ length: 8 }, (_, u) => (u ? 0.5 : Math.SQRT1_2 / 2) * Math.cos(((2 * x + 1) * u * Math.PI) / 16)));

/** Codes of 1 to 16 bits: a table from "length and code" to the value. */
function codes(counts, values) {
  const map = new Map();
  let code = 0, i = 0;
  for (let len = 1; len <= 16; len++) { for (let k = 0; k < counts[len - 1]; k++) map.set((len << 16) | code++, values[i++]); code <<= 1; }
  return map;
}

function jpeg(b) {
  const scales = [], dc = [], ac = [];
  let frame = null, every = 0, plainRgb = false;
  for (let at = 2; at + 4 <= b.length; ) {
    if (b[at] !== 0xff) bad('lost its place');
    const mark = b[at + 1];
    if (mark === 0xff) { at++; continue; }
    const n = b.readUInt16BE(at + 2), s = b.subarray(at + 4, at + 2 + n);
    if (n < 2 || s.length < n - 2) bad('cut short');
    at += 2 + n;
    if (mark === 0xdb) for (let i = 0; i < s.length; ) { const wide = s[i] >> 4, id = s[i++] & 15; scales[id] = Array.from({ length: 64 }, () => { const v = wide ? s.readUInt16BE(i) : s[i]; i += wide ? 2 : 1; return v; }); }
    else if (mark === 0xc4) for (let i = 0; i < s.length; ) { const id = s[i++], counts = s.subarray(i, i + 16), all = counts.reduce((x, y) => x + y, 0); (id >> 4 ? ac : dc)[id & 15] = codes(counts, s.subarray(i + 16, i + 16 + all)); i += 16 + all; }
    else if (mark === 0xdd) every = s.readUInt16BE(0);
    else if (mark === 0xee) plainRgb = s.toString('latin1', 0, 5) === 'Adobe' && s[11] === 0;
    else if (mark === 0xc0 || mark === 0xc1) {
      frame = { h: s.readUInt16BE(1), w: s.readUInt16BE(3), parts: Array.from({ length: s[5] }, (_, i) => ({ id: s[6 + i * 3], h: s[7 + i * 3] >> 4, v: s[7 + i * 3] & 15, q: s[8 + i * 3] })) };
      sized(frame.w, frame.h);
      if (s[0] !== 8 || ![1, 3].includes(frame.parts.length) || frame.parts.some((p) => !(p.h >= 1 && p.h <= 4 && p.v >= 1 && p.v <= 4))) bad('a JPEG of another kind');
    } else if (mark > 0xc1 && mark < 0xd0 && mark !== 0xc8 && mark !== 0xcc) bad('a JPEG of another kind');
    else if (mark === 0xda) {
      if (!frame || s[0] !== frame.parts.length) bad('a JPEG of another kind');
      frame.parts.forEach((p, i) => { p.dc = dc[s[2 + i * 2] >> 4]; p.ac = ac[s[2 + i * 2] & 15]; p.scale = scales[p.q]; if (p.id !== s[1 + i * 2] || !p.dc || !p.ac || !p.scale) bad('a table is missing'); });
      return scan(b, at, frame, every, plainRgb);
    }
  }
  return bad('no picture in it');
}

function scan(b, at, { w, h, parts }, every, plainRgb) {
  let bits = 0, have = 0;
  const bit = () => {
    if (!have) { bits = b[at++] ?? 0; have = 8; if (bits === 0xff) { if (b[at] === 0) at++; else { at--; bits = 0; } } } // a marker ends the data: the rest reads as zeros
    return (bits >> --have) & 1;
  };
  const symbol = (table) => { for (let len = 1, code = 0; len <= 16; len++) { code = (code << 1) | bit(); const v = table.get((len << 16) | code); if (v !== undefined) return v; } return bad('a code nobody knows'); };
  const number = (n) => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | bit(); return n && v < 1 << (n - 1) ? v - (1 << n) + 1 : v; };

  if (parts.length === 1) parts[0].h = parts[0].v = 1; // alone, its blocks simply follow each other
  const H = Math.max(...parts.map((p) => p.h)), V = Math.max(...parts.map((p) => p.v)), across = Math.ceil(w / (8 * H)), down = Math.ceil(h / (8 * V));
  for (const p of parts) { p.line = across * p.h * 8; p.px = new Uint8ClampedArray(p.line * down * p.v * 8); p.last = 0; }
  const block = new Float32Array(64), half = new Float32Array(64);
  for (let m = 0; m < across * down; m++) {
    if (every && m && m % every === 0) { // a fresh start, so that a broken spot stays small
      have = 0;
      while (at < b.length && !(b[at] === 0xff && b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7)) at++;
      at += 2;
      for (const p of parts) p.last = 0;
    }
    for (const p of parts) for (let j = 0; j < p.v; j++) for (let i = 0; i < p.h; i++) {
      block.fill(0);
      p.last += number(symbol(p.dc) & 15);
      block[0] = p.last * p.scale[0];
      for (let k = 1; k < 64; k++) {
        const v = symbol(p.ac), size = v & 15;
        if (!size) { if (v !== 0xf0) break; k += 15; continue; }
        k += v >> 4;
        if (k > 63) bad('a block too long');
        block[ZIGZAG[k]] = number(size) * p.scale[k];
      }
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let v = 0; for (let u = 0; u < 8; u++) v += WAVES[x][u] * block[y * 8 + u]; half[y * 8 + x] = v; }
      const x0 = ((m % across) * p.h + i) * 8, y0 = (Math.floor(m / across) * p.v + j) * 8;
      for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { let v = 128; for (let u = 0; u < 8; u++) v += WAVES[y][u] * half[u * 8 + x]; p.px[(y0 + y) * p.line + x0 + x] = v; }
    }
  }
  const rgb = new Uint8ClampedArray(w * h * 3);
  const at2 = (p, x, y) => p.px[Math.floor((y * p.v) / V) * p.line + Math.floor((x * p.h) / H)];
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 3) {
    const Y = at2(parts[0], x, y);
    if (parts.length === 1) { rgb[o] = rgb[o + 1] = rgb[o + 2] = Y; continue; }
    const c = at2(parts[1], x, y), d = at2(parts[2], x, y);
    if (plainRgb) { rgb[o] = Y; rgb[o + 1] = c; rgb[o + 2] = d; continue; }
    rgb[o] = Y + 1.402 * (d - 128); rgb[o + 1] = Y - 0.344136 * (c - 128) - 0.714136 * (d - 128); rgb[o + 2] = Y + 1.772 * (c - 128);
  }
  return { w, h, rgb };
}
