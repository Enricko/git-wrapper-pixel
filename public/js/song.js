// The music: original chiptunes, written as notes and played by the small
// synthesizer below. No recordings and no samples, so nothing to license.
//
// Every screen has a piece of its own that starts with it. In the story each
// is four bars long, exactly as long as its screen, so the next one comes in on
// the beat. On top come the sounds of what is to be seen (cues.js), on the same
// beat. The bells use five notes close to a gamelan's pelog.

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

export const CHORDS = {
  F: ['F3', 'A3', 'C4', 'E4'], G: ['G3', 'B3', 'D4', 'F4'], Em: ['E3', 'G3', 'B3', 'D4'], Am: ['A3', 'C4', 'E4', 'G4'],
  Dm: ['D3', 'F3', 'A3', 'C4'], C: ['C3', 'E3', 'G3', 'B3'], E7: ['E3', 'G#3', 'B3', 'D4'],
};
const ROOT = { F: 'F2', G: 'G2', Em: 'E2', Am: 'A2', Dm: 'D2', C: 'C2', E7: 'E2' }, FIFTH = { F: 'C3', G: 'D3', Em: 'B2', Am: 'E3', Dm: 'A2', C: 'G2', E7: 'B2' };

/** What each screen plays: its chords, a bar each, its melodies, and how loud each part is.
 *  loud is how loud the whole piece is (its average), whatever its parts add up to. */
