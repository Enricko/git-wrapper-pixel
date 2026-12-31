// Puts encoded pictures and sound into an MP4 file, the kind every phone and
// every site takes: H.264 pictures, AAC sound (or Opus where a browser has no
// AAC). The index comes first, so that it starts playing while it still loads.

const text = new TextEncoder();
const u8 = (...v) => Uint8Array.from(v);
const u16 = (...v) => { const b = new DataView(new ArrayBuffer(v.length * 2)); v.forEach((x, i) => b.setUint16(i * 2, x)); return new Uint8Array(b.buffer); };
const u32 = (...v) => { const b = new DataView(new ArrayBuffer(v.length * 4)); v.forEach((x, i) => b.setUint32(i * 4, x)); return new Uint8Array(b.buffer); };
function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const box = (type, ...parts) => { const body = join(parts); return join([u32(body.length + 8), text.encode(type), body]); };
const full = (type, version, flags, ...parts) => box(type, u32((version << 24) | flags), ...parts);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** Lengths of samples as "so many of this length". */
function runs(list) {
  const out = [];
  for (const v of list) { if (out.length && out.at(-1)[1] === v) out.at(-1)[0]++; else out.push([1, v]); }
  return out;
}

/** The part of a stream's description that says how to decode it. */
function entry(track) {
  if (track.kind === 'video') return box('avc1', u8(0, 0, 0, 0, 0, 0), u16(1), new Uint8Array(16), u16(track.width, track.height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), box('avcC', track.setup));
  const sound = (type, inner) => box(type, u8(0, 0, 0, 0, 0, 0), u16(1), u32(0, 0), u16(2, 16, 0, 0), u32(track.rate * 65536), inner);
  if (track.codec === 'opus') { // from the header an Ogg file would have, with its numbers turned round
    const h = track.setup?.length >= 19 ? new DataView(track.setup.buffer, track.setup.byteOffset) : null;
    return sound('Opus', box('dOps', u8(0, 2), u16(h ? h.getUint16(10, true) : 312), u32(track.rate), u16(0), u8(0)));
  }
  const setup = track.setup, tag = (id, body) => join([u8(id, body.length), body]);
  return sound('mp4a', full('esds', 0, 0, tag(3, join([u16(2), u8(0), tag(4, join([u8(0x40, 0x15, 0, 0, 0), u32(track.bitrate, track.bitrate), tag(5, setup)])), tag(6, u8(2))]))));
}

/** tracks: [{kind, width, height | rate, codec, bitrate, setup, scale, samples: [{data, length, key}]}]. Answers the file in pieces. */
export function mp4(tracks) {
  const MOVIE = 1000;
  for (const t of tracks) { t.total = t.samples.reduce((n, s) => n + s.length, 0); t.secs = t.total / t.scale; }
  // a second of each in turn, so that sound and picture lie close together
  const chunks = tracks.map(() => []), order = [];
  tracks.forEach((t, k) => { let at = 0, last = -1; for (const s of t.samples) { const sec = Math.floor(at / t.scale); if (sec !== last) { const c = { k, sec, samples: [] }; chunks[k].push(c); order.push(c); last = sec; } chunks[k].at(-1).samples.push(s); at += s.length; } });
  order.sort((a, b) => a.sec - b.sec || a.k - b.k);
  const size = order.reduce((n, c) => n + c.samples.reduce((m, s) => m + s.data.length, 0), 0), secs = Math.max(...tracks.map((t) => t.secs));

  const index = (from) => {
    let at = from;
    for (const c of order) { c.at = at; for (const s of c.samples) at += s.data.length; }
    return box('moov',
      full('mvhd', 0, 0, u32(0, 0, MOVIE, Math.round(secs * MOVIE), 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(tracks.length + 1)),
      ...tracks.map((t, k) => {
        const video = t.kind === 'video', per = runs(chunks[k].map((c) => c.samples.length));
        let first = 1;
        const sizes = u32(...t.samples.map((s) => s.data.length)), keys = t.samples.flatMap((s, i) => (s.key ? [i + 1] : []));
        return box('trak',
          full('tkhd', 0, 3, u32(0, 0, k + 1, 0, Math.round(t.secs * MOVIE), 0, 0), u16(0, 0, video ? 0 : 0x100, 0), MATRIX, u32(video ? t.width * 65536 : 0, video ? t.height * 65536 : 0)),
          box('mdia',
            full('mdhd', 0, 0, u32(0, 0, t.scale, t.total), u16(0x55c4, 0)),
            full('hdlr', 0, 0, u32(0), text.encode(video ? 'vide' : 'soun'), u32(0, 0, 0), text.encode(video ? 'Pictures\0' : 'Sound\0')),
            box('minf', video ? full('vmhd', 0, 1, u16(0, 0, 0, 0)) : full('smhd', 0, 0, u16(0, 0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
              box('stbl', full('stsd', 0, 0, u32(1), entry(t)),
                (() => { const r = runs(t.samples.map((s) => s.length)); return full('stts', 0, 0, u32(r.length), u32(...r.flat())); })(),
                ...(video ? [full('stss', 0, 0, u32(keys.length), u32(...keys))] : []),
                full('stsc', 0, 0, u32(per.length), u32(...per.flatMap(([n, each]) => { const at1 = first; first += n; return [at1, each, 1]; }))),
                full('stsz', 0, 0, u32(0, t.samples.length), sizes),
                full('stco', 0, 0, u32(chunks[k].length), u32(...chunks[k].map((c) => c.at)))))));
      }));
  };
  const head = box('ftyp', text.encode('isom'), u32(512), text.encode('isomiso2avc1mp41')), long = index(0).length;
  return [head, index(head.length + long + 8), u32(size + 8), text.encode('mdat'), ...order.flatMap((c) => c.samples.map((s) => s.data))];
}
