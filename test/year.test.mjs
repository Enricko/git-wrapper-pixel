import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { coat, pick, roll, words } from '../public/js/coats.js';
import { FACES, HATS, NECKS, PATTERNS, dress } from '../public/js/catfox.js';
import { facts, levels, sentence } from '../public/js/facts.js';
import { SIZES, film, picture, stage } from '../public/js/pictures.js';
import { LANTERNS, lanternSpots, screens } from '../public/js/scenes.js';
import { Canvas, width } from '../public/js/canvas.js';
import { PLACES, button, homeLayout, homeScreen, insets, measure, menuLayout, menuScreen, pagesOf, sheetLayout, sheetScreen, shrink, storyLayout, toast, wallLayout, wallScreen } from '../public/js/ui.js';
import { Comments } from '../lib/comments.mjs';
import { EACH, MOST, ago, broken, clean } from '../public/js/remarks.js';
import { OUTSIDE, STAR, SUPPORT } from '../public/js/links.js';
import { mp4 } from '../public/js/mp4.js';
import { enlarged, lay, patch, resized } from '../public/js/fine.js';
import { hoursOf, lookUp } from '../lib/github.mjs';
import { Queue, Store, Turnstile } from '../lib/store.mjs';
import { decode } from '../lib/photo.mjs';
import { drawn } from '../lib/face.mjs';
import { png } from '../lib/png.mjs';
import { site } from '../server.mjs';
import { JPEG, github, repo } from './fake.mjs';

const flat = (set = {}) => { const d = new Array(365).fill(0); for (const [k, v] of Object.entries(set)) d[k] = v; return d; };
const token = 't';

test('facts come from the days alone', () => {
  const f = facts({ user: 'a', year: 2026, total: 12, days: flat({ 0: 1, 1: 2, 2: 1, 10: 5, 364: 3 }) });
  assert.deepEqual([f.active, f.streak.length, f.streak.text, f.day.date, f.day.count, f.month.name], [5, 3, 'Jan 1 to Jan 3', 'Jan 11', 5, 'January']);
  assert.equal(f.hours, null); assert.equal(f.languages, null);
  assert.equal(f.day.weekday, 'Sunday'); // 11 January 2026
  assert.match(sentence(f), /^12 contributions, a 3-day streak, the most in January\.$/);
});

test('a leap year has its extra day', async () => {
  const days = new Array(366).fill(0); days[59] = 4;
  const { fetch } = github({ a: { login: 'a', days } }, { year: 2028 });
  const f = facts(await lookUp('a', 2028, { token, fetch }));
  assert.equal(f.day.date, 'Feb 29');
});

test('levels: nothing is 0 and the busiest day is 4', () => {
  assert.deepEqual(levels([0, 1, 1]), [0, 4, 4]);
  assert.equal(levels([0, 1, 2, 3, 4, 50]).at(-1), 4);
});

test('hours use the clock on each commit, and the usual offset for those in UTC', () => {
  const { hours, read, utc } = hoursOf(['2026-05-01T21:10:00+07:00', '2026-05-01T14:20:00Z', '2026-12-31T18:00:00Z', '2027-01-01T00:30:00+07:00'], 2026);
  assert.equal(hours[21], 2); // the third is already 1 January there
  assert.equal(read, 2); assert.equal(utc, false);
  assert.equal(hoursOf(['2026-05-01T14:20:00Z'], 2026).utc, true);
});

test('private repositories never get through, copies count once', async () => {
  const mine = Array.from({ length: 130 }, (_, i) => [`c${i}`, `2026-11-${String(10 + (i % 15)).padStart(2, '0')}T09:00:00+07:00`]);
  const { fetch, calls } = github({ ann: {
    login: 'Ann', days: flat({ 300: 200 }), private: 7, made: ['2026-02-01T00:00:00Z', '2025-02-01T00:00:00Z'],
    repos: [repo('other', 'copy', 130), repo('Ann', 'real', 130), repo('Ann', 'secret', 900, { isPrivate: true }), repo('Ann', 'web', 5, { primaryLanguage: { name: 'CSS' } })],
    history: { 'Ann/real': mine, 'other/copy': mine, 'Ann/web': [['w1', '2026-11-20T10:00:00+07:00']] },
  } });
  const y = await lookUp('ann', 2026, { token, fetch });
  assert.equal(y.user, 'Ann');
  assert.deepEqual([y.top.owner, y.top.name, y.top.commits], ['Ann', 'real', 130]);
  assert.equal(y.commits.read, 131); assert.equal(y.commits.capped, false);
  assert.deepEqual(y.languages, [['Rust', 130], ['CSS', 5]]);
  assert.equal(y.newRepos, 1); assert.equal(y.private, 7);
  assert.ok(!JSON.stringify(y).includes('secret'));
  assert.ok(calls.every((c) => !JSON.stringify(c.variables).includes('secret')));
  assert.ok(!/message|email|bio|location/i.test(calls.map((c) => c.query).join()));
});

test('a very busy year is read in part and says so', async () => {
  const long = Array.from({ length: 5000 }, (_, i) => [`x${i}`, '2026-03-03T03:00:00Z']);
  const { fetch, calls } = github({ bo: { login: 'bo', days: flat({ 5: 5000 }), repos: [repo('bo', 'big', 5000)], history: { 'bo/big': long } } });
  const y = await lookUp('bo', 2026, { token, fetch });
  assert.equal(y.commits.capped, true); assert.equal(y.top.commits, 5000); assert.ok(calls.length <= 9);
});

test('names that cannot be shown', async () => {
  const { fetch } = github({ corp: { org: true } });
  const code = (name, io) => lookUp(name, 2026, { token, fetch, ...io }).then(() => null, (e) => e.code);
  assert.equal(await code('nobody'), 'missing');
  assert.equal(await code('corp'), 'organization');
  assert.equal(await code('a b'), 'invalid'); assert.equal(await code('-a'), 'invalid'); assert.equal(await code('../x'), 'invalid');
  assert.equal(await code('ann', { token: '' }), 'unavailable');
  assert.equal(await code('ann', github({}, { status: 403 })), 'busy');
  assert.equal(await code('ann', github({}, { status: 502 })), 'unavailable');
  assert.equal(await code('ann', { fetch: async () => { throw new Error('down'); } }), 'unavailable');
});