const piece = (bpm, loud, chords, parts, lines = {}) => { const list = chords.split(' '), bar = 240 / bpm; return { bpm, loud, chords: list, parts, bar, step: bar / 16, secs: bar * list.length, lines: Object.fromEntries(Object.entries(lines).map(([k, v]) => [k, line(v)])) }; };
export const PIECES = {
  // the front page: calm bells over the village
  home: piece(120, 0.075, 'F G Em Am Dm G C E7', { low: 0.8, pad: 0.9, bells: 0.8 }, {
    bells: `E6:3 C6:3 B5:2 C6:4 G5:4 | B5:3 G5:3 F5:2 G5:4 B5:4 | E6:3 B5:3 G5:2 B5:4 E5:4 | C6:3 E6:3 B5:2 C6:4 G5:4 |
      F6:3 E6:3 C6:2 F5:4 C6:4 | B5:3 F6:3 G5:2 B5:4 G6:4 | E6:3 G6:3 C6:2 G5:4 E6:4 | B5:3 E6:3 B5:2 E5:8` }),
  // looking someone up: something is about to happen
  wait: piece(160, 0.08, 'Dm G', { low: 0.9, pad: 0.7, arp: 1.2, tick: 0.5 }),
  // a name and a year: a small fanfare
  cover: piece(160, 0.115, 'C F Am G', { bass: 0.8, pad: 0.7, tune: 1, arp: 0.35, beat: 0.45 }, {
    tune: 'C5:4 E5:4 G5:4 C6:4 | A5:6 G5:2 F5:4 A5:4 | E5:4 A5:4 C6:4 B5:4 | D6:4 B5:4 G5:6 -:2' }),
  // the town at night: a walk down the street
  days: piece(160, 0.105, 'Am Dm G C', { bass: 1, pad: 0.5, second: 1.1, beat: 0.6 }, {
    second: 'E5:3 G5:3 A5:2 C6:4 A5:4 | D5:3 F5:3 A5:2 F5:6 -:2 | B4:3 D5:3 G5:2 F5:4 D5:4 | E5:6 D5:2 C5:6 -:2' }),
  // the garden: soft chords under the notes of the trees, then all in blossom
  month: piece(160, 0.1, 'F G C C', { bass: 0.6, pad: 1, soft: 1, bells: 0.55 }, {
    soft: '-:16 | -:16 | C5:6 B4:2 G4:4 E5:4 | G5:12 -:4', bells: '-:16 | -:16 | G5:4 C6:4 E6:4 G6:4 | E6:8 C6:8' }),
  // lanterns over the lake: slow, no drums
  streak: piece(160, 0.075, 'Am F C G', { low: 1, pad: 0.8, soft: 0.9 }, { soft: 'E5:8 C5:8 | A4:8 F5:8 | G5:8 E5:8 | D5:14 -:2' }),
  // the volcano: it broods for two bars, and in the third it breaks loose
  day: piece(160, 0.125, 'Am E7 Am E7', { bass: 0.8, brood: 1, run: 1.1, burst: 1 }, {
    brood: 'A3:4 C4:4 E4:4 C4:4 | G#3:4 B3:4 D4:4 G#4:4 | -:16 | -:16', run: '-:16 | -:16 | A5:3 G5:3 E5:2 C5:2 D5:2 E5:4 | E5:3 D5:3 B4:2 G#5:4 B5:4' }),
  // the hours: a music box that ticks
  hours: piece(160, 0.075, 'Dm G C Am', { low: 0.8, arp: 0.55, bells: 1, tick: 0.9 }, { bells: 'F5:4 A5:4 D6:8 | D6:4 B5:4 G5:8 | E5:4 G5:4 C6:8 | A5:8 E5:8' }),
  // the study: an easy tune by lamplight
  languages: piece(160, 0.09, 'C Am Dm G', { low: 0.7, pad: 0.7, soft: 1.3, bass: 0.35 }, { soft: 'E5:6 G5:2 B5:8 | C6:6 A5:2 E5:8 | F5:6 A5:2 D5:8 | G5:4 F5:4 D5:6 -:2' }),
  // the arcade: fast and bright
  repo: piece(160, 0.12, 'C C F G', { bass: 1, run: 1, arp: 0.5, beat: 0.85, drive: 0.5 }, {
    run: 'C5:2 E5:2 G5:2 C6:2 G5:2 E5:2 G5:4 | E5:2 G5:2 C6:2 E6:2 C6:2 G5:2 E5:4 | F5:2 A5:2 C6:2 F6:2 C6:2 A5:2 F5:4 | G5:2 B5:2 D6:2 G6:2 F6:2 D6:2 B5:4' }),
  // the shelf: a march for the cups
  shelf: piece(160, 0.11, 'F G Am C', { bass: 0.9, pad: 0.5, tune: 0.9, beat: 0.7 }, { tune: 'A5:4 C6:4 F5:6 -:2 | B5:4 D6:4 G5:6 -:2 | C6:3 C6:1 C6:4 E6:6 -:2 | E6:4 D6:4 C6:6 -:2' }),
  // the card: the whole band
  card: piece(160, 0.125, 'F G Em Am Dm G C E7', { bass: 0.95, tune: 0.9, second: 0.9, arp: 0.5, beat: 0.9, drive: 0.5, bells: 0.35 }, {
    tune: `A4:3 C5:3 E5:2 D5:4 C5:4 | B4:3 D5:3 G5:2 F5:2 E5:2 D5:4 | E5:3 G5:3 B5:2 A5:2 G5:2 E5:4 | C5:3 B4:3 A4:2 E5:8 |
      F5:3 E5:3 D5:2 A4:4 D5:4 | G5:3 F5:3 E5:2 D5:4 B4:4 | C5:3 E5:3 G5:2 C6:6 B5:2 | B5:4 G#5:4 E5:6 -:2`,
    second: `F4:3 A4:3 C5:2 A4:4 A4:4 | G4:3 B4:3 D5:2 D5:2 B4:2 B4:4 | B4:3 E5:3 G5:2 E5:2 E5:2 B4:4 | A4:3 G4:3 E4:2 C5:8 |
      A4:3 A4:3 F4:2 F4:4 A4:4 | B4:3 B4:3 B4:2 B4:4 G4:4 | G4:3 C5:3 E5:2 G5:6 G5:2 | G#5:4 E5:4 B4:6 -:2`,
    bells: `E6:8 C6:8 | B5:8 G5:8 | E6:8 B5:8 | C6:8 E6:8 | F6:8 C6:8 | B5:8 G6:8 | E6:8 G6:8 | B5:8 E6:8` }),
  // nothing to count: a lullaby
  quiet: piece(120, 0.065, 'Am F C G', { low: 0.8, pad: 0.9, bells: 0.7 }, { bells: 'E5:8 C6:8 | A5:8 F5:8 | G5:8 E6:8 | D6:8 B5:8' }),
};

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

