// Pixel Year: one small server, nothing to install.
//
//   GITHUB_TOKEN=... node server.mjs
//
// / is the front page, /name a person's year, /name/story.png and so on their
// pictures. Everything that belongs to the site itself lives under /_/, which
// no GitHub name can be.

import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

import { NAME, YearError, lookUp } from './lib/github.mjs';
import { Comments } from './lib/comments.mjs';
import { Queue, Store, Turnstile } from './lib/store.mjs';
import { page } from './lib/pages.mjs';
import { png } from './lib/png.mjs';
import { facts } from './public/js/facts.js';
import { frontPicture, picture } from './public/js/pictures.js';
import { Canvas } from './public/js/canvas.js';
import { SIT } from './public/js/catfox.js';
import { coat } from './public/js/coats.js';
import { clean, spent } from './public/js/remarks.js';
import { screens } from './public/js/scenes.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };
// The page's files have this in their address: after an update nobody gets new files mixed with kept old ones.
const VERSION = (() => { const sum = createHash('sha256'); for (const f of ['style.css', ...readdirSync(path.join(PUBLIC, 'js')).sort().map((n) => `js/${n}`)]) sum.update(f).update(readFileSync(path.join(PUBLIC, f))); return `v-${sum.digest('hex').slice(0, 10)}`; })();
const STATUS = { missing: 404, organization: 404, hidden: 404, invalid: 400, busy: 429, unavailable: 503 };
const LINK = /https?:|www\.|\b[a-z\d-]+\.(?:com|net|org|io|dev|id|co|me|ru|cn|xyz|info|biz|link|site|online|shop|store|top|gg|ly|app|tech|club|live|vip)\b/i;
const NEAR = /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i; // this machine and its own networks
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