test('the store asks once, keeps, and forgets', async () => {
  let t = 0, asked = 0;
  const s = new Store({ now: () => t, keep: 100, keepMiss: 10, size: 2 }), load = async () => ++asked;
  assert.deepEqual(await Promise.all([s.get('a', load), s.get('a', load)]), [1, 1]);
  t = 50; assert.equal(await s.get('a', load), 1);
  t = 200; assert.equal(await s.get('a', load), 2);
  await s.get('b', load); await s.get('c', load);
  assert.equal(s.map.has('a'), false);
  const gate = new Turnstile({ tries: 2, per: 10, now: () => t });
  assert.deepEqual([gate.allow('x'), gate.allow('x'), gate.allow('x'), gate.allow('y')], [true, true, false, true]);
  t += 11; assert.equal(gate.allow('x'), true);
});

test('every name keeps its coat, and Enricko has his own', () => {
  assert.deepEqual(pick('Torvalds'), pick('torvalds'));
  assert.deepEqual(coat('ENRICKO').name, ['snow', 'grey', 'amber', 'sleepy', 'plain', 'scarf', 'none']);
  assert.ok(new Set(Array.from({ length: 200 }, (_, i) => pick(`user${i}`).join())).size > 90);
  for (let i = 0; i < 500; i++) assert.notDeepEqual(pick(`user${i}`).slice(0, 2), ['snow', 'grey']);
});

test('a visitor gets any cat and fox, and always another one after a click', () => {
  let look = roll();
  const seen = new Set();
  for (let i = 0; i < 300; i++) { const next = roll(look); assert.notEqual(next[0], look[0]); for (const k of [1, 3, 4, 6]) assert.notEqual(next[k], look[k]); assert.deepEqual(coat(next).name, next); assert.doesNotMatch(words(next), /undefined|none|plain/); look = next; seen.add(next.join()); }
  assert.ok(seen.size > 100);
});

