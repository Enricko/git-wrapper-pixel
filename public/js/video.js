// The whole story as a video, made by the visitor's own browser: nothing is
// sent anywhere, and the server has no work with it.

import { Canvas } from './canvas.js';
import { overlay } from './fine.js';
import { mp4 } from './mp4.js';
import { scoring } from './song.js';

const FPS = 30, RATE = 48000, BITRATE = 5e6;
/** Lets the page draw and hear clicks in between. A timer would crawl while the tab is out of sight. */
const channel = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), waiting = [];
if (channel) channel.port1.onmessage = () => waiting.shift()?.();
const breath = () => new Promise((r) => { waiting.push(r); channel.port2.postMessage(0); });

const first = async (list, works) => { for (const one of list) if ((await works(one).catch(() => null))?.supported) return one; return null; };

/** How this browser would do it, or null when it can't. */
export async function ways(width, height) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const video = await first(['avc1.640028', 'avc1.4d0028', 'avc1.42e028'].map((codec) => ({ codec, width, height, bitrate: BITRATE, framerate: FPS, avc: { format: 'avc' } })), (c) => VideoEncoder.isConfigSupported(c));
  if (!video) return null;
  const audio = typeof AudioEncoder === 'undefined' ? null : await first(['mp4a.40.2', 'opus'].map((codec) => ({ codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 })), (c) => AudioEncoder.isConfigSupported(c));
  return { video, audio };
}

/** film: {w, h, scale, secs, music, paint(c, t)}. progress(share, canvas) hears how far it is; stopped() says whether to give up. */
export async function record(film, { progress = () => {}, stopped = () => false } = {}) {
  const width = film.w * film.scale, height = film.h * film.scale, way = await ways(width, height);
  if (!way) throw Object.assign(new Error('no encoder here'), { code: 'unable' });
  const tracks = [], broken = [], tooLate = () => { if (broken.length) throw broken[0]; if (stopped()) throw Object.assign(new Error('stopped'), { code: 'stopped' }); };
  const keep = (track) => (chunk, more) => {
    const data = new Uint8Array(chunk.byteLength), setup = more?.decoderConfig?.description;
    chunk.copyTo(data);
    if (setup && !track.setup) track.setup = new Uint8Array(ArrayBuffer.isView(setup) ? setup.buffer.slice(setup.byteOffset, setup.byteOffset + setup.byteLength) : setup.slice(0));
    track.samples.push({ data, key: chunk.type === 'key', at: chunk.timestamp, length: 0, micros: chunk.duration });
  };

  let sound = null;
  if (way.audio) {
    const work = scoring(film.music, RATE);
    let sides;
    for (let until = performance.now() + 12; ;) { const step = work.next(); if (step.done) { sides = step.value; break; } if (performance.now() > until) { tooLate(); await breath(); until = performance.now() + 12; } }
    const opus = way.audio.codec === 'opus', track = { kind: 'audio', codec: opus ? 'opus' : 'aac', rate: RATE, scale: RATE, bitrate: way.audio.bitrate, setup: null, samples: [] };
    sound = new AudioEncoder({ output: keep(track), error: (e) => broken.push(e) });
    sound.configure(way.audio);
    for (let i = 0; i < sides[0].length; i += RATE / 10) {
      const n = Math.min(RATE / 10, sides[0].length - i), data = new Float32Array(n * 2);
      data.set(sides[0].subarray(i, i + n)); data.set(sides[1].subarray(i, i + n), n);
      const piece = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / RATE) * 1e6), data });
      sound.encode(piece); piece.close();
    }
    await sound.flush(); sound.close(); tooLate();
    for (const s of track.samples) s.length = opus ? Math.round(((s.micros || 20000) / 1e6) * RATE) : 1024;
    tracks.push(track);
  }

  const track = { kind: 'video', width, height, scale: FPS * 1000, setup: null, samples: [] }, pictures = new VideoEncoder({ output: keep(track), error: (e) => broken.push(e) });
  pictures.configure(way.video);
  const c = new Canvas(film.w, film.h), small = document.createElement('canvas'), big = document.createElement('canvas'), image = new ImageData(new Uint8ClampedArray(c.px.buffer), film.w, film.h);
  small.width = film.w; small.height = film.h; big.width = width; big.height = height;
  const from = small.getContext('2d'), to = big.getContext('2d', { alpha: false }), n = Math.round(film.secs * FPS), finer = overlay();
  to.imageSmoothingEnabled = false;
  try {
    for (let i = 0; i < n; i++) {
      film.paint(c, i / FPS);
      from.putImageData(image, 0, 0); to.drawImage(small, 0, 0, width, height); finer(to, c, film.scale);
      const frame = new VideoFrame(big, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      pictures.encode(frame, { keyFrame: i % (FPS * 2) === 0 }); frame.close();
      progress((i + 1) / n, c);
      do { await breath(); tooLate(); } while (pictures.encodeQueueSize > 6);
    }
    await pictures.flush(); tooLate();
  } finally { if (pictures.state !== 'closed') pictures.close(); }
  for (let i = 1; i < track.samples.length; i++) if (track.samples[i].at <= track.samples[i - 1].at) throw new Error('pictures out of order');
  for (const s of track.samples) s.length = 1000;
  tracks.unshift(track);
  return { blob: new Blob(mp4(tracks), { type: 'video/mp4' }), sound: way.audio ? tracks[1].codec : null };
}