export function site(env = process.env, { fetch: get, now = Date.now } = {}) {
  const year = Number(env.YEAR) || 2026, sample = env.SAMPLE ?? 'Enricko', token = tokenOf(env);
  // SITE can have a path, like https://example.com/pixel-year; the site then lives under it.
  // A proxy that takes a path off can name it in a header instead: PREFIX_HEADER says which.
  const own = env.SITE ? new URL(env.SITE).pathname.replace(/\/+$/, '') : '';
  const rootOf = (req) => { const said = env.PREFIX_HEADER && req.headers[env.PREFIX_HEADER.toLowerCase()]; return said && /^(?:\/[\w.~-]+)+$/.test(said) ? said : own; };
  const hidden = new Set((env.HIDDEN ?? '').toLowerCase().split(/[\s,]+/).filter(Boolean));
  const store = new Store({ now }), files = new Map(), pictures = new Store({ now, size: 300 });
  // so that a busy day neither uses up the token's hour at GitHub nor slows the machine down
  const gate = new Turnstile({ now }), everyone = new Turnstile({ now, tries: Number(env.NAMES_PER_HOUR) || 400, per: 3600e3 });
  const brush = new Turnstile({ now, tries: 90 }), asking = new Queue({ full: () => new YearError('busy') });

  // comments need a folder that is still there after an update; without one there are none
  const wall = env.DATA_DIR && env.COMMENTS !== 'off' ? new Comments(env.DATA_DIR, { now }) : null;
  const pen = new Turnstile({ now, tries: 5 }), ink = new Turnstile({ now, tries: Number(env.COMMENTS_PER_HOUR) || 200, per: 3600e3 });

  const noted = new Map();
  /** Who is asking: behind a proxy you trust, set PROXY_HEADER to the header it fills in.
   *  Empty when that is the machine itself or a neighbour: then it is the proxy, not a visitor. */
  const visitor = (req) => { const ip = String((env.PROXY_HEADER && req.headers[env.PROXY_HEADER.toLowerCase()]) || req.socket?.remoteAddress || '').split(',')[0].trim().replace(/^::ffff:/i, ''); return NEAR.test(ip) ? '' : ip; };
  const free = (turnstile, req) => { const who = visitor(req); return !who || turnstile.allow(who); };

  // with no token yet, the year on the "See ...'s" button still opens
  let shown;
  const example = async () => { shown ??= readFile(path.join(PUBLIC, 'sample', `${sample.toLowerCase()}.json`), 'utf8').then(JSON.parse, () => null); return shown; };

  async function yearOf(name, req) {
    const key = name.toLowerCase();
    if (!NAME.test(name)) throw new YearError('invalid');
    if (hidden.has(key)) throw new YearError('hidden');
    if (!token && NAME.test(sample) && key === sample.toLowerCase()) { const data = await example(); if (data?.year === year) return data; }
    if (!store.peek(key) && !store.asking.has(key) && !(free(gate, req) && everyone.allow('all'))) throw new YearError('busy');
    return store.get(key, () => asking.run(() => lookUp(name, year, { token, fetch: get })));
  }

  /** What someone wrote, kept under the name they looked up. Answers [status, body]. */
  async function comment(req) {
    const no = (status, error) => [status, { error }];
    // only this site's own page can send this: others may not set this type without asking first
    if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '') || !/^(?:same-origin|none)$/.test(req.headers['sec-fetch-site'] ?? 'none')) return no(403, 'elsewhere');
    let raw = '';
    for await (const part of req) { raw += part; if (raw.length > 4000) return no(413, 'long'); }
    let said;
    try { said = JSON.parse(raw); } catch { return no(400, 'empty'); }
    const text = typeof said?.text === 'string' ? clean(said.text) : '', name = typeof said?.user === 'string' ? said.user : '';
    if (!text) return no(400, 'empty');
    if (LINK.test(text)) return no(400, 'link');
    const { user } = await yearOf(name, req); // a person who is on GitHub, spelled as there
    if (spent(wall.all(), user)) return no(409, 'enough'); // nothing is waited for from here on, so two at once can't both pass
    if (wall.all().slice(0, 30).some((c) => c.user === user && c.text === text)) return no(409, 'again');
    if (!free(pen, req) || !ink.allow('all')) return no(429, 'busy');
    return [201, { comment: wall.add({ user, text }), total: wallOf().length }];
  }
  const wallOf = () => wall.all().filter((c) => !hidden.has(c.user.toLowerCase()));

  /** The address people use, for links in previews. SITE wins over what the request says. */
  const originOf = (req) => env.SITE?.replace(/\/+$/, '') || `${req.headers['x-forwarded-proto']?.split(',')[0] ?? 'http'}://${req.headers.host}${rootOf(req)}`;

  return async function handle(req, res) {
    const send = (status, type, body, cache = 'no-store') => {
      const text = !type.startsWith('image/');
      const out = Buffer.isBuffer(body) ? body : Buffer.from(body);
      const zip = text && out.length > 1000 && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
      const data = zip ? gzipSync(out) : out;
      res.writeHead(status, { ...HEADERS, 'Content-Type': type, 'Cache-Control': cache, 'Content-Length': data.length, ...(text ? { Vary: 'Accept-Encoding' } : {}), ...(zip ? { 'Content-Encoding': 'gzip' } : {}) });
      res.end(req.method === 'HEAD' ? undefined : data);
    };
    const KEEP = 'public, max-age=300, s-maxage=21600, stale-while-revalidate=86400';
    try {
      const url = new URL(req.url, 'http://x');
      let where;
      try { where = decodeURIComponent(url.pathname); } catch { return send(400, 'text/plain', 'That address is broken.'); }
      const root = rootOf(req);
      if (root && (where === root || where.startsWith(`${root}/`))) where = where.slice(root.length) || '/'; // a proxy may take the path off or leave it on
      const asOf = /^\/_\/(v-[0-9a-f]{10})\//.exec(where)?.[1];
      if (asOf) where = `/_/${where.slice(asOf.length + 4)}`;
      if (wall && where === '/_/comments.json') {
        if (req.method === 'POST') {
          const [status, body] = await comment(req).catch((err) => { log(err); return [STATUS[err.code] ?? 503, { error: err instanceof YearError ? err.code : 'unavailable' }]; });
          return send(status, TYPES['.json'], JSON.stringify(body));
        }
        if (req.method === 'GET') { const all = wallOf(); return send(200, TYPES['.json'], JSON.stringify({ total: all.length, comments: all.slice(0, 200) })); }
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'Only GET here.');
      const make = (o) => page({ comments: !!wall, year, origin: originOf(req), root, base: `${root}/_/${VERSION}`, sample: { user: sample }, ...o });

      if (where === '/_/health') return send(200, TYPES['.json'], JSON.stringify({ ok: true, lookups: !!token }));
      if (where === '/') return send(200, 'text/html; charset=utf-8', make(), 'public, max-age=300');
      if (where === '/robots.txt') return send(200, 'text/plain', 'User-agent: *\nAllow: /\n', 'public, max-age=86400');
      if (where === '/favicon.ico' || where === '/_/icon.png') return send(200, 'image/png', icon(), 'public, max-age=86400');
      if (where === '/_/front.png') { const p = frontPicture(year); return send(200, 'image/png', png(p.canvas, p.scale), 'public, max-age=86400'); }

      const asked = /^\/_\/year\/([^/]+)\.json$/.exec(where);
      if (asked) {
        try { return send(200, TYPES['.json'], JSON.stringify(await yearOf(asked[1], req)), KEEP); } catch (err) {
          if (!(err instanceof YearError)) throw err;
          log(err);
          return send(STATUS[err.code] ?? 503, TYPES['.json'], JSON.stringify({ error: err.code }));
        }
      }
      if (where.startsWith('/_/')) {
        const name = where.slice(3);
        if (!/^(?:js\/[a-z\d]+\.js|style\.css)$/.test(name)) return send(404, 'text/plain', 'Nothing here.');
        if (!files.has(name)) files.set(name, await readFile(path.join(PUBLIC, name)));
        return send(200, TYPES[path.extname(name)], files.get(name), asOf === VERSION ? 'public, max-age=31536000, immutable' : 'no-cache');
      }

      const shot = /^\/([^/]+)\/(story|wide|post|link)\.png$/.exec(where);
      if (shot) {
        const [, name, kind] = shot, f = facts(await yearOf(name, req)), want = url.searchParams.get('screen') ?? 'card';
        const id = screens(f).some((x) => x.id === want) ? want : 'card', at = originOf(req).replace(/^https?:\/\//, '');
        const key = `${f.user}/${kind}/${id}/${at}`.toLowerCase();
        if (!pictures.peek(key) && !free(brush, req)) throw new YearError('busy');
        const body = await pictures.get(key, async () => { const p = picture(f, kind, id, at); return png(p.canvas, p.scale); });
        return send(200, 'image/png', body, KEEP);
      }

      const who = /^\/([^/]+)\/?$/.exec(where)?.[1];
      if (!who) return send(404, 'text/html; charset=utf-8', make());
      try {
        const data = await yearOf(who, req);
        return send(200, 'text/html; charset=utf-8', make({ data }), KEEP);
      } catch (err) {
        if (!(err instanceof YearError)) throw err;
        log(err);
        return send(STATUS[err.code] ?? 503, 'text/html; charset=utf-8', make({ user: who.slice(0, 80), error: err.code }));
      }
    } catch (err) {
      log(err);
      if (!res.headersSent) send(err instanceof YearError ? STATUS[err.code] ?? 503 : 500, 'text/plain', 'Something went wrong. Try again in a minute.');
    }
  };
  // names people look up stay out of the log, and the same trouble is noted once a minute
  function log(err) {
    if (['missing', 'organization', 'invalid', 'hidden'].includes(err.code)) return;
    const what = err.code ? `${err.code}: ${err.message}` : err.stack ?? String(err), was = noted.get(what), t = now();
    if (was && t - was.t < 60e3) { was.more++; return; }
    if (noted.size > 100) noted.clear();
    noted.set(what, { t, more: 0 });
    console.error(what + (was?.more ? ` (and ${was.more} more like it)` : ''));
  }
}