test('every face, pattern, collar and hat is drawn, in colors that exist', () => {
  const seen = new Set();
  for (const face of FACES) for (const pattern of PATTERNS) for (const neck of NECKS) for (const hat of HATS) {
    const art = dress(face, pattern, neck, hat), { small } = coat(['night', 'red', 'green', face, pattern, neck, hat]);
    seen.add(art.SIT.join('\n'));
    for (const rows of [art.SIT, art.SHUT, art.BACK, ...art.WALK, ...art.TAILS, art.SLEEP, art.SLEEP_IN]) {
      assert.ok(rows.every((r) => r.length === rows[0].length), `${face} ${pattern} ${neck} ${hat}: uneven rows`);
      for (const ch of new Set(rows.join(''))) assert.ok(ch === '.' || /^#[0-9a-f]{6}$/.test(small[ch]), `${ch} in ${face} ${pattern} ${neck} ${hat}`);
    }
  }
  assert.equal(seen.size, FACES.length * PATTERNS.length * NECKS.length * HATS.length);
});

test('one lantern for each day of the streak, all of them in sight', () => {
  for (const [w, h] of [[176, 280], [195, 422], [180, 320], [480, 270], [320, 208]]) for (const n of [2, 45, 71, 200, 365]) {
    const { top, bottom } = insets(w, h, false), shore = h - bottom - (w > 300 ? 34 : 50), spots = lanternSpots({ w, h, top, bottom }, n, shore);
    assert.equal(spots.length, n); assert.equal(new Set(spots.map((p) => `${p.x},${p.y}`)).size, n, `${n} at ${w}x${h}: two in one place`);
    for (const p of spots) { assert.ok(p.x >= 9 && p.x < w - 9 && p.y >= 12 && p.y < shore); assert.ok(!(p.y < top + 80 && Math.abs(p.x - w / 2) < 60), 'behind the words'); }
    assert.ok(LANTERNS.at(n - 1, n) + 1.5 < 5, 'the last one is up while the screen is there');
  }
});

test('photos are read as they are: JPEG and PNG, and nothing else', () => {
  const near = (got, want) => got.every((v, i) => Math.abs(v - want[i]) < 14), at = (p, x, y) => [...p.rgb.subarray((y * p.w + x) * 3, (y * p.w + x) * 3 + 3)];
  const p = decode(JPEG);
  assert.deepEqual([p.w, p.h], [32, 32]);
  for (const [x, y, c] of [[5, 5, [208, 48, 48]], [26, 5, [48, 160, 80]], [5, 26, [48, 80, 192]], [26, 26, [240, 224, 160]]]) assert.ok(near(at(p, x, y), c), `${x},${y}: ${at(p, x, y)}`);
  const c = new Canvas(20, 20).rect(0, 0, 20, 20, '#102030').rect(10, 0, 10, 20, '#e0a060'), q = decode(png(c, 2)); // few colors
  assert.deepEqual([q.w, at(q, 3, 3), at(q, 33, 30)], [40, [16, 32, 48], [224, 160, 96]]);
  const many = new Canvas(20, 20); many.px.forEach((_, i) => { many.px[i] = (0xff000000 | (i * 641)) >>> 0; }); // more than fit a palette
  assert.deepEqual(at(decode(png(many)), 7, 9), [(187 * 641) & 255, ((187 * 641) >> 8) & 255, ((187 * 641) >> 16) & 255]);
  const later = Buffer.from(JPEG); later[later.indexOf(Buffer.from([0xff, 0xc0])) + 1] = 0xc2; // progressive
  const huge = Buffer.from(png(c)); huge.writeUInt32BE(60000, 16);
  for (const odd of [later, huge, JPEG.subarray(0, 60), png(c).subarray(0, 50), Buffer.from('GIF89a'), Buffer.from('<svg/>'), Buffer.alloc(0)]) assert.throws(() => decode(odd));
});

test('a face is 192 x 192 in a few dozen colors, whatever the photo', () => {
  for (const [w, h] of [[192, 192], [40, 40], [300, 90], [1, 1]]) {
    const f = drawn({ w, h, rgb: Uint8Array.from({ length: w * h * 3 }, (_, i) => (i * i * 7) & 255) }), used = new Set(f.rows.join(''));
    assert.equal(f.rows.length, 192); assert.ok(f.rows.every((r) => r.length === 192));
    assert.ok(Object.keys(f.colors).length <= 48); assert.ok([...used].every((l) => /^#[0-9a-f]{6}$/.test(f.colors[l])));
  }
});

test('the photo comes from GitHub alone, without the token, and only its drawing goes out', async () => {
  const { fetch, photos } = github({ ann: { login: 'ann', days: flat({ 3: 2 }), photo: JPEG }, bob: { login: 'bob', days: flat({ 3: 2 }) }, eve: { login: 'eve', days: flat({ 3: 2 }), photo: JPEG, photoAt: 'https://avatars.githubusercontent.com.evil.example/u/eve?s=192' }, odd: { login: 'odd', days: flat({ 3: 2 }), photo: Buffer.from('not a photo') } });
  const ann = await lookUp('ann', 2026, { token: 'sekrit-token', fetch });
  assert.equal(ann.face.rows.length, 192);
  assert.equal(photos.length, 1); assert.ok(!JSON.stringify(photos).toLowerCase().includes('authorization')); assert.ok(!JSON.stringify(photos).includes('sekrit'));
  assert.ok(!/avatars|https?:/.test(JSON.stringify(ann)));
  for (const who of ['bob', 'eve', 'odd']) { const y = await lookUp(who, 2026, { token, fetch }); assert.equal(y.face, null); assert.equal(y.total, 2); }
  assert.ok(photos.every((p) => p.url.startsWith('https://avatars.githubusercontent.com/')));
});

const FACE = drawn(decode(JPEG));
const PEOPLE = {
  photo: { user: 'p', total: 40, days: new Array(365).fill(1), face: FACE, pulls: 3, newRepos: 1, commits: { hours: new Array(24).fill(3), read: 72 }, languages: [['Rust', 9]], top: { owner: 'p', name: 'x', commits: 9, stars: 1, language: 'Rust' } },
  new: { user: 'n', total: 1, days: flat({ 362: 1 }) },
  quiet: { user: 'q', total: 0, days: flat() },
  busy: { user: 'a-really-long-github-username-of-39-chr', total: 99999, days: new Array(365).fill(274), pulls: 1843, issues: 1204, reviews: 2210, newRepos: 48, commits: { hours: new Array(24).fill(80), read: 1920, capped: true }, languages: [['Jupyter Notebook', 9], ['X', 8], ['Emacs Lisp', 7], ['C', 6], ['D', 5], ['E', 1]], top: { owner: 'some-very-long-organisation', name: 'kubernetes-operator-framework-for-everything', commits: 40123, stars: 123456, language: null } },
};
for (const [name, p] of Object.entries(PEOPLE)) test(`every screen draws at every size: ${name}`, () => {
  const f = facts({ year: 2026, ...p }), list = screens(f);
  assert.ok(list.every((x) => x.say && !/undefined|NaN|null/.test(x.say)));
  for (const [w, h] of [[176, 280], [195, 422], [215, 240], [480, 270], [700, 330], [320, 208]]) for (const [i, one] of list.entries()) {
    const { top, bottom } = insets(w, h, i === list.length - 1), paint = one.make(stage(f, w, h, top, bottom));
    for (const t of [0, 0.4, 1.3, 2.7, 9]) { const c = new Canvas(w, h); paint(c, t); assert.ok(!c.px.includes(0), `${one.id} leaves a hole at ${w}x${h}, ${t}s`); }
  }
  for (const kind of Object.keys(SIZES)) for (const { id } of list) { const { canvas, scale } = picture(f, kind, id, 'example.com/x'); assert.deepEqual([canvas.w * scale, canvas.h * scale], { story: [1080, 1920], post: [1080, 1350], wide: [1920, 1080], link: [1200, 630] }[kind]); assert.ok(!canvas.px.includes(0)); }
});

test('the cat and fox can be found and changed on every screen', () => {
  for (const face of [FACE, null]) {
    const f = facts({ year: 2026, ...PEOPLE.photo, face });
    for (const [w, h] of [[195, 422], [480, 270]]) for (const [i, one] of screens(f).entries()) {
      const { top, bottom } = insets(w, h, i === screens(f).length - 1), s = stage(f, w, h, top, bottom, false, ['snow', 'red', 'blue']), paint = one.make(s), a = new Canvas(w, h), b = new Canvas(w, h), at = one.id === 'days' ? 5 : 9;
      paint(a, at); s.coat = coat(['night', 'gold', 'green']); paint(b, at);
      const [x, y, cw, ch] = a.cat;
      assert.ok(x + cw > 0 && x < w && y + ch > 0 && y < h && cw * ch > 400, `${one.id}: ${a.cat}`);
      let inside = 0, all = 0;
      a.px.forEach((c, k) => { if (c === b.px[k]) return; all++; const px = k % w, py = Math.floor(k / w); if (px >= x - 16 && px < x + cw + 16 && py >= y - 2 && py < y + ch + 2) inside++; });
      assert.ok(all > 60 && inside === all, `${one.id} at ${w}x${h}: ${inside} of ${all}`);
    }
  }
});

test("the page's files are kept for good under this version's address, and only there", async () => {
  const handle = site({}), base = /src="(\/_\/v-[0-9a-f]{10})\/js\/app\.js"/.exec(String((await ask(handle, '/')).body))[1];
  const scripts = readdirSync(new URL('../public/js/', import.meta.url));
  assert.ok(scripts.length > 15);
  for (const file of [...scripts.map((n) => `/js/${n}`), '/style.css']) { const r = await ask(handle, base + file); assert.equal(r.status, 200); assert.match(r.head['Cache-Control'], /immutable/); }
  assert.equal((await ask(handle, '/_/js/app.js')).head['Cache-Control'], 'no-cache');
  assert.equal((await ask(handle, '/_/v-0000000000/js/app.js')).head['Cache-Control'], 'no-cache');
  assert.equal((await ask(handle, `${base}/icon.png`)).status, 200);
  for (const odd of ['/js/../server.mjs', '/../../server.mjs', '/js/nothing.js']) assert.ok((await ask(handle, base + odd)).status >= 400, odd);
});

const SCREENS = [[360, 560, 3], [390, 844, 3], [320, 568, 2], [412, 780, 2.625], [768, 1024, 2], [1440, 813, 1], [1920, 1080, 1], [844, 390, 3], [2560, 1300, 1], [1024, 768, 2], [1280, 720, 1]];
test('controls stay on the screen, clear of each other, big enough to tap, and are drawn', () => {
  const s = (m) => stage(facts({ year: 2026, ...PEOPLE.photo }), m.w, m.h, 20, 20);
  for (const [w, h, d] of SCREENS) {
    const m = measure(w, h, d), L = homeLayout(m.w, m.h), c = new Canvas(m.w, m.h), small = new Canvas(90, 160), tall = sheetLayout(m.w, m.h), busy = sheetLayout(m.w, m.h, { busy: true });
    const sets = [[L.field, L.go, L.sample, ...L.support], storyLayout(m.w, m.h, false), storyLayout(m.w, m.h, true), tall.items, busy.items], share = (set) => set.find((b) => b.id === 'share').box;
    const talky = storyLayout(m.w, m.h, true, { comments: 1200 }), menu = menuLayout(m.w, m.h, share(talky), { more: true }), few = menuLayout(m.w, m.h, share(sets[2])), wall = wallLayout(m.w, m.h, { pages: 3 });
    sets.push(talky, menu.items, few.items, [...wall.items, { id: 'line', box: wall.field }, { id: 'list', box: wall.list }]);
    for (const set of sets) {
      for (const { id, box: [x, y, bw, bh] } of set) assert.ok(x >= 0 && y >= 0 && x + bw <= m.w && y + bh <= m.h && bh * m.css >= 20, `${w}x${h}: ${id} ${[x, y, bw, bh]}`);
      for (const [i, a] of set.entries()) for (const b of set.slice(i + 1)) assert.ok(a.box[0] + a.box[2] <= b.box[0] || b.box[0] + b.box[2] <= a.box[0] || a.box[1] + a.box[3] <= b.box[1] || b.box[1] + b.box[3] <= a.box[1], `${w}x${h}: ${a.id} on ${b.id}`);
    }
    for (const id of [...OUTSIDE.map((p) => p.id), 'get', 'share', 'again', 'new']) assert.ok(sets[2].some((b) => b.id === id), `${id} is on the last page`);
    assert.ok(!sets[2].some((b) => b.id === 'talk') && talky.some((b) => b.id === 'talk')); assert.deepEqual(few.items.map((b) => b.id), PLACES.map((p) => p.id)); assert.equal(menu.items.length, few.items.length + 1);
    assert.ok(menu.box[0] >= 3 && menu.box[1] >= 2 && menu.box[0] + menu.box[2] <= m.w - 3 && menu.box[1] + menu.box[3] < share(talky)[1], `${w}x${h}: the menu is on the screen, above its button`);
    assert.ok(wall.list[3] >= 80 && wall.box[1] >= 2 && wall.box[1] + wall.box[3] <= m.h, `${w}x${h}: ${wall.list}`);
    homeScreen(s(m), 2026)(c, 2, L, {}); for (const b of [...sets[1], ...sets[2], ...L.support]) for (const how of [{}, { hot: true }, { focus: true, down: true }]) button(c, b, how);
    sheetScreen(c, tall, { small, part: 'Longest streak', count: '1 of 10' }); for (const b of tall.items) button(c, b); sheetScreen(c, busy, { small, busy: { done: 0.4 } }); toast(c, 'Picture saved.', 20, 1);
    menuScreen(c, menu); for (const b of [...talky, ...menu.items]) button(c, b); const said = pagesOf(Array.from({ length: 9 }, (_, i) => ({ user: 'someone-with-a-long-name-of-39-letters-x', text: 'a word or two '.repeat(1 + (i % 9)).trim(), at: 0 })), wall.list);
    for (const set of said) assert.ok(set.length && set.reduce((n, one) => n + one.high, -7) <= wall.list[3], `${w}x${h}: a page of comments fits`);
    wallScreen(c, wall, { user: 'ann', text: 'x'.repeat(140), caret: 140, pages: said, total: 9 }); wallScreen(c, wall, { user: 'ann', state: 'No comments yet.' }); const done = wallLayout(m.w, m.h, { pages: 3, full: true }); wallScreen(c, done, { user: 'ann', full: true, pages: said, total: 9 }); assert.deepEqual(done.items.map((b) => b.id), ['newer', 'older', 'close']);
    for (const b of [...sets[2], ...sets[3], ...talky, ...menu.items, ...wall.items, ...L.support].filter((q) => q.text || !q.icon)) assert.ok(width(b.label) <= b.box[2] - (b.text ? 14 : 4), `${w}x${h}: no room for "${b.label}"`);
    assert.ok(!c.px.includes(0)); const [vx, vy, vw, vh] = tall.view; assert.ok(vw >= 90 && vh >= 80 && vx >= 0 && vy + vh <= m.h);
  }
});

test('every picture and every moment of the film carries the address in the bottom right corner', () => {
  const f = facts({ year: 2026, ...PEOPLE.photo }), corner = (c) => { let n = 0; for (let y = c.h - 13; y < c.h; y++) for (let x = Math.floor(c.w * 0.45); x < c.w; x++) if (c.px[y * c.w + x] === 0xffc4f3ff) n++; return n; };
  for (const kind of Object.keys(SIZES)) for (const { id } of kind === 'link' ? [{ id: 'card' }] : screens(f)) {
    const one = picture(f, kind, id, 'git-wrapper-2026.lufria.tech').canvas; assert.ok(corner(one) > 120, `${kind} ${id}: ${corner(one)}`);
  }
  for (const kind of ['story', 'wide']) {
    const show = film(f, kind, 'git-wrapper-2026.lufria.tech'), c = new Canvas(show.w, show.h);
    assert.ok(show.secs > 30 && show.secs < 60); assert.equal(show.music.reduce((n, [, secs]) => n + secs, 0), show.secs);
    for (let t = 0; t < show.secs; t += 1.7) { show.paint(c, t); assert.ok(!c.px.includes(0)); assert.ok(corner(c) > 120, `${kind} at ${t}: ${corner(c)}`); }
  }
});

test('the page has every link of its own as a real link', async () => {
  const text = String((await ask(site({}), '/')).body);
  for (const { id, url, label } of OUTSIDE) assert.ok(text.includes(`<a id="${id}" href="${url}" target="_blank" rel="noopener" hidden>${label}</a>`), id);
  assert.equal(STAR.url, 'https://github.com/Enricko/git-wrapper-pixel');
});

test('the card shows the whole photo, on every screen and in every picture', () => {
  // a photo with a color of its own along each edge and in the middle
  const colors = { A: '#0b0c0d', T: '#ff0101', B: '#01ff02', L: '#0203ff', R: '#fe04fd', M: '#05fdfc' }, want = [...'TBLRM'].map((l) => new Canvas(1, 1).rect(0, 0, 1, 1, colors[l]).px[0]);
  const rows = Array.from({ length: 96 }, (_, y) => Array.from({ length: 96 }, (__, x) => (y < 5 ? 'T' : y > 90 ? 'B' : x < 5 ? 'L' : x > 90 ? 'R' : Math.hypot(x - 48, y - 48) < 6 ? 'M' : 'A')).join(''));
  const f = facts({ year: 2026, ...PEOPLE.photo, face: { colors, rows } });
  const whole = (c, what) => {
    const at = want.map((p) => { const xs = [], ys = []; c.px.forEach((q, i) => { if (q === p) { xs.push(i % c.w); ys.push(Math.floor(i / c.w)); } }); return xs.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : null; });
    assert.ok(at.every(Boolean), `${what}: part of the photo is missing, ${JSON.stringify(at)}`);
    const wide = at[3][1] - at[2][0] + 1, high = at[1][3] - at[0][2] + 1;
    assert.equal(wide, high, `${what}: ${wide} by ${high}`); assert.ok(high >= 48, `${what}: only ${high} rows`);
    return high;
  };
  for (const kind of Object.keys(SIZES)) { const side = whole(picture(f, kind, 'card', 'git-wrapper-2026.lufria.tech').canvas, kind); if (kind === 'story' || kind === 'wide') assert.equal(side, 96, kind); }
  for (const [w, h, d] of SCREENS) {
    const m = measure(w, h, d), i = insets(m.w, m.h, true), c = new Canvas(m.w, m.h);
    screens(f).at(-1).make(stage(f, m.w, m.h, i.top, i.bottom, false))(c, 5); whole(c, `${w}x${h}`);
  }
});

test('a fine part is shown finer, under whatever is drawn over it, on screen as in a file', () => {
  const big = new Canvas(16, 16).rect(0, 0, 16, 16, '#102030');
  for (let i = 0; i < 16; i++) big.dot(i, i, '#ffffff'); // a line one fine pixel wide
  const c = new Canvas(12, 10).rect(0, 0, 12, 10, '#445566'); lay(c, 2, 1, 8, 8, big);
  assert.deepEqual([resized(big, 8, 8).w, resized(big, 32, 32).px[1], resized(big, 32, 32).px[2]], [8, 0xffffffff, 0xff302010]);
  const p = patch(c, 4), at = (x, y) => p.px[y * p.w + x];
  assert.deepEqual([p.x, p.y, p.w, p.h], [8, 4, 32, 32]); assert.deepEqual([at(0, 0), at(1, 1), at(2, 0), at(2, 2), at(31, 31)], [0xffffffff, 0xffffffff, 0xff302010, 0xffffffff, 0xffffffff]);
  c.rect(4, 3, 2, 2, '#ff0000');
  const q = patch(c, 4); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) assert.equal(q.px[y * 32 + x] === 0, x >= 8 && x < 16 && y >= 8 && y < 16);
  const all = enlarged(c, 4), file = decode(png(c, 4)), rgb = (i) => file.rgb[i * 3] | (file.rgb[i * 3 + 1] << 8) | (file.rgb[i * 3 + 2] << 16);
  assert.deepEqual([file.w, file.h, all.w, all.h], [48, 40, 48, 40]); for (let i = 0; i < all.px.length; i++) assert.equal(rgb(i), all.px[i] & 0xffffff, `pixel ${i % 48}, ${Math.floor(i / 48)}`);
  assert.equal(all.px[(4 + 12) * 48 + 8 + 12], 0xff0000ff); assert.equal(new Canvas(12, 10).copy(c).fine, c.fine);
  lay(c, -3, 6, 8, 8, big); assert.ok(enlarged(c, 4).px.every(Boolean)); assert.equal(decode(png(c, 4)).w, 48); // half outside
});

test('a picture made small keeps its colors', () => {
  const c = new Canvas(12, 6).rect(0, 0, 12, 6, '#204060').rect(6, 0, 6, 6, '#ffffff'), s = shrink(c, 3);
  assert.deepEqual([s.w, s.h, s.px[0], s.px[3]], [4, 2, 0xff604020, 0xffffffff]);
});

test('the MP4 file says where every piece of it is', () => {
  const piece = (n, k) => new Uint8Array(n).fill(k), video = { kind: 'video', width: 1080, height: 1920, scale: 30000, setup: piece(20, 1), samples: Array.from({ length: 75 }, (_, i) => ({ data: piece(100 + i, 7), key: i % 60 === 0, length: 1000 })) };
  const audio = { kind: 'audio', codec: 'aac', rate: 48000, scale: 48000, bitrate: 160000, setup: Uint8Array.from([0x11, 0x90]), samples: Array.from({ length: 118 }, () => ({ data: piece(33, 9), key: true, length: 1024 })) };
  const all = Buffer.concat(mp4([video, audio]).map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)));
  let at = 0; const top = [];
  while (at < all.length) { top.push(all.toString('latin1', at + 4, at + 8)); at += all.readUInt32BE(at); }
  assert.deepEqual(top, ['ftyp', 'moov', 'mdat']); assert.equal(at, all.length);
  const table = (name, from) => { const i = all.indexOf(name, from) + 8; return { i, list: Array.from({ length: all.readUInt32BE(i) }, (_, k) => all.readUInt32BE(i + 4 + k * 4)) }; };
  const v = table('stco', 0), a = table('stco', v.i);
  assert.deepEqual([v.list.length, a.list.length], [3, 3]); assert.ok(v.list.every((o) => all[o] === 7)); assert.ok(a.list.every((o) => all[o] === 9));
  assert.equal(table('stss', 0).list.join(), '1,61');
});

