import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BELLS, LEVEL, LOOP, LOW, MIX, NAMES, RUN, TUNE, part, sides, soundtrack } from '../public/js/song.js';
import { facts } from '../public/js/facts.js';
import { screens } from '../public/js/scenes.js';
import { readFileSync } from 'node:fs';

const RATE = 32000, parts = Object.fromEntries(NAMES.map((n) => [n, part(n, RATE)]));
const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test('every melody fills eight bars exactly', () => { for (const l of [TUNE, LOW, RUN, BELLS]) assert.equal(l.length16, 128); });

test('loops are whole, and join without a click', () => {
  for (const [name, x] of Object.entries(parts)) {
    assert.equal(x.length, LOOP * RATE);
    assert.ok(x.every(Number.isFinite), name);
    let most = 0;
    for (let i = 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1]));
    assert.ok(Math.abs(x[0] - x.at(-1)) <= Math.max(0.02, most / 4), `${name} clicks where it starts again`);
    assert.ok(Math.abs(x.reduce((a, b) => a + b, 0) / x.length) < 0.005, `${name} leans to one side`);
  }
});

test('no screen is loud enough to clip, and none is silent', () => {
  for (const [id, mix] of Object.entries(MIX)) {
    const L = new Float32Array(LOOP * RATE), R = new Float32Array(LOOP * RATE);
    for (const [name, gain] of Object.entries(mix)) { const [a, b] = sides(name); parts[name].forEach((v, i) => { L[i] += v * gain * LEVEL * a; R[i] += v * gain * LEVEL * b; }); }
    const top = Math.max(peak(L), peak(R));
    assert.ok(top < 0.85 && top > 0.25, `${id}: ${top.toFixed(2)}`);
  }
});

test('the tune is in tune', () => {
  const x = parts.tune, power = (from, n, hz) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = (2 * Math.PI * hz * i) / RATE; a += x[from + i] * Math.cos(w); b += x[from + i] * Math.sin(w); } return Math.hypot(a, b); };
  for (const n of TUNE.filter((k) => k.len >= 3)) {
    const from = Math.round(n.at * 0.125 * RATE) + 800, len = 8000, hz = (k) => 440 * 2 ** ((k - 69) / 12), here = power(from, len, hz(n.note));
    assert.ok(here > 1.8 * power(from, len, hz(n.note + 1)) && here > 1.8 * power(from, len, hz(n.note - 1)), `note at ${n.at}`);
  }
});

test('every screen has its own mix', () => {
  const f = facts(JSON.parse(readFileSync(new URL('../public/sample/enricko.json', import.meta.url))));
  for (const s of screens(f)) assert.ok(MIX[s.id], s.id);
  for (const mix of Object.values(MIX)) for (const name of Object.keys(mix)) assert.ok(parts[name], name);
});

test('the music of a clip is as long as the clip and ends in silence', () => {
  const [L, R] = soundtrack([['cover', 4], ['streak', 4], ['card', 8]], RATE);
  assert.equal(L.length, 16 * RATE); assert.equal(R.length, L.length);
  assert.ok(peak(L) < 0.85 && peak(R) < 0.85); assert.ok(Math.abs(L.at(-1)) < 0.001);
  for (let s = 0; s < 15; s++) assert.ok(peak(L.subarray(s * RATE, (s + 1) * RATE)) > 0.03, `silent at ${s}`);
});