/** A soft voice, between a flute and an ocarina. */
function flute(out, rate, at, secs, note, { gain = 0.2 } = {}) {
  const n = Math.round((secs + 0.09) * rate), start = Math.round(at * rate), len = out.length, end = secs * rate, f = hertz(note);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate; p += (f * (1 + (t > 0.2 ? 0.004 * Math.sin((t - 0.2) * 32) : 0))) / rate;
    const v = Math.sin(2 * Math.PI * p) + 0.18 * Math.sin(4 * Math.PI * p) + 0.09 * Math.sin(6 * Math.PI * p);
    out[(start + i) % len] += v * gain * Math.min(1, i / (0.02 * rate)) * (0.75 + 0.25 * Math.exp(-t / 0.25)) * (i > end ? Math.max(0, 1 - (i - end) / (0.09 * rate)) : 1);
  }
}

/** A note and two echoes of it, three sixteenths apart. */
function* echoed(list, STEP, play, echo = 0.3) {
  for (const n of list) {
    const at = n.at * STEP, secs = n.len * STEP;
    play(at, secs, n.note, 1); play(at + 3 * STEP, Math.min(secs, STEP * 2), n.note, echo); play(at + 6 * STEP, Math.min(secs, STEP * 2), n.note, echo * 0.4);
    yield;
  }
}