const get = async (handle, url, { ip = '9.9.9.9', headers = {} } = {}) => {
  let out;
  await handle({ method: 'GET', url, headers: { host: 'pixel.test', ...headers }, socket: { remoteAddress: ip } }, { writeHead: (status, h) => { out = { status, headers: h }; }, end: (b) => { out.body = b; } });
  return { ...out, text: String(out.body) };
};
test('the site: pages, pictures, link previews, and what stays out', async () => {
  const { fetch, calls } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) }, shy: { login: 'shy', days: flat({ 3: 2 }) } });
  const handle = site({ GITHUB_TOKEN: 'sekrit-token', HIDDEN: 'Shy', SITE: 'https://year.example/' }, { fetch });
  const home = await get(handle, '/');
  assert.equal(home.status, 200); assert.match(home.text, /og:image" content="https:\/\/year\.example\/_\/front\.png/); assert.doesNotMatch(home.text, /noindex/);
  const ann = await get(handle, '/ann');
  assert.match(ann.text, /og:title" content="Ann&#39;s 2026 on GitHub, in pixels"/); assert.match(ann.text, /og:image" content="https:\/\/year\.example\/Ann\/link\.png"/); assert.match(ann.text, /noindex/);
  assert.equal((await get(handle, '/ann/link.png')).headers['Content-Type'], 'image/png');
  assert.equal((await get(handle, '/_/year/ANN.json')).status, 200);
  assert.equal(calls.length, 1, 'one question for all of that');
  assert.equal((await get(handle, '/shy')).status, 404); assert.match((await get(handle, '/shy')).text, /"error":"hidden"/);
  assert.equal(calls.length, 1, 'a hidden name is not even looked up');
  const odd = await get(handle, '/%22%3E%3Cimg%20src=x%3E');
  assert.equal(odd.status, 400); assert.doesNotMatch(odd.text, /<img/);
  assert.equal((await get(handle, '/%3C%2Fscript%3E%3Cimg%20src=x%3E')).status, 404);
  for (const bad of ['/_/js/../../server.mjs', '/_/js/%2e%2e%2fserver.mjs', '/_/package.json', '/a/b/c', '/%']) assert.ok((await get(handle, bad)).status >= 400, bad);
  assert.ok(![home, ann, odd].some((r) => r.text.includes('sekrit')));
});

