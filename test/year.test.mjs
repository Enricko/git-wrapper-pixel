import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { coat, pick } from '../public/js/coats.js';
import { facts, levels, sentence } from '../public/js/facts.js';
import { SIZES, picture, stage } from '../public/js/pictures.js';
import { screens } from '../public/js/scenes.js';
import { Canvas } from '../public/js/canvas.js';
import { insets, homeLayout, measure, storyLayout } from '../public/js/ui.js';
import { hoursOf, lookUp } from '../lib/github.mjs';
import { Queue, Store, Turnstile } from '../lib/store.mjs';
import { site } from '../server.mjs';
import { github, repo } from './fake.mjs';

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
  assert.ok(!/message|email|avatar|bio|location/i.test(calls.map((c) => c.query).join()));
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
  assert.deepEqual(coat('ENRICKO').name, ['snow', 'grey', 'amber']);
  assert.ok(new Set(Array.from({ length: 200 }, (_, i) => pick(`user${i}`).join())).size > 90);
  for (let i = 0; i < 500; i++) assert.notDeepEqual(pick(`user${i}`).slice(0, 2), ['snow', 'grey']);
});

const PEOPLE = {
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
  for (const kind of Object.keys(SIZES)) for (const { id } of list) { const { canvas, scale } = picture(f, kind, id, 'example.com/x'); assert.deepEqual([canvas.w * scale, canvas.h * scale], { story: [1080, 1920], post: [1080, 1350], link: [1200, 630] }[kind]); assert.ok(!canvas.px.includes(0)); }
});

test('controls stay on the screen and are big enough to tap', () => {
  for (const [w, h, d] of [[360, 560, 3], [390, 844, 3], [320, 568, 2], [412, 780, 2.625], [768, 1024, 2], [1440, 813, 1], [1920, 1080, 1], [844, 390, 3], [2560, 1300, 1]]) {
    const m = measure(w, h, d), L = homeLayout(m.w, m.h);
    const boxes = [L.field.box, L.go.box, L.sample.box, ...storyLayout(m.w, m.h, false).map((b) => b.box), ...storyLayout(m.w, m.h, true).map((b) => b.box)];
    for (const [x, y, bw, bh] of boxes) assert.ok(x >= 0 && y >= 0 && x + bw <= m.w && y + bh <= m.h && bh * m.css >= 20, `${w}x${h}: ${[x, y, bw, bh]}`);
    for (const set of [storyLayout(m.w, m.h, true)]) for (const [i, a] of set.entries()) for (const b of set.slice(i + 1)) assert.ok(a.box[0] + a.box[2] <= b.box[0] || b.box[0] + b.box[2] <= a.box[0] || a.box[1] + a.box[3] <= b.box[1] || b.box[1] + b.box[3] <= a.box[1], `${a.id} on ${b.id}`);
  }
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

test('the site can live under a path, whether or not the proxy takes it off', async () => {
  const { fetch } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) } });
  const handle = site({ GITHUB_TOKEN: token, SITE: 'https://example.com/things/pixel-year/' }, { fetch });
  for (const at of ['', '/things/pixel-year']) {
    const page = String((await ask(handle, `${at}/ann`)).body);
    assert.match(page, /<link rel="canonical" href="https:\/\/example\.com\/things\/pixel-year\/Ann">/);
    assert.match(page, /content="https:\/\/example\.com\/things\/pixel-year\/Ann\/link\.png"/);
    assert.match(page, /src="\/things\/pixel-year\/_\/js\/app\.js"/); assert.match(page, /"root":"\/things\/pixel-year"/);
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
  const { fetch } = github({ ann: { login: 'Ann', days: flat({ 3: 2 }) } }), spy = (u, o) => { sent = o.headers.Authorization; return fetch(u, o); };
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
  assert.match(await page('/app/pixel-year'), /src="\/app\/pixel-year\/_\/js\/app\.js"/);
  assert.match(await page('/app/pixel-year'), /href="https:\/\/year\.example\.com\/Ann"/); // what people share stays the site's own address
  for (const odd of [null, '"><script>', '//evil.example', '/a b']) assert.match(await page(odd), /src="\/_\/js\/app\.js"/);
  const without = site({ GITHUB_TOKEN: token }, { fetch });
  assert.match(String((await ask(without, '/ann', { 'x-forwarded-prefix': '/app/x' })).body), /src="\/_\/js\/app\.js"/);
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
