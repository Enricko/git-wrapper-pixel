// Keeps looked-up years for a while, asks once when many want the same one,
// and holds back anyone who looks up a great many names.

export class Store {
  constructor({ keep = 6 * 3600e3, keepMiss = 10 * 60e3, size = 2000, now = Date.now } = {}) {
    Object.assign(this, { keep, keepMiss, size, now });
    this.map = new Map();
    this.asking = new Map();
  }

  peek(key) {
    const hit = this.map.get(key);
    if (!hit || hit.until < this.now()) return null;
    this.map.delete(key); this.map.set(key, hit); // most recent last
    return hit;
  }

  put(key, entry, ms) {
    this.map.set(key, { ...entry, until: this.now() + ms });
    while (this.map.size > this.size) this.map.delete(this.map.keys().next().value);
  }

  /** The kept value, or what load() brings. Errors that will not change soon are kept too. */
  async get(key, load) {
    const hit = this.peek(key);
    if (hit) { if (hit.error) throw hit.error; return hit.value; }
    if (this.asking.has(key)) return this.asking.get(key);
    const work = (async () => {
      try {
        const value = await load();
        this.put(key, { value }, this.keep);
        return value;
      } catch (error) {
        if (['missing', 'organization'].includes(error.code)) this.put(key, { error }, this.keepMiss);
        throw error;
      } finally { this.asking.delete(key); }
    })();
    this.asking.set(key, work);
    return work;
  }
}

/** Lets a few pieces of work run at once and a few more wait; the rest are turned away. */
export class Queue {
  constructor({ at = 4, wait = 40, full = () => new Error('full') } = {}) { Object.assign(this, { at, wait, full }); this.running = 0; this.line = []; }

  async run(work) {
    if (this.running >= this.at) {
      if (this.line.length >= this.wait) throw this.full();
      await new Promise((go) => this.line.push(go)); // whoever finishes hands over the place
    } else this.running++;
    try { return await work(); } finally { const next = this.line.shift(); if (next) next(); else this.running--; }
  }
}

/** So many tries per visitor in a stretch of time. */
export class Turnstile {
  constructor({ tries = 30, per = 10 * 60e3, now = Date.now } = {}) { Object.assign(this, { tries, per, now }); this.seen = new Map(); }

  allow(who) {
    const t = this.now(), list = (this.seen.get(who) ?? []).filter((x) => x > t - this.per);
    if (list.length >= this.tries) { this.seen.set(who, list); return false; }
    list.push(t);
    this.seen.delete(who); this.seen.set(who, list);
    if (this.seen.size > 5000) this.seen.delete(this.seen.keys().next().value);
    return true;
  }
}