test('one visitor cannot ask for hundreds of names', async () => {
  const { fetch } = github({});
  const handle = site({ GITHUB_TOKEN: token }, { fetch }), codes = [];
  for (let i = 0; i < 32; i++) codes.push((await get(handle, `/_/year/u${i}.json`)).status);
  assert.equal(codes.filter((c) => c === 429).length, 2);
  assert.equal((await get(handle, '/_/year/u99.json', { ip: '8.8.8.8' })).status, 404);
});

const ask = (handle, url, headers = {}, ip = '9.9.9.9') => new Promise((done) => { let status, head; handle({ method: 'GET', url, headers: { host: 'x.test', ...headers }, socket: { remoteAddress: ip } }, { writeHead: (s, h) => { status = s; head = h; }, end: (b) => done({ status, head, body: b }) }); });

const write = (handle, said, { headers = {}, ip = '9.9.9.9', url = '/_/comments.json' } = {}) => new Promise((done) => { let status; const req = Object.assign(Readable.from([typeof said === 'string' ? said : JSON.stringify(said)]), { method: 'POST', url, headers: { host: 'x.test', 'content-type': 'application/json', ...headers }, socket: { remoteAddress: ip } }); handle(req, { writeHead: (s) => { status = s; }, end: (b) => done({ status, body: String(b) }) }); });
test('comments are kept under the name that was looked up, and only as they should be', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pixel-year-')), day = { t: Date.UTC(2026, 11, 31) }, now = () => day.t;
  try {
    const { fetch } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) }, bob: { login: 'bob', days: flat({ 3: 2 }) }, corp: { org: true }, ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`p${i}`, { login: `p${i}`, days: flat({ 3: 2 }) }])) });
    const env = { GITHUB_TOKEN: token, DATA_DIR: dir, HIDDEN: 'hush' }, handle = site(env, { fetch, now }), read = async (h = handle) => JSON.parse(String((await ask(h, '/_/comments.json')).body));
    assert.deepEqual(await read(), { total: 0, comments: [] });
    const first = await write(handle, { user: 'ann', text: '  <b>Nice</b>\nyear \u{1F600} \u202e"caf\u00e9"  ' });
    assert.equal(first.status, 201); const { comment, total } = JSON.parse(first.body); assert.equal(total, 1); assert.deepEqual([comment.user, comment.text, comment.at], ['Ann', '<b>Nice</b> year "cafe"', day.t]);
    for (const [said, status, error] of [[{ user: 'ann', text: '\u{1F600}' }, 400, 'empty'], [{ user: 'ann' }, 400, 'empty'], [{ text: 'hi' }, 400, 'invalid'], ['{', 400, 'empty'], ['null', 400, 'empty'], [{ user: 'ann', text: 'see evil.example.com' }, 400, 'link'], [{ user: 'ann', text: 'HTTPS://x' }, 400, 'link'],
      [{ user: 'ann', text: '<b>Nice</b> year "cafe"' }, 409, 'again'], [{ user: 'nobody', text: 'hi' }, 404, 'missing'], [{ user: 'corp', text: 'hi' }, 404, 'organization'], [{ user: 'hush', text: 'hi' }, 404, 'hidden'], [{ user: '../x', text: 'hi' }, 400, 'invalid'], [{ user: 'ann', text: 'x'.repeat(5000) }, 413, 'long']]) {
      const r = await write(handle, said); assert.deepEqual([r.status, JSON.parse(r.body).error], [status, error], JSON.stringify(said).slice(0, 60));
    }
    // another site can't post through someone's browser
    for (const headers of [{ 'content-type': 'text/plain' }, { 'content-type': 'application/x-www-form-urlencoded' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }]) assert.equal((await write(handle, { user: 'ann', text: 'hello' }, { headers })).status, 403);
    assert.equal((await write(handle, { user: 'ann', text: 'hello' }, { url: '/ann' })).status, 405);
    day.t += 60e3; assert.equal((await write(handle, { user: 'bob', text: 'y'.repeat(300) }, { headers: { 'sec-fetch-site': 'same-origin' } })).status, 201);
    const now2 = await read(); assert.equal(now2.total, 2); assert.deepEqual(now2.comments.map((c) => c.user), ['bob', 'Ann']); assert.equal(now2.comments[0].text.length, MOST); assert.deepEqual(Object.keys(now2.comments[0]).sort(), ['at', 'id', 'text', 'user']);
    // so many per visitor, and an update keeps them
    let last; for (let i = 0; i < 6; i++) last = (await write(handle, { user: `p${i}`, text: `number ${i}` })).status; assert.equal(last, 429); assert.equal((await write(handle, { user: 'p7', text: 'from elsewhere' }, { ip: '8.8.8.8' })).status, 201);
    const later = site(env, { fetch, now }), had = await read(later); assert.equal(had.total, 6);
    // what the owner takes away is gone at once, and so are the comments of someone who asked to be hidden
    const file = new Comments(dir); assert.equal(file.remove([had.comments[0].id, 'nothing']), 1); assert.equal((await read(later)).total, 5);
    assert.ok((await read(site({ ...env, HIDDEN: 'ANN' }, { fetch, now }))).comments.every((c) => c.user !== 'Ann'));
    const small = new Comments(dir, { most: 4 }); small.add({ user: 'bob', text: 'one more' }); assert.equal(small.all().length, 4); assert.equal(small.all()[0].text, 'one more');
    // without a folder, or turned off, there are none and the page has no button for them
    for (const [e, on] of [[{}, false], [{ DATA_DIR: dir, COMMENTS: 'off' }, false], [{ DATA_DIR: dir }, true]]) { const h = site(e, { fetch }); assert.equal((await ask(h, '/_/comments.json')).status, on ? 200 : 404); assert.ok(String((await ask(h, '/')).body).includes(`"comments":${on}`)); if (!on) assert.equal((await write(h, { user: 'ann', text: 'hi' })).status, 405); }
    // a folder that can't be written to is said, not hidden
    assert.equal((await write(site({ ...env, DATA_DIR: path.join(dir, 'not-there') }, { fetch, now }), { user: 'ann', text: 'hi' })).status, 503);
  } finally { rmSync(dir, { recursive: true }); }
});