/** The token from GITHUB_TOKEN, or from a file, so that it need not sit among the settings. */
function tokenOf(env) {
  const file = env.GITHUB_TOKEN_FILE || (env.CREDENTIALS_DIRECTORY && path.join(env.CREDENTIALS_DIRECTORY, 'github-token'));
  if (env.GITHUB_TOKEN || !file) return env.GITHUB_TOKEN;
  try { return readFileSync(file, 'utf8').trim() || undefined; } catch { return undefined; }
}

let iconFile;
function icon() {
  if (!iconFile) {
    const c = new Canvas(32, 32);
    c.rrect(0, 0, 32, 32, '#7d3a7c', 4).rrect(0, 20, 32, 12, '#f08463', 4).rect(0, 16, 32, 8, '#c4567a');
    c.sprite(2, 4, SIT.slice(0, 26), coat('enricko').small);
    iconFile = png(c, 6);
  }
  return iconFile;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.PORT) || 8080, host = process.env.HOST ?? '127.0.0.1';
  if (!tokenOf(process.env)) console.warn('No GitHub token yet: pages open, but no name can be looked up.');
  const server = createServer({ requestTimeout: 15e3, headersTimeout: 10e3, keepAliveTimeout: 5e3, maxHeaderSize: 8192 }, site());
  server.maxConnections = 500;
  server.listen(port, host, () => console.log(`Pixel Year on http://${host}:${port}`));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); });
}