/** The parts. Each fills the length of its piece, a note at a time, so a page can do it in small pieces. */
export const PARTS = {
  *bass(o, r, { chords, bar, step }) { for (const [b, k] of chords.entries()) { const lo = pitch(ROOT[k]), up = pitch(FIFTH[k]); for (const [s, l, n] of [[0, 3, lo], [3, 3, lo], [6, 2, lo + 12], [8, 3, up], [11, 1, lo], [12, 2, lo + 12], [14, 2, up]]) { round(o, r, b * bar + s * step, l * step * 0.86, n, { gain: 0.3 }); pulse(o, r, b * bar + s * step, l * step * 0.8, n + 12, { duty: 0.25, gain: 0.06, hold: 0.5, fade: 0.1, dark: 0.2 }); } yield; } }, // the thin layer an octave up is what small speakers can play
  *low(o, r, { chords, bar }) { for (const [b, k] of chords.entries()) { round(o, r, b * bar, bar * 0.98, pitch(ROOT[k]), { gain: 0.3, fade: 1.6 }); pulse(o, r, b * bar, bar * 0.95, pitch(ROOT[k]) + 12, { duty: 0.5, gain: 0.05, hold: 0.3, fade: 0.7, dark: 0.1 }); yield; } }, // one long note a bar, for the quiet screens
  *pad(o, r, { chords, bar, step }) { for (const [b, k] of chords.entries()) for (const [i, n] of CHORDS[k].entries()) { for (let s = 0; s < 16; s += 4) pulse(o, r, b * bar + (s + i) * step, step * 3.6, pitch(n) + 12, { duty: 0.5, gain: 0.1, hold: 0.35, fade: 0.2, dark: 0.12 }); yield; } },
  *arp(o, r, { chords, bar, step }) { for (const [b, k] of chords.entries()) { const c = CHORDS[k].map(pitch), up = [c[0], c[1], c[2], c[3], c[0] + 12, c[3], c[2], c[1]]; for (let s = 0; s < 16; s++) pulse(o, r, b * bar + s * step, step * 0.6, up[s % 8] + 12, { duty: 0.25, gain: s % 4 ? 0.11 : 0.15, hold: 0.2, fade: 0.05, dark: 0.4 }); yield; } },
  *tune(o, r, { lines, step }) { yield* echoed(lines.tune, step, (at, secs, n, v) => pulse(o, r, at, secs * 0.9, n, { duty: 0.25, gain: 0.24 * v, hold: 0.6, fade: 0.12, wobble: 0.006, dark: 0.45 })); },
  *second(o, r, { lines, step }) { yield* echoed(lines.second, step, (at, secs, n, v) => pulse(o, r, at, secs * 0.9, n, { duty: 0.5, gain: 0.16 * v, hold: 0.55, fade: 0.12, wobble: 0.004, dark: 0.3 }), 0.2); },
  *soft(o, r, { lines, step }) { yield* echoed(lines.soft, step, (at, secs, n, v) => flute(o, r, at, secs * 0.92, n, { gain: 0.2 * v }), 0.22); },
  *brood(o, r, { lines, step }) { yield* echoed(lines.brood, step, (at, secs, n, v) => { pulse(o, r, at, secs * 0.7, n, { duty: 0.5, gain: 0.18 * v, hold: 0.4, fade: 0.12, dark: 0.18 }); if (v === 1) kick(o, r, at, 0.45); }, 0.25); },
  *run(o, r, { lines, step }) { yield* echoed(lines.run, step, (at, secs, n, v) => pulse(o, r, at, secs * 0.8, n, { duty: 0.125, gain: 0.23 * v, hold: 0.55, fade: 0.08, wobble: 0.005, dark: 0.5 }), 0.24); },
  *bells(o, r, { lines, step, chords, bar }) {
    yield* echoed(lines.bells, step, (at, secs, n, v) => bell(o, r, at, n, { gain: 0.2 * v, ring: 0.55 }), 0.3);
    for (let b = 0; b < chords.length; b += 4) { bell(o, r, b * bar, pitch(ROOT[chords[b]]) + 12, { gain: 0.3, ring: 1.4 }); yield; } // the gong
  },
  *tick(o, r, { chords, step }) { for (let s = 0; s < chords.length * 16; s += 8) { wood(o, r, s * step, s % 16 ? 1050 : 1400, 0.3); yield; } },
  *beat(o, r, piece) { for (let b = 0; b < piece.chords.length; b++) { drums(o, r, piece, b); yield; } },
  *drive(o, r, piece) { for (let b = 0; b < piece.chords.length; b++) { pushing(o, r, piece, b); yield; } },
  *burst(o, r, piece) { for (let b = piece.chords.length / 2; b < piece.chords.length; b++) { drums(o, r, piece, b); pushing(o, r, piece, b); yield; } }, // drums for the second half only
};
function drums(o, r, { bar, step }, b) {
  const t = (s) => b * bar + s * step;
  kick(o, r, t(0)); kick(o, r, t(8)); if (b % 2) kick(o, r, t(10), 0.5); snare(o, r, t(4), 0.34, b + 1); snare(o, r, t(12), 0.34, b + 9);
  for (const s of [2, 6, 10, 14]) hat(o, r, t(s), 0.26, s + b, s === 14 ? 0.11 : 0.05);
}
function pushing(o, r, { bar, step }, b) {
  const t = (s) => b * bar + s * step;
  for (let s = 0; s < 16; s++) if (s % 4 !== 2) hat(o, r, t(s), s % 4 ? 0.13 : 0.2, s * 3 + b);
  kick(o, r, t(3), 0.5); kick(o, r, t(6), 0.6); kick(o, r, t(14), 0.5);
  if (b % 4 === 3) [13, 14, 15].forEach((s, i) => snare(o, r, t(s), 0.16 + i * 0.05, s));
}
function wood(out, rate, at, hz, gain) {
  const n = Math.round(0.07 * rate), start = Math.round(at * rate), len = out.length;
  for (let i = 0; i < n; i++) { const t = i / rate; out[(start + i) % len] += gain * Math.sin(2 * Math.PI * hz * t) * Math.min(1, i / (0.001 * rate)) * Math.exp(-t / 0.012); }
}