test('each name can write two comments, however it is spelled and wherever from', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pixel-year-'));
  try {
    const { fetch } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) }, bob: { login: 'bob', days: flat({ 3: 2 }) } }), handle = site({ GITHUB_TOKEN: token, DATA_DIR: dir }, { fetch });
    const say = async (user, text, ip) => { const r = await write(handle, { user, text }, { ip }); return [r.status, JSON.parse(r.body).error].filter(Boolean).join(' '); };
    // many at the same moment, from many places: two get through
    const many = await Promise.all(Array.from({ length: 12 }, (_, i) => say(i % 2 ? 'ann' : 'ANN', `number ${i}`, `9.9.9.${i}`)));
    assert.equal(EACH, 2); assert.equal(many.filter((r) => r === '201').length, 2); assert.equal(many.filter((r) => r === '409 enough').length, 10);
    assert.equal(await say('Ann', 'one more', '8.8.8.8'), '409 enough'); assert.equal(await say('bob', 'hello', '8.8.8.8'), '201');
    assert.equal(await (async () => { const again = site({ GITHUB_TOKEN: token, DATA_DIR: dir }, { fetch }); return (await write(again, { user: 'ann', text: 'after an update' }, { ip: '7.7.7.7' })).status; })(), 409);
    const file = new Comments(dir); file.remove([file.all().find((c) => c.user === 'Ann').id]); assert.equal(await say('ann', 'a place again', '8.8.4.4'), '201');
  } finally { rmSync(dir, { recursive: true }); }
});

