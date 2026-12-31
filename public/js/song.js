// The song: an original chiptune, written as notes and played by the small
// synthesizer below. No recordings and no samples, so nothing to license.
//
// It is eight bars that go round. Every part (bass, bells, tune ...) is made as
// a loop of the same length over the same chords, and a screen only decides how
// loud each part is. That way the music changes with the screens and never
// breaks off. The bells use five notes close to a gamelan's pelog.

export const BPM = 120, BARS = 8, BAR = 240 / BPM, LOOP = BARS * BAR;
const STEP = BAR / 16;

// ------------------------------------------------------------------- notes ---
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const pitch = (name) => { const m = /^([A-G])(#?)(\d)$/.exec(name); return SEMI[m[1]] + (m[2] ? 1 : 0) + (m[3] - -1) * 12; };
const hertz = (n) => 440 * 2 ** ((n - 69) / 12);

/** "A4:3 C5:3 -:2" is a note, how many sixteenths it lasts, and - for a rest. A bar is 16. */
export function line(text) {
  const out = [];
  let at = 0;
  for (const word of text.replace(/\|/g, ' ').trim().split(/\s+/)) {
    const [name, len] = word.split(':');
    if (name !== '-') out.push({ at, len: +len, note: pitch(name) });
    at += +len;
  }
  return Object.assign(out, { length16: at });
}

//                F                G             Em             Am             Dm7               G               C                E7
export const CHORDS = [['F3', 'A3', 'C4', 'E4'], ['G3', 'B3', 'D4', 'F4'], ['E3', 'G3', 'B3', 'D4'], ['A3', 'C4', 'E4', 'G4'], ['D3', 'F3', 'A3', 'C4'], ['G3', 'B3', 'D4', 'F4'], ['C3', 'E3', 'G3', 'B3'], ['E3', 'G#3', 'B3', 'D4']];
const ROOTS = ['F2', 'G2', 'E2', 'A2', 'D2', 'G2', 'C2', 'E2'], THEN = ['C3', 'D3', 'B2', 'E3', 'A2', 'D3', 'G2', 'B2']; // the root, and the fifth above it

export const TUNE = line(`A4:3 C5:3 E5:2 D5:4 C5:4 | B4:3 D5:3 G5:2 F5:2 E5:2 D5:4 | E5:3 G5:3 B5:2 A5:2 G5:2 E5:4 | C5:3 B4:3 A4:2 E5:8 |
  F5:3 E5:3 D5:2 A4:4 D5:4 | G5:3 F5:3 E5:2 D5:4 B4:4 | C5:3 E5:3 G5:2 C6:6 B5:2 | B5:4 G#5:4 E5:6 -:2`);
export const LOW = line(`F4:3 A4:3 C5:2 A4:4 A4:4 | G4:3 B4:3 D5:2 D5:2 B4:2 B4:4 | B4:3 E5:3 G5:2 E5:2 E5:2 B4:4 | A4:3 G4:3 E4:2 C5:8 |
  A4:3 A4:3 F4:2 F4:4 A4:4 | B4:3 B4:3 B4:2 B4:4 G4:4 | G4:3 C5:3 E5:2 G5:6 G5:2 | G#5:4 E5:4 B4:6 -:2`);
export const RUN = line(`F5:2 C5:1 F5:1 A5:2 G5:2 F5:2 E5:2 C5:4 | G5:2 D5:1 G5:1 B5:2 A5:2 G5:2 F5:2 D5:4 | E5:2 B4:1 E5:1 G5:2 F#5:2 E5:2 D5:2 B4:4 | A4:1 C5:1 E5:1 A5:1 G5:2 E5:2 D5:2 C5:2 A4:4 |
  D5:2 A4:1 D5:1 F5:2 E5:2 D5:2 C5:2 A4:4 | B4:2 D5:2 G5:2 B5:2 A5:2 G5:2 F5:2 D5:2 | E5:2 G5:1 E5:1 C6:4 B5:2 G5:2 E5:4 | G#5:2 B5:2 E6:4 D6:2 B5:2 G#5:4`);
export const BELLS = line(`E6:3 C6:3 B5:2 C6:4 G5:4 | B5:3 G5:3 F5:2 G5:4 B5:4 | E6:3 B5:3 G5:2 B5:4 E5:4 | C6:3 E6:3 B5:2 C6:4 G5:4 |
  F6:3 E6:3 C6:2 F5:4 C6:4 | B5:3 F6:3 G5:2 B5:4 G6:4 | E6:3 G6:3 C6:2 G5:4 E6:4 | B5:3 E6:3 B5:2 E5:8`);

// -------------------------------------------------------------- instruments ---
// Every sound that runs past the end of the loop carries on at its start.

/** Rounds off the corners of a pulse, so high notes stay clean. */
const soften = (p, d) => (p < d ? (p /= d, p + p - p * p - 1) : p > 1 - d ? (p = (p - 1) / d, p * p + p + p + 1) : 0);

function pulse(out, rate, at, secs, note, { duty = 0.5, gain = 0.2, hold = 0.65, fade = 0.09, wobble = 0, dark = 0.55 } = {}) {
  const n = Math.round((secs + 0.06) * rate), start = Math.round(at * rate), len = out.length, f = hertz(note), end = secs * rate, rise = 0.004 * rate, drop = 0.06 * rate;
  let p = 0, low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, bend = wobble && t > 0.16 ? 1 + wobble * Math.min(1, (t - 0.16) * 5) * Math.sin((t - 0.16) * 36) : 1, d = (f * bend) / rate;
    p += d; if (p >= 1) p -= 1;
    let v = p < duty ? 1 : -1, q = p - duty; if (q < 0) q += 1;
    v += soften(p, d) - soften(q, d) - (2 * duty - 1); // the last part takes out the constant push of a narrow pulse
    low += dark * (v - low);
    const env = Math.min(1, i / rise) * (hold + (1 - hold) * Math.exp(-t / fade)) * (i > end ? Math.max(0, 1 - (i - end) / drop) : 1);
    out[(start + i) % len] += low * env * gain;
  }
}

function round(out, rate, at, secs, note, { gain = 0.4, fade = Infinity } = {}) { // a soft triangle, for the bass
  const n = Math.round((secs + 0.03) * rate), start = Math.round(at * rate), len = out.length, d = hertz(note) / rate, end = secs * rate;
  let p = 0.25;
  for (let i = 0; i < n; i++) {
    p += d; if (p >= 1) p -= 1;
    const tri = 1 - 4 * Math.abs(p - 0.5), v = tri * (1.35 - 0.35 * tri * tri); // a little fuller than a plain one
    out[(start + i) % len] += v * gain * Math.min(1, i / (0.003 * rate)) * (i > end ? Math.max(0, 1 - (i - end) / (0.03 * rate)) : 1) * Math.exp(-i / rate / fade);
  }
}

function bell(out, rate, at, note, { gain = 0.2, ring = 0.7 } = {}) {
  const start = Math.round(at * rate), len = out.length, w = (2 * Math.PI * hertz(note)) / rate;
  // three tones that turn like clock hands and die away: the note, a high clang and its octave
  for (const [ratio, loud, last] of [[1, 1, ring], [2.756, 0.28, ring * 0.22], [2.01, 0.16, ring * 0.5]]) {
    const n = Math.round(last * 6 * rate), shrink = Math.exp(-1 / (last * rate)), c = Math.cos(w * ratio) * shrink, d = Math.sin(w * ratio) * shrink, rise = 0.002 * rate;
    let x = gain * loud, y = 0;
    for (let i = 0; i < n; i++) { out[(start + i) % len] += i < rise ? (y * i) / rise : y; const z = x * c - y * d; y = x * d + y * c; x = z; }
  }
}

function kick(out, rate, at, gain = 0.8) {
  const n = Math.round(0.24 * rate), start = Math.round(at * rate), len = out.length;
  let p = 0;
  for (let i = 0; i < n; i++) { const t = i / rate; p += (46 + 150 * Math.exp(-t / 0.028)) / rate; out[(start + i) % len] += gain * Math.sin(2 * Math.PI * p) * Math.min(1, i / (0.001 * rate)) * Math.exp(-t / 0.075) * Math.min(1, (n - i) / (0.02 * rate)); }
}

/** Noise as old game consoles made it: one bit at a time from a shift register. */
function hiss(out, rate, at, secs, { gain = 0.3, fade = 0.05, speed = 11000, bright = 0.6, seed = 1 } = {}) {
  const n = Math.round(secs * rate), start = Math.round(at * rate), len = out.length;
  let reg = (seed * 7919) & 0x7fff || 1, hold = 0, bit = 1, low = 0;
  for (let i = 0; i < n; i++) {
    hold += speed / rate;
    while (hold >= 1) { hold -= 1; const b = (reg ^ (reg >> 1)) & 1; reg = (reg >> 1) | (b << 14); bit = reg & 1 ? 1 : -1; }
    low += (1 - bright) * (bit - low);
    out[(start + i) % len] += gain * (bit - low) * Math.exp(-i / rate / fade) * Math.min(1, i / (0.0008 * rate)) * Math.min(1, (n - i) / (0.01 * rate));
  }
}
const snare = (out, rate, at, gain = 0.4, seed = 1) => { hiss(out, rate, at, 0.2, { gain, fade: 0.055, speed: 9000, bright: 0.8, seed }); pulse(out, rate, at, 0.05, 55, { gain: gain * 0.35, hold: 0, fade: 0.03, dark: 0.3 }); };
const hat = (out, rate, at, gain = 0.12, seed = 1, secs = 0.05) => hiss(out, rate, at, secs, { gain, fade: secs / 3, speed: 22000, bright: 0.25, seed });

/** A note and two echoes of it, three sixteenths apart. */
function* echoed(list, play, echo = 0.3) {
  for (const n of list) {
    const at = n.at * STEP, secs = n.len * STEP;
    play(at, secs, n.note, 1); play(at + 3 * STEP, Math.min(secs, STEP * 2), n.note, echo); play(at + 6 * STEP, Math.min(secs, STEP * 2), n.note, echo * 0.4);
    yield;
  }
}

/** The parts. Each fills one loop, a note at a time, so a page can do it in small pieces. */
export const PARTS = {
  *bass(o, r) { for (let b = 0; b < BARS; b++) { const lo = pitch(ROOTS[b]), up = pitch(THEN[b]); for (const [s, l, n] of [[0, 3, lo], [3, 3, lo], [6, 2, lo + 12], [8, 3, up], [11, 1, lo], [12, 2, lo + 12], [14, 2, up]]) { round(o, r, b * BAR + s * STEP, l * STEP * 0.86, n, { gain: 0.3 }); pulse(o, r, b * BAR + s * STEP, l * STEP * 0.8, n + 12, { duty: 0.25, gain: 0.06, hold: 0.5, fade: 0.1, dark: 0.2 }); } yield; } }, // the thin layer an octave up is what small speakers can play
  *low(o, r) { for (let b = 0; b < BARS; b++) { round(o, r, b * BAR, BAR * 0.98, pitch(ROOTS[b]), { gain: 0.3, fade: 1.6 }); pulse(o, r, b * BAR, BAR * 0.95, pitch(ROOTS[b]) + 12, { duty: 0.5, gain: 0.05, hold: 0.3, fade: 0.7, dark: 0.1 }); yield; } }, // one long note a bar, for the quiet screens
  *pad(o, r) { for (let b = 0; b < BARS; b++) for (const [i, n] of CHORDS[b].entries()) { for (let s = 0; s < 16; s += 4) pulse(o, r, b * BAR + (s + i) * STEP, STEP * 3.6, pitch(n) + 12, { duty: 0.5, gain: 0.1, hold: 0.35, fade: 0.2, dark: 0.12 }); yield; } },
  *arp(o, r) { for (let b = 0; b < BARS; b++) { const c = CHORDS[b].map(pitch), up = [c[0], c[1], c[2], c[3], c[0] + 12, c[3], c[2], c[1]]; for (let s = 0; s < 16; s++) pulse(o, r, b * BAR + s * STEP, STEP * 0.6, up[s % 8] + 12, { duty: 0.25, gain: s % 4 ? 0.11 : 0.15, hold: 0.2, fade: 0.05, dark: 0.4 }); yield; } },
  *tune(o, r) { yield* echoed(TUNE, (at, secs, n, v) => pulse(o, r, at, secs * 0.9, n, { duty: 0.25, gain: 0.24 * v, hold: 0.6, fade: 0.12, wobble: 0.006, dark: 0.45 })); },
  *second(o, r) { yield* echoed(LOW, (at, secs, n, v) => pulse(o, r, at, secs * 0.9, n, { duty: 0.5, gain: 0.13 * v, hold: 0.55, fade: 0.12, wobble: 0.004, dark: 0.3 }), 0.2); },
  *run(o, r) { yield* echoed(RUN, (at, secs, n, v) => pulse(o, r, at, secs * 0.8, n, { duty: 0.125, gain: 0.23 * v, hold: 0.55, fade: 0.08, wobble: 0.005, dark: 0.5 }), 0.24); },
  *bells(o, r) {
    yield* echoed(BELLS, (at, secs, n, v) => bell(o, r, at, n, { gain: 0.2 * v, ring: 0.55 }), 0.3);
    for (const b of [0, 4]) { bell(o, r, b * BAR, pitch(ROOTS[b]) + 12, { gain: 0.3, ring: 1.4 }); yield; } // the gong
  },
  *beat(o, r) { for (let b = 0; b < BARS; b++) { const t = (s) => b * BAR + s * STEP; kick(o, r, t(0)); kick(o, r, t(8)); if (b % 2) kick(o, r, t(10), 0.5); snare(o, r, t(4), 0.34, b + 1); snare(o, r, t(12), 0.34, b + 9); for (const s of [2, 6, 10, 14]) hat(o, r, t(s), 0.26, s + b, s === 14 ? 0.11 : 0.05); yield; } },
  *drive(o, r) {
    for (let b = 0; b < BARS; b++) {
      const t = (s) => b * BAR + s * STEP;
      for (let s = 0; s < 16; s++) if (s % 4 !== 2) hat(o, r, t(s), s % 4 ? 0.13 : 0.2, s * 3 + b);
      kick(o, r, t(3), 0.5); kick(o, r, t(6), 0.6); kick(o, r, t(14), 0.5);
      if (b % 4 === 3) [13, 14, 15].forEach((s, i) => snare(o, r, t(s), 0.16 + i * 0.05, s));
      if (b % 4 === 0) hiss(o, r, t(0), 1, { gain: 0.16, fade: 0.28, speed: 22000, bright: 0.4, seed: 5 });
      yield;
    }
  },
};
export const NAMES = Object.keys(PARTS);

/** Where each part sits between the left (-1) and the right (1). */
export const PLACE = { arp: -0.4, second: 0.4, bells: 0.25, pad: -0.15, run: 0.1 };

// ----------------------------------------------------------------- screens ---
/** How loud each part is on each screen. What isn't named is silent. */
export const MIX = {
  home: { low: 0.8, pad: 0.9, bells: 0.8 },
  wait: { low: 0.9, pad: 0.8, arp: 1.3 },
  cover: { bass: 0.8, pad: 0.8, tune: 0.9, arp: 0.4 },
  days: { bass: 0.9, tune: 0.9, arp: 0.7, beat: 0.75 },
  month: { bass: 0.9, bells: 0.7, arp: 0.8, second: 0.7, beat: 0.8 },
  streak: { low: 0.9, pad: 0.9, bells: 1 },
  day: { bass: 0.9, run: 1.05, beat: 1, drive: 1, arp: 0.5 },
  hours: { low: 1, arp: 1.1, bells: 0.9, pad: 0.8 },
  languages: { low: 1, pad: 1.1, tune: 0.65, bells: 0.4 },
  repo: { bass: 1, run: 0.9, arp: 0.9, beat: 0.85, drive: 0.6 },
  shelf: { bass: 0.9, tune: 0.8, second: 0.8, beat: 0.8, pad: 0.5 },
  card: { bass: 0.95, tune: 0.9, second: 0.9, arp: 0.6, beat: 0.9, drive: 0.6, bells: 0.4 },
  quiet: { low: 0.8, pad: 0.9, bells: 0.8 },
};
/** One number over everything, so the loudest screen stays clear of clipping. */
export const LEVEL = 0.75;

/** The two sides of a part, as browsers place it. */
export const sides = (name) => { const a = (((PLACE[name] ?? 0) + 1) * Math.PI) / 4; return [Math.cos(a), Math.sin(a)]; };

/** One part as sound: one loop of it, from -1 to 1. */
export function part(name, rate) {
  const out = new Float32Array(Math.round(LOOP * rate));
  for (const _ of PARTS[name](out, rate)) void _;
  return out;
}

/** The last bar of a clip: up the chord of C, and let it ring. */
function* ending(o, r) {
  round(o, r, 0, BAR * 0.9, pitch('C2'), { gain: 0.32, fade: 0.9 }); kick(o, r, 0, 0.5); hiss(o, r, 0, 1.2, { gain: 0.14, fade: 0.35, speed: 22000, bright: 0.4, seed: 5 });
  for (const [i, n] of ['C5', 'E5', 'G5', 'C6'].entries()) { pulse(o, r, i * STEP, BAR * 0.5, pitch(n), { duty: 0.25, gain: 0.13, hold: 0.25, fade: 0.35, dark: 0.4 }); bell(o, r, i * STEP + (i === 3 ? 0 : 0.01), pitch(n) + 12, { gain: 0.1, ring: 0.5 }); yield; }
}

/** The music for a clip: list is [[screen, seconds], ...]. Answers the left and right side. */
export function soundtrack(list, rate = 48000, turn = 0.25) {
  const total = list.reduce((s, [, secs]) => s + secs, 0), n = Math.round(total * rate), L = new Float32Array(n), R = new Float32Array(n), stop = total - BAR;
  for (const name of NAMES) {
    const loop = part(name, rate), [a, b] = sides(name);
    let at = 0, was = null;
    for (const [id, secs] of list) {
      const now = MIX[id]?.[name] ?? 0, from = Math.round(at * rate), to = Math.min(n, Math.round((at + secs) * rate));
      if (was || now) for (let i = from; i < to; i++) {
        const k = was === null ? 1 : Math.min(1, (i - from) / (turn * rate)), late = Math.max(0, Math.min(1, 1 - (i / rate - stop) / 0.03)), v = loop[i % loop.length] * ((was ?? 0) + (now - (was ?? 0)) * k) * late * LEVEL;
        L[i] += v * a; R[i] += v * b;
      }
      was = now; at += secs;
    }
  }
  const last = new Float32Array(Math.round(BAR * 3 * rate));
  for (const _ of ending(last, rate)) void _;
  for (let i = 0, from = Math.round(stop * rate); from + i < n; i++) { const v = last[i] * Math.SQRT1_2 * LEVEL * 0.8 * Math.min(1, (n - from - i) / (0.35 * rate)); L[from + i] += v; R[from + i] += v; }
  return [L, R];
}
