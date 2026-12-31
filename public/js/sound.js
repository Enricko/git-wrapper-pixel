// Plays the music and the sounds on the page. Each screen's piece starts with
// the screen, stops with it when the story is held, and goes on from the same
// spot. Browsers keep quiet until the first tap or key, so that is when it
// starts; the button turns it off, and that is remembered.

import { PIECES, compose, effects } from './song.js';

const RATE = 32000, KEY = 'pixel-year-sound'; // every piece is a whole number of samples at this rate
const Context = () => globalThis.AudioContext ?? globalThis.webkitAudioContext;

export class Sound {
  /** clock says how many seconds the present screen has been on. */
  constructor({ changed = () => {}, clock = () => 0 } = {}) {
    Object.assign(this, { changed, clock });
    this.can = !!Context();
    this.on = true;
    try { this.on = globalThis.localStorage.getItem(KEY) !== 'off'; } catch { /* nothing is kept here */ }
    this.screen = 'home'; this.held = false; this.asleep = false; this.busy = false;
    this.ctx = null; this.live = [];
    this.pieces = {}; this.sounds = {}; // what is ready: sides as numbers, or as the browser's own buffers
    this.order = ['home', 'wait']; this.cues = {}; this.year = 0;
  }

  /** Whether music is coming out right now. */
  get playing() { return this.on && this.ctx?.state === 'running'; }

  /** The screens of a story, in order: [[id, sounds], ...]. */
  story(list) {
    this.year++; this.sounds = {};
    this.cues = Object.fromEntries(list.filter(([, cues]) => cues.length));
    this.order = [...list.map(([id]) => id), 'home', 'wait'];
    if (this.on) this.prepare();
  }

  /** What to work out next: the present screen first, then those after it. */
  todo() {
    const at = Math.max(0, this.order.indexOf(this.screen));
    for (const id of [this.screen, ...this.order.slice(at), ...this.order.slice(0, at)]) {
      if (PIECES[id] && !this.pieces[id]) return ['pieces', id, compose(id, RATE)];
      if (this.cues[id] && !this.sounds[id]) return ['sounds', id, effects(this.cues[id], PIECES[id].secs, RATE)];
    }
    return null;
  }

  /** Works the music out a few milliseconds at a time, so that the picture stays smooth. */
  prepare() {
    if (!this.can || !this.on || this.busy) return;
    this.busy = true;
    let job = null, year = 0;
    const go = () => {
      const until = performance.now() + 7;
      do {
        if (job && job[0] === 'sounds' && year !== this.year) job = null; // another name by now
        if (!job) { job = this.todo(); year = this.year; if (!job) { this.busy = false; return; } }
        const [kind, id, work] = job, step = work.next();
        if (step.done) { this[kind][id] = kind === 'pieces' ? step.value : [step.value]; job = null; if (id === this.screen) this.start(kind); }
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
      this.out = this.ctx.createGain(); this.out.gain.value = 0.9;
      this.out.connect(this.ctx.destination);
      this.ctx.onstatechange = () => this.changed();
    }
    this.prepare();
    const go = () => { if (!this.live.length) this.scene(this.screen); this.changed(); };
    // after a click some browsers start at once, others have to be asked
    if (this.ctx.state === 'running') go(); else Promise.resolve(this.ctx.resume?.()).then(go, () => {});
  }

  /** The music of a screen, from where the screen is. */
  scene(id) {
    this.screen = id;
    this.stop();
    if (!this.held) { this.start('pieces'); this.start('sounds'); }
  }

  start(kind) {
    const c = this.ctx, id = this.screen;
    let ready = this[kind][id];
    if (!c || c.state !== 'running' || !ready || !this.on || this.held || this.live.some((x) => x.kind === kind)) return;
    if (Array.isArray(ready)) { // from here on the browser has the only copy
      const buffer = c.createBuffer(ready.length, ready[0].length, RATE);
      ready.forEach((side, i) => buffer.getChannelData(i).set(side));
      ready = this[kind][id] = buffer;
    }
    const src = c.createBufferSource(), gain = c.createGain(), at = c.currentTime + 0.015, from = Math.max(0, this.clock() + 0.015), loop = kind === 'pieces';
    if (!loop && from >= ready.duration) return;
    src.buffer = ready; src.loop = loop;
    // straight in on the first beat, softly when it joins on the way
    gain.gain.setValueAtTime(from < 0.12 ? 1 : 0, at); if (from >= 0.12) gain.gain.linearRampToValueAtTime(1, at + 0.12);
    src.connect(gain); gain.connect(this.out);
    src.start(at, loop ? from % ready.duration : from);
    this.live.push({ kind, src, gain });
  }

  stop() {
    const t = this.ctx?.currentTime;
    for (const { src, gain } of this.live) { gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, 0.035); src.stop(t + 0.3); }
    this.live = [];
  }

  /** While the story is held, so is the music. */
  hold(held) {
    if (held === this.held) return;
    this.held = held;
    if (held) this.stop(); else this.scene(this.screen);
  }

  /** The button. The first press on a page that is still silent only starts the music. */
  toggle() {
    if (this.on && !this.playing) this.wake();
    else {
      this.on = !this.on;
      try { if (this.on) globalThis.localStorage.removeItem(KEY); else globalThis.localStorage.setItem(KEY, 'off'); } catch { /* it holds for this visit */ }
      if (this.on) { this.wake(); this.scene(this.screen); } else { this.stop(); const c = this.ctx; setTimeout(() => { if (!this.on) c?.suspend?.(); }, 500); }
    }
    this.changed();
  }

  /** Nothing plays while the page is out of sight. */
  sleep(asleep) {
    this.asleep = asleep;
    if (!this.ctx) return;
    if (asleep) { this.stop(); this.ctx.suspend?.(); } else if (this.on) this.wake();
  }
}
