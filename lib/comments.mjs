// The comments, one line of JSON each in a file that outlives an update.
// Nothing about the visitor is kept: only the name, the words and the time.

import { randomBytes } from 'node:crypto';
import { appendFileSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export class Comments {
  constructor(dir, { now = Date.now, most = 2000 } = {}) { Object.assign(this, { file: path.join(dir, 'comments.jsonl'), now, most, list: [], seen: '' }); }

  /** All of them, the newest first. Read again when the file changed, so what is removed there is gone at once. */
  all() {
    let is;
    try { is = statSync(this.file); } catch (err) { if (err.code !== 'ENOENT') throw err; this.seen = ''; this.list = []; return this.list; }
    const mark = `${is.ino} ${is.size} ${is.mtimeMs}`;
    if (mark !== this.seen) {
      this.list = readFileSync(this.file, 'utf8').split('\n').flatMap((line) => { try { const c = JSON.parse(line); return c?.id && c.user && c.text && c.at ? [c] : []; } catch { return []; } }).reverse();
      this.seen = mark;
    }
    return this.list;
  }

  add({ user, text }) {
    const one = { id: randomBytes(5).toString('hex'), user, text, at: this.now() }, had = this.all();
    appendFileSync(this.file, `${JSON.stringify(one)}\n`, { mode: 0o600 });
    if (had.length > this.most * 1.1) this.write(this.all().slice(0, this.most)); // the oldest make room
    return one;
  }

  /** Takes comments away by their ids, and says how many that were. */
  remove(ids) {
    const had = this.all(), left = had.filter((c) => !ids.includes(c.id));
    if (left.length < had.length) this.write(left);
    return had.length - left.length;
  }

  write(list) {
    writeFileSync(`${this.file}.new`, [...list].reverse().map((c) => `${JSON.stringify(c)}\n`).join(''), { mode: 0o600 });
    renameSync(`${this.file}.new`, this.file);
  }
}