// ------------------------------------------------------------------ sounds ---
/** Sounds for things on the screen: (out, rate, at, note, gain). */
export const SOUNDS = {
  plink: (o, r, at, n, g) => bell(o, r, at, n, { gain: 0.2 * g, ring: 0.22 }),
  chime: (o, r, at, n, g) => bell(o, r, at, n, { gain: 0.26 * g, ring: 0.7 }),
  pluck: (o, r, at, n, g) => { round(o, r, at, 0.24, n, { gain: 0.3 * g, fade: 0.09 }); pulse(o, r, at, 0.16, n + 12, { duty: 0.5, gain: 0.07 * g, hold: 0.1, fade: 0.05, dark: 0.3 }); },
  step: (o, r, at, n, g) => { wood(o, r, at, 420, 0.22 * g); },
  hop: (o, r, at, n, g) => glide(o, r, at, 0.22, [[0, 300], [0.22, 900]], 0.12 * g, 0.5),
  thud: (o, r, at, n, g) => { kick(o, r, at, 0.5 * g); hiss(o, r, at, 0.07, { gain: 0.12 * g, fade: 0.02, speed: 5000, bright: 0.7, seed: 3 }); },
  blip: (o, r, at, n, g) => pulse(o, r, at, 0.045, n, { duty: 0.25, gain: 0.14 * g, hold: 0.8, dark: 0.5 }),
  coin: (o, r, at, n, g) => { pulse(o, r, at, 0.08, n, { duty: 0.5, gain: 0.16 * g, hold: 0.9, dark: 0.45 }); pulse(o, r, at + 0.09, 0.4, n + 5, { duty: 0.5, gain: 0.16 * g, hold: 0.1, fade: 0.14, dark: 0.45 }); },
  pop: (o, r, at, n, g) => { hiss(o, r, at, 0.5, { gain: 0.2 * g, fade: 0.12, speed: 14000, bright: 0.6, seed: n }); kick(o, r, at, 0.22 * g); },
  rumble: (o, r, at, n, g) => { // it grows for a second and a half
    const len = Math.round(1.5 * r), start = Math.round(at * r); let low = 0, reg = 0x2aaa;
    for (let i = 0; i < len && start + i < o.length; i++) { if (i % 24 === 0) { const b = (reg ^ (reg >> 1)) & 1; reg = (reg >> 1) | (b << 14); } low += 0.03 * ((reg & 1 ? 1 : -1) - low); const u = i / len; o[start + i] += low * 1.3 * g * u * u * Math.min(1, (len - i) / (0.02 * r)) * (0.7 + 0.3 * Math.sin(i / r * 70)); }
  },
  boom: (o, r, at, n, g) => { hiss(o, r, at, 1.6, { gain: 0.32 * g, fade: 0.36, speed: 3200, bright: 0.75, seed: 11 }); glide(o, r, at, 1.1, [[0, 130], [0.12, 62], [1.1, 34]], 0.5 * g, null, 0.35); },
  meow: (o, r, at, n, g) => glide(o, r, at, 0.75, [[0, 330], [0.16, 620], [0.42, 560], [0.75, 300]], 0.2 * g, 0.3), // from far down the crater
};
/** A tone that slides through [second, hertz] points; duty null makes it a sine. */
function glide(out, rate, at, secs, points, gain, duty = 0.5, fade = Infinity) {
  const n = Math.round(secs * rate), start = Math.round(at * rate), len = out.length;
  let p = 0, low = 0, k = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    while (k < points.length - 2 && t > points[k + 1][0]) k++;
    const [t0, a] = points[k], [t1, b] = points[k + 1], d = (a * (b / a) ** Math.min(1, (t - t0) / (t1 - t0))) / rate;
    p += d; if (p >= 1) p -= 1;
    let v;
    if (duty === null) v = Math.sin(2 * Math.PI * p); else { let q = p - duty; if (q < 0) q += 1; v = (p < duty ? 1 : -1) + soften(p, d) - soften(q, d) - (2 * duty - 1); low += 0.22 * (v - low); v = low; }
    out[(start + i) % len] += v * gain * Math.min(1, i / (0.012 * rate)) * Math.min(1, (n - i) / (0.08 * rate)) * Math.exp(-t / fade);
  }
}

export const NAMES = Object.keys(PARTS);

/** Where each part sits between the left (-1) and the right (1). */
export const PLACE = { arp: -0.4, second: 0.35, bells: 0.25, pad: -0.15, run: 0.1, tick: 0.3 };
export const sides = (name) => { const a = (((PLACE[name] ?? 0) + 1) * Math.PI) / 4; return [Math.cos(a), Math.sin(a)]; };

/** One part of a piece as sound, from -1 to 1. */
export function part(id, name, rate) {
  const p = PIECES[id], out = new Float32Array(Math.round(p.secs * rate));
  for (const _ of PARTS[name](out, rate, p)) void _;
  return out;
}

