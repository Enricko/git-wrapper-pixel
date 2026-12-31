// Plays the song on the page. Browsers keep quiet until the first tap or key,
// so that is when it starts; the button turns it off, and that is remembered.

import { LEVEL, LOOP, MIX, NAMES, PARTS, PLACE } from './song.js';

const RATE = 32000, KEY = 'pixel-year-sound', EASE = 0.1; // the song's loop is a whole number of samples at this rate
const Context = () => globalThis.AudioContext ?? globalThis.webkitAudioContext;

export class Sound {
  constructor({ changed = () => {} } = {}) {
    this.changed = changed;
    this.can = !!Context();
    this.on = true;
    try { this.on = globalThis.localStorage.getItem(KEY) !== 'off'; } catch { /* nothing is kept here */ }
    this.screen = 'home'; this.low = false; this.asleep = false;
    this.ctx = null; this.gains = {}; this.ready = {}; this.busy = false;
  }

  /** Whether music is coming out right now. */
  get playing() { return this.on && this.ctx?.state === 'running'; }

  /** Works out the parts a few milliseconds at a time, those of the present screen first. */
  prepare() {
    if (!this.can || !this.on || this.busy) return;
    this.busy = true;
    const todo = () => { const left = NAMES.filter((n) => !this.ready[n]); return left.find((n) => MIX[this.screen]?.[n]) ?? left[0]; };
    let name = null, out, work;
    const go = () => {
      const until = performance.now() + 7;
      do {
        if (!name) { name = todo(); if (!name) { this.busy = false; return; } out = new Float32Array(LOOP * RATE); work = PARTS[name](out, RATE); }
        if (work.next().done) { this.ready[name] = out; this.join(name); name = null; }
      } while (performance.now() < until);
      setTimeout(go, 4);
    };
    setTimeout(go, 0);
  }

  /** Call from a tap or a key press. */
  wake() {
    if (!this.can || !this.on || this.asleep) return;
    if (!this.ctx) {
      try { this.ctx = new (Context())(); } catch { this.can = false; this.changed(); return; }
      const c = this.ctx;
      this.out = c.createGain(); this.out.gain.value = 0;
      this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 18000;
      this.tone.connect(this.out); this.out.connect(c.destination);
      this.began = c.currentTime + 0.06;
      for (const name of NAMES) if (this.ready[name]) this.join(name);
      c.onstatechange = () => this.changed();
    }
    this.prepare();
    if (this.ctx.state !== 'running') Promise.resolve(this.ctx.resume?.()).then(() => this.changed(), () => {});
    this.volume();
  }

  /** Lets a finished part in, in step with those already playing. */
  join(name) {
    if (!this.ctx || this.gains[name]) return;
    const c = this.ctx, data = this.ready[name], sound = c.createBuffer(1, data.length, RATE), place = c.createStereoPanner?.() ?? c.createGain();
    if (place.pan) place.pan.value = PLACE[name] ?? 0; else place.gain.value = Math.SQRT1_2;
    sound.getChannelData(0).set(data);
    this.ready[name] = true; // the page keeps one copy
    const src = c.createBufferSource(), gain = c.createGain(), at = Math.max(c.currentTime + 0.03, this.began);
    src.buffer = sound; src.loop = true; gain.gain.value = 0;
    src.connect(gain); gain.connect(place); place.connect(this.tone);
    src.start(at, (at - this.began) % LOOP);
    this.gains[name] = gain;
    gain.gain.setTargetAtTime((MIX[this.screen]?.[name] ?? 0) * LEVEL, c.currentTime, EASE);
  }

  volume() { if (this.ctx) this.out.gain.setTargetAtTime(this.on ? (this.low ? 0.45 : 0.8) : 0, this.ctx.currentTime, EASE); }

  /** The mix for another screen. */
  scene(id) {
    if (id === this.screen) return;
    this.screen = id;
    if (this.ctx) for (const [name, gain] of Object.entries(this.gains)) gain.gain.setTargetAtTime((MIX[id]?.[name] ?? 0) * LEVEL, this.ctx.currentTime, EASE);
  }

  /** While the story is held, the music sounds as if from the next room. */
  hush(low) {
    if (low === this.low) return;
    this.low = low;
    if (this.ctx) { this.tone.frequency.setTargetAtTime(low ? 500 : 18000, this.ctx.currentTime, EASE); this.volume(); }
  }

  /** The button. The first press on a page that is still silent only starts the music. */
  toggle() {
    if (this.on && !this.playing) this.wake();
    else {
      this.on = !this.on;
      try { if (this.on) globalThis.localStorage.removeItem(KEY); else globalThis.localStorage.setItem(KEY, 'off'); } catch { /* it holds for this visit */ }
      if (this.on) this.wake(); else { this.volume(); const c = this.ctx; setTimeout(() => { if (!this.on) c?.suspend?.(); }, 500); }
    }
    this.changed();
  }

  /** Nothing plays while the page is out of sight. */
  sleep(asleep) {
    this.asleep = asleep;
    if (!this.ctx) return;
    if (asleep) this.ctx.suspend?.(); else if (this.on) this.wake();
  }
}