test('a comment is broken into lines that fit, and nothing gets lost', () => {
  for (const text of ['one two three four five six', 'x'.repeat(140), 'a  b', 'word '.repeat(20), 'short']) { const lines = broken(text, 60); assert.ok(lines.every((l) => width(l.text) <= 60)); assert.equal(lines.map((l) => l.text).join('').replace(/ /g, ''), text.replace(/ /g, '')); lines.forEach((l) => assert.ok(text.startsWith(l.text, l.from))); }
  assert.deepEqual(broken('', 60), []); assert.equal(clean(' a \n\t b '), 'a b');
  const t = Date.UTC(2026, 11, 31); assert.deepEqual([0, 5 * 60e3, 3 * 3600e3, 2 * 86400e3, 30 * 86400e3].map((d) => ago(t - d, t)), ['now', '5m', '3h', '2d', 'Dec 1']);
});

test('the site can live under a path, whether or not the proxy takes it off', async () => {
  const { fetch } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) } });
  const handle = site({ GITHUB_TOKEN: token, SITE: 'https://example.com/things/pixel-year/' }, { fetch });
  for (const at of ['', '/things/pixel-year']) {
    const page = String((await ask(handle, `${at}/ann`)).body);
    assert.match(page, /<link rel="canonical" href="https:\/\/example\.com\/things\/pixel-year\/Ann">/);
    assert.match(page, /content="https:\/\/example\.com\/things\/pixel-year\/Ann\/link\.png"/);
    assert.match(page, /src="\/things\/pixel-year\/_\/v-[0-9a-f]{10}\/js\/app\.js"/); assert.match(page, /"root":"\/things\/pixel-year"/);
    for (const [path, status] of [['/', 200], ['/_/js/song.js', 200], ['/_/year/ann.json', 200], ['/ann/link.png', 200], ['/_/../server.mjs', 400]]) assert.equal((await ask(handle, at + path)).status, status, at + path);
  }
  assert.equal((await ask(handle, '/things/pixel-year')).status, 200);
});