/** A whole piece, its left and right side. It goes round without a seam. Pauses now and then, so a page stays quick. */
export function* compose(id, rate) {
  const p = PIECES[id], n = Math.round(p.secs * rate), L = new Float32Array(n), R = new Float32Array(n);
  for (const [name, gain] of Object.entries(p.parts)) {
    const one = new Float32Array(n), [a, b] = sides(name);
    for (const _ of PARTS[name](one, rate, p)) yield _;
    for (let i = 0; i < n; i++) { const v = one[i] * gain; L[i] += v * a; R[i] += v * b; }
    yield;
  }
  // as loud as it should be, and never so loud that the sounds on top would clip
  let sum = 0, top = 0;
  for (let i = 0; i < n; i++) { sum += L[i] * L[i] + R[i] * R[i]; top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); }
  const k = Math.min(p.loud / Math.sqrt(sum / (2 * n)), 0.6 / top);
  for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k; }
  return [L, R];
}

/** The sounds of a screen in one track: list is [[second, sound, note, gain], ...]. */
export function* effects(list, secs, rate) {
  const out = new Float32Array(Math.round((secs + 3) * rate)); // room for the last ones to die away
  for (const [at, name, note = 60, gain = 1] of list) { SOUNDS[name](out, rate, at, note, gain); yield; }
  let top = 0;
  for (const v of out) top = Math.max(top, Math.abs(v));
  if (top > 0.42) for (let i = 0; i < out.length; i++) out[i] *= 0.42 / top;
  return out;
}
const all = (work) => { for (;;) { const { done, value } = work.next(); if (done) return value; } };
export const composed = (id, rate) => all(compose(id, rate));
export const sounded = (list, secs, rate) => all(effects(list, secs, rate));

const BAR = 1.5, STEP = BAR / 16;
/** The last bar of a clip: up the chord of C, and let it ring. */
function* ending(o, r) {
  round(o, r, 0, BAR * 0.9, pitch('C2'), { gain: 0.32, fade: 0.9 }); kick(o, r, 0, 0.5); hiss(o, r, 0, 1.2, { gain: 0.14, fade: 0.35, speed: 22000, bright: 0.4, seed: 5 });
  for (const [i, n] of ['C5', 'E5', 'G5', 'C6'].entries()) { pulse(o, r, i * STEP, BAR * 0.5, pitch(n), { duty: 0.25, gain: 0.13, hold: 0.25, fade: 0.35, dark: 0.4 }); bell(o, r, i * STEP + (i === 3 ? 0 : 0.01), pitch(n) + 12, { gain: 0.1, ring: 0.5 }); yield; }
}

/** The music for a clip: list is [[screen, seconds, sounds], ...]. Answers the left and right side. */
export const soundtrack = (list, rate = 48000) => all(scoring(list, rate));
/** The same, a little at a time. */
export function* scoring(list, rate) {
  const total = list.reduce((s, [, secs]) => s + secs, 0), n = Math.round(total * rate), L = new Float32Array(n), R = new Float32Array(n), stop = Math.round((total - BAR) * rate), edge = 0.03 * rate;
  let at = 0;
  for (const [id, secs, cues = []] of list) {
    const [a, b] = yield* compose(id, rate), fx = yield* effects(cues, secs, rate), from = Math.round(at * rate), to = Math.min(n, Math.round((at + secs) * rate)), end = Math.min(to, stop);
    for (let i = from; i < end; i++) { const k = Math.min(1, (i - from) / (0.004 * rate), (end - i) / edge), j = (i - from) % a.length; L[i] += a[j] * k; R[i] += b[j] * k; }
    for (let i = 0; i < fx.length && from + i < stop; i++) { const v = fx[i] * Math.SQRT1_2 * Math.min(1, (stop - from - i) / edge); L[from + i] += v; R[from + i] += v; }
    at += secs;
  }
  const last = new Float32Array(Math.round(BAR * 3 * rate));
  yield* ending(last, rate);
  for (let i = 0; stop + i < n; i++) { const v = last[i] * Math.SQRT1_2 * 0.6 * Math.min(1, (n - stop - i) / (0.35 * rate)); L[stop + i] += v; R[stop + i] += v; }
  return [L, R];
}
