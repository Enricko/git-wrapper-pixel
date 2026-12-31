import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { CHORDS, PIECES, PARTS, SOUNDS, composed, part, pitch, sounded, soundtrack } from '../public/js/song.js';
import { cues } from '../public/js/cues.js';
import { facts } from '../public/js/facts.js';
import { screens } from '../public/js/scenes.js';

const RATE = 32000, F = facts(JSON.parse(readFileSync(new URL('../public/sample/enricko.json', import.meta.url)))), LIST = screens(F);
const DONE = Object.fromEntries(Object.keys(PIECES).map((id) => [id, composed(id, RATE)]));
const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test('every screen has a piece of its own, just as long as the screen', () => {
  for (const { id, secs } of LIST) { assert.ok(PIECES[id], id); if (Number.isFinite(secs)) assert.equal(PIECES[id].secs, secs, id); }
  for (const id of ['home', 'wait', 'quiet']) assert.ok(PIECES[id]);
  assert.equal(new Set(Object.values(PIECES).map((p) => JSON.stringify([p.chords, p.parts, p.lines]))).size, Object.keys(PIECES).length);
  const tunes = LIST.map(({ id }) => JSON.stringify(PIECES[id].lines)); assert.equal(new Set(tunes).size, tunes.length, 'no two screens share a tune');
});

test('every melody fills its bars, and its long notes on the beat belong to the chord', () => {
  for (const [id, p] of Object.entries(PIECES)) for (const [name, l] of Object.entries(p.lines)) {
    assert.equal(l.length16, p.chords.length * 16, `${id} ${name}`); assert.ok(p.parts[name], `${id} plays its ${name}`);
    let fits = 0, all = 0;
    for (const n of l) if (n.at % 8 === 0) { all++; const chord = CHORDS[p.chords[Math.floor(n.at / 16)]].map((c) => pitch(c) % 12); if (chord.includes(n.note % 12)) fits++; }
    assert.ok(fits / all >= 0.75, `${id} ${name}: ${fits} of ${all}`);
  }
  for (const p of Object.values(PIECES)) for (const name of Object.keys(p.parts)) assert.ok(PARTS[name], name);
});

test('pieces go round without a click, lean to no side, and leave room for the sounds', () => {
  for (const [id, sides] of Object.entries(DONE)) for (const x of sides) {
    assert.equal(x.length, PIECES[id].secs * RATE); assert.ok(x.every(Number.isFinite), id);
    let most = 0;
    for (let i = 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1]));
    assert.ok(Math.abs(x[0] - x.at(-1)) <= Math.max(0.03, most / 3), `${id} clicks where it starts again`);
    assert.ok(Math.abs(x.reduce((a, b) => a + b, 0) / x.length) < 0.005, id);
    assert.ok(peak(x) <= 0.61 && peak(x) > 0.15, `${id}: ${peak(x)}`);
  }
});

test('the sounds come while the screen is there, and nothing clips', () => {
  for (const { id, secs } of LIST) {
    const list = cues(id, F), long = Number.isFinite(secs) ? secs : PIECES[id].secs;
    for (const [at, name, note = 60, gain = 1] of list) assert.ok(at >= 0 && at < long && SOUNDS[name] && note > 0 && gain > 0 && gain <= 1.3, `${id}: ${at} ${name}`);
    const fx = sounded(list, long, RATE);
    assert.ok(fx.every(Number.isFinite)); if (list.length) assert.ok(peak(fx) > 0.05, id);
    for (const side of DONE[id]) { let top = 0; for (let i = 0; i < fx.length; i++) top = Math.max(top, Math.abs(side[i % side.length] + fx[i])); assert.ok(top < 1, `${id}: ${top}`); }
  }
  // the garden plays the year: the biggest month has the highest note
  const notes = cues('month', F).filter(([, name]) => name === 'pluck');
  assert.equal(notes.length, F.months.filter((n) => n).length); assert.equal(Math.max(...notes.map((n) => n[2])), notes.find(([at]) => Math.abs(at - (0.375 + F.month.index * 0.1875)) < 1e-9)[2]);
});

test('the tune is in tune', () => {
  const x = part('cover', 'tune', RATE), p = PIECES.cover, power = (from, n, hz) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = (2 * Math.PI * hz * i) / RATE; a += x[from + i] * Math.cos(w); b += x[from + i] * Math.sin(w); } return Math.hypot(a, b); };
  for (const n of p.lines.tune.filter((k) => k.len >= 4)) {
    const from = Math.round(n.at * p.step * RATE) + 800, len = 8000, hz = (k) => 440 * 2 ** ((k - 69) / 12), here = power(from, len, hz(n.note));
    assert.ok(here > 1.5 * power(from, len, hz(n.note + 1)) && here > 1.5 * power(from, len, hz(n.note - 1)), `note at ${n.at}`);
  }
});

test('the music of a clip is as long as the clip and ends in silence', () => {
  const [L, R] = soundtrack([['cover', 4.5, cues('cover', F)], ['streak', 4.5, cues('streak', F)], ['card', 6, cues('card', F)]], RATE);
  assert.equal(L.length, 15 * RATE); assert.equal(R.length, L.length);
  assert.ok(peak(L) < 1 && peak(R) < 1); assert.ok(Math.abs(L.at(-1)) < 0.001);
  for (let s = 0; s < 14; s++) assert.ok(peak(L.subarray(s * RATE, (s + 1) * RATE)) > 0.03, `silent at ${s}`);
});

test('the page plays each piece from where its screen is', async () => {
  const starts = [], stops = [];
  class Context {
    state = 'running'; currentTime = 100; destination = {};
    param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
    createGain() { return { gain: this.param(), connect() {} }; }
    createBuffer(sides, n, rate) { return { duration: n / rate, sides, getChannelData: () => new Float32Array(n) }; }
    createBufferSource() { const src = { connect() {}, start: (at, from) => starts.push({ from, loop: src.loop, secs: src.buffer.duration }), stop: () => stops.push(1) }; return src; }
  }
  globalThis.AudioContext = Context;
  const { Sound } = await import('../public/js/sound.js');
  let at = 0;
  const sound = new Sound({ clock: () => at }), ready = async (id) => { for (let i = 0; i < 400 && !(sound.pieces[id] && (!sound.cues[id] || sound.sounds[id])); i++) await new Promise((r) => setTimeout(r, 5)); };
  sound.story([['cover', cues('cover', F)], ['streak', cues('streak', F)]]);
  // the music is often worked out before the first click: then it has to start with that click
  sound.screen = 'cover'; await ready('cover'); await ready('streak'); at = 1.2; sound.wake();
  assert.equal(starts.length, 2); assert.ok(starts.every((s) => Math.abs(s.from - 1.215) < 0.01));
  starts.length = 0; at = 0; sound.scene('streak');
  assert.deepEqual(starts.map((s) => [s.loop, s.secs]), [[true, 6], [false, 9]]); assert.ok(starts.every((s) => s.from < 0.03), 'from its first note');
  at = 2.5; sound.hold(true); assert.equal(sound.live.length, 0, 'held: silent');
  starts.length = 0; sound.hold(false); assert.equal(starts.length, 2); assert.ok(starts.every((s) => Math.abs(s.from - 2.5) < 0.03), 'and on from the same spot');
  at = 13; starts.length = 0; sound.scene('streak'); assert.equal(starts.length, 1, 'the sounds are over, the music goes round'); assert.ok(Math.abs(starts[0].from - 1.015) < 0.01);
  delete globalThis.AudioContext;
});