test('the health check answers, and never gives the token away', async () => {
  assert.deepEqual(JSON.parse((await ask(site({}), '/_/health')).body), { ok: true, lookups: false });
  const { body } = await ask(site({ GITHUB_TOKEN: 'very-secret' }), '/_/health');
  assert.deepEqual(JSON.parse(body), { ok: true, lookups: true });
});

test('the token can come from a file, as systemd hands it over', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pixel-year-'));
  writeFileSync(path.join(dir, 'github-token'), 'from-a-file\n');
  let sent;
  const { fetch } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) } }), spy = (u, o) => { if (o.method === 'POST') sent = o.headers.Authorization; return fetch(u, o); };
  for (const env of [{ CREDENTIALS_DIRECTORY: dir }, { GITHUB_TOKEN_FILE: path.join(dir, 'github-token') }]) { sent = null; assert.equal((await ask(site(env, { fetch: spy }), '/_/year/ann.json')).status, 200); assert.equal(sent, 'Bearer from-a-file'); }
  rmSync(dir, { recursive: true });
});

test('few lookups run at once, some wait, the rest are told to come back', async () => {
  const q = new Queue({ at: 2, wait: 3, full: () => new Error('full') });
  let now = 0, most = 0;
  const work = () => q.run(async () => { most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 5)); now--; });
  const all = await Promise.allSettled(Array.from({ length: 8 }, work));
  assert.equal(most, 2); assert.equal(all.filter((x) => x.status === 'fulfilled').length, 5); assert.equal(q.running, 0);
  await work(); assert.equal(q.running, 0);
});

test('everyone together has a limit too', async () => {
  const people = Object.fromEntries(['a1', 'a2', 'a3', 'a4'].map((n) => [n, { login: n, days: flat({ 3: 2 }) }])), { fetch } = github(people);
  const handle = site({ GITHUB_TOKEN: token, NAMES_PER_HOUR: '3' }, { fetch }), quiet = console.error;
  const got = [], said = [];
  console.error = (m) => said.push(m);
  for (const [i, n] of Object.keys(people).entries()) got.push((await ask(handle, `/_/year/${n}.json`, {}, `1.1.1.${i}`)).status);
  assert.deepEqual(got, [200, 200, 200, 429]); assert.equal((await ask(handle, '/_/year/a1.json')).status, 200); // already known
  for (let i = 0; i < 50; i++) await ask(handle, '/_/year/a4.json', {}, `2.2.2.${i}`);
  console.error = quiet;
  assert.equal(said.length, 1); // a flood of them is one line in the log
});

test('a proxy can say which path it took off, and nothing odd gets into the page', async () => {
  const { fetch } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) } });
  const handle = site({ GITHUB_TOKEN: token, SITE: 'https://year.example.com', PREFIX_HEADER: 'x-forwarded-prefix' }, { fetch });
  const page = async (prefix) => String((await ask(handle, '/ann', prefix ? { 'x-forwarded-prefix': prefix } : {})).body);
  assert.match(await page('/app/pixel-year'), /src="\/app\/pixel-year\/_\/v-[0-9a-f]{10}\/js\/app\.js"/);
  assert.match(await page('/app/pixel-year'), /href="https:\/\/year\.example\.com\/Ann"/); // what people share stays the site's own address
  for (const odd of [null, '"><script>', '//evil.example', '/a b']) assert.match(await page(odd), /src="\/_\/v-[0-9a-f]{10}\/js\/app\.js"/);
  const without = site({ GITHUB_TOKEN: token }, { fetch });
  assert.match(String((await ask(without, '/ann', { 'x-forwarded-prefix': '/app/x' })).body), /src="\/_\/v-[0-9a-f]{10}\/js\/app\.js"/);
});

test('a proxy that hides its visitors does not make them share one small limit', async () => {
  const people = Object.fromEntries(Array.from({ length: 45 }, (_, i) => [`p${i}`, { login: `p${i}`, days: flat({ 3: 2 }) }])), { fetch } = github(people), quiet = console.error;
  console.error = () => {};
  const count = async (env, headers, ip) => { const handle = site({ GITHUB_TOKEN: token, ...env }, { fetch }); let ok = 0; for (const n of Object.keys(people)) ok += (await ask(handle, `/_/year/${n}.json`, headers, ip)).status === 200; return ok; };
  assert.equal(await count({ PROXY_HEADER: 'x-real-ip' }, { 'x-real-ip': '127.0.0.1' }, '172.18.0.1'), 45);
  assert.equal(await count({ PROXY_HEADER: 'x-real-ip' }, { 'x-real-ip': '203.0.113.9' }, '172.18.0.1'), 30);
  assert.equal(await count({}, {}, '::ffff:172.18.0.1'), 45); assert.equal(await count({}, {}, '::ffff:203.0.113.9'), 30);
  console.error = quiet;
});

test('without a token the example still opens, and nobody else', async () => {
  const handle = site({ SAMPLE: 'Enricko' }, { fetch: async () => { throw new Error('nothing should be asked'); } });
  assert.equal((await ask(handle, '/enricko')).status, 200); assert.equal((await ask(handle, '/enricko/link.png')).status, 200);
  const quiet = console.error; console.error = () => {};
  assert.equal((await ask(handle, '/torvalds')).status, 503);
  console.error = quiet;
});
