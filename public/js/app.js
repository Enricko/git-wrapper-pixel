// The site in the browser: draws the screens, and keeps the real (invisible)
// controls in the same places as the drawn ones.

import { Canvas } from './canvas.js';
import { coat, roll } from './coats.js';
import { facts } from './facts.js';
import { picture } from './pictures.js';
import { screens } from './scenes.js';
import { Sound } from './sound.js';
import { button, homeLayout, homeScreen, insets, measure, progress, soundBox, sparkle, storyLayout, toast, waitScreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const boot = JSON.parse($('boot').textContent);
const home = `${boot.root ?? ''}/`; // the site's own path: / unless it lives under one
const view = $('view'), ctx = view.getContext('2d'), field = $('name'), form = $('ask'), nav = $('nav'), say = $('say');
const NAME = /^[a-z\d][a-z\d-]{0,38}(?:_[a-z\d]{1,20})?$/i;
const SAY = {
  invalid: 'A GitHub name has only letters, numbers and hyphens.',
  missing: 'No GitHub account has that name.',
  organization: "That's an organization. Try a person's name.",
  hidden: 'This person asked not to be shown here.',
  busy: 'A lot of names at once. Try again in a few minutes.',
  unavailable: "GitHub didn't answer. Try again in a minute.",
  preview: `This preview only holds ${boot.sample?.user}'s year. The real site looks up anyone.`,
};
const sound = new Sound({ changed: () => { nameSound(); dirty = true; } });
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ------------------------------------------------------------------- state ---
const now = () => performance.now() / 1000;
let size, frame, image, mode = 'home', scene = null, at = 0, list = [], f = null, controls = [];
let began = now(), held = 0, pausedAt = null, hot = null, down = null, message = '', note = null, focusSeen = false, dirty = true;
let before = null, turnedAt = -9; // the last screen, while it gives way to the next
let saver = null; // how files are saved inside a preview
let look = roll(), rolledAt = -9; // the cat and fox: a random one, until it is clicked

const still = () => calm.matches;
const time = () => (still() ? 99 : (pausedAt ?? now()) - began - held);
const TURN = 0.3;
const restart = () => { if (frame && !still()) { before = new Canvas(frame.w, frame.h).copy(frame); turnedAt = now(); } began = now(); held = 0; if (pausedAt !== null) pausedAt = began; dirty = true; };
function pause(on) {
  if (on && pausedAt === null) pausedAt = now();
  if (!on && pausedAt !== null) { held += now() - pausedAt; pausedAt = null; }
  dirty = true;
}

// ------------------------------------------------------------------ layout ---
function place(el, [x, y, w, h]) {
  const k = size.css;
  Object.assign(el.style, { left: `${x * k}px`, top: `${y * k}px`, width: `${w * k}px`, height: `${h * k}px` });
}

function resize() {
  const w = innerWidth, h = innerHeight;
  // a phone's keyboard makes the window shorter: leave the picture as it is
  if (size && document.activeElement === field && w === size.cssW && h < size.cssH) return;
  const m = measure(w, h, Math.min(4, devicePixelRatio || 1));
  if (size && m.w === size.w && m.h === size.h && m.k === size.k) { size.cssW = w; size.cssH = h; return; }
  size = { ...m, cssW: w, cssH: h };
  view.width = size.w; view.height = size.h;
  view.style.width = `${size.w * size.css}px`; view.style.height = `${size.h * size.css}px`;
  frame = new Canvas(size.w, size.h);
  image = new ImageData(new Uint8ClampedArray(frame.px.buffer), size.w, size.h);
  arrange();
}

/** Build the screen for the present size and put the controls in their places. */
function arrange() {
  const s = { w: size.w, h: size.h, top: 0, bottom: 0, f, coat: coat(look), still: false };
  catAt = null;
  form.hidden = mode !== 'home'; nav.hidden = mode !== 'story';
  sound.scene(mode === 'story' ? list[at].id : mode);
  let music = soundBox(size.w, mode === 'story');
  if (mode === 'home') {
    const L = homeLayout(size.w, size.h, { sample: boot.sample?.user ?? 'Enricko' });
    scene = { s, L, paint: homeScreen(s, boot.year) };
    place(field, L.field.box); place($('go'), L.go.box); place($('sample'), L.sample.box);
    $('sample').textContent = L.sample.label; $('sample').hidden = !!message;
  } else if (mode === 'wait') {
    scene = { s, paint: waitScreen(s, waiting) };
  } else {
    const last = at === list.length - 1;
    Object.assign(s, insets(size.w, size.h, last));
    scene = { s, paint: list[at].make(s) };
    controls = storyLayout(size.w, size.h, last, { canShare: true, canSave: true, links: true, sound: sound.can });
    music = controls.find((b) => b.id === 'sound')?.box ?? music;
    controls = controls.filter((b) => b.id !== 'sound');
    drawControls();
  }
  // easier to hit than it looks: the finger's box is larger than the drawn one
  speaker = { id: 'sound', box: music };
  $('sound').hidden = !sound.can;
  place($('sound'), mode === 'story' && at === list.length - 1 ? music : [music[0] - 3, music[1] - 4, music[2] + 8, music[3] + 8]);
  nameSound();
  dirty = true;
}
let speaker = null;

/** The cat and fox moves about, and the button on it goes along. */
let catAt = null;
function follow(box) {
  const key = box ? box.join() : '';
  if (key === catAt) return;
  catAt = key;
  $('cat').hidden = !box;
  if (box) place($('cat'), box);
}
function another() {
  look = roll(look); rolledAt = now(); ready = null; dirty = true;
  if (scene?.s) scene.s.coat = coat(look);
  say.textContent = `Another cat and fox: ${look[0]} fur, a ${look[1]} scarf, ${look[2]} eyes.`;
  if (mode === 'story' && at === list.length - 1) prepare();
}
function nameSound() { $('sound').setAttribute('aria-label', sound.on && sound.playing ? 'Turn the music off' : 'Turn the music on'); }

// Real buttons, one for each drawn one. They are kept while they still fit, so
// the keyboard's place is not lost from one screen to the next.
function drawControls() {
  const want = controls.map((b) => b.id).join();
  if (nav.dataset.has !== want) {
    const had = document.activeElement?.id;
    nav.replaceChildren(...controls.map((b) => {
      const link = b.id === 'x' || b.id === 'linkedin';
      const el = document.createElement(link && boot.live ? 'a' : 'button');
      el.id = b.id;
      if (el.tagName === 'A') { el.target = '_blank'; el.rel = 'noopener'; } else el.type = 'button';
      el.addEventListener('click', () => act(b.id));
      watch(el);
      return el;
    }));
    nav.dataset.has = want;
    if (had && controls.some((b) => b.id === had)) $(had).focus({ preventScroll: true });
  }
  const words = { story: 'Save as a story picture, 1080 by 1920', post: 'Save as a post picture, 1080 by 1350', copy: 'Copy the link', x: 'Share on X', linkedin: 'Share on LinkedIn', again: 'Play again', new: 'Look up another name', share: 'Share' };
  for (const b of controls) {
    const el = $(b.id);
    place(el, b.box);
    el.setAttribute('aria-label', b.id === 'pause' && pausedAt !== null ? 'Play' : words[b.id] ?? b.label);
    if (el.tagName === 'A') el.href = b.id === 'x' ? `https://x.com/intent/post?${new URLSearchParams({ text: words2(), url: address() })}` : `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url: address() })}`;
  }
}
const address = () => `${boot.origin || location.origin + (boot.root ?? '')}/${encodeURIComponent(f.user)}`;
const words2 = () => `${f.user}'s ${f.year} on GitHub, in pixels: ${f.total.toLocaleString('en-US')} contributions.`;

function watch(el) {
  const set = (h, d) => () => { hot = h; down = d; dirty = true; };
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') set(el.id, down)(); });
  el.addEventListener('pointerleave', set(null, null));
  el.addEventListener('pointerdown', () => { down = el.id; focusSeen = false; dirty = true; });
  for (const e of ['pointerup', 'pointercancel']) el.addEventListener(e, () => { down = null; dirty = true; });
  for (const e of ['focus', 'blur']) el.addEventListener(e, () => { dirty = true; });
}

// ------------------------------------------------------------------- moves ---
function show(i) {
  at = Math.max(0, Math.min(list.length - 1, i));
  hot = down = null;
  restart(); arrange();
  say.textContent = list[at].say;
  if (at === list.length - 1) prepare();
}
function step(by) {
  if (mode !== 'story') return;
  if (at + by < 0) return restart();
  if (at + by > list.length - 1) return;
  show(at + by);
}

function tell(text, secs = 2.6) { note = { text, from: now(), secs }; say.textContent = text; dirty = true; }

function goHome(error = '', push = true) {
  mode = 'home'; f = null; message = error ? SAY[error] ?? SAY.unavailable : ''; note = null; pausedAt = null;
  if (push && boot.live && location.pathname !== home) history.pushState({}, '', home);
  document.title = `Pixel Year: any GitHub name, all of ${boot.year}, in pixels`;
  restart(); arrange();
  say.textContent = message || 'Type a GitHub username.';
}

function tellYear(data, push = true) {
  f = facts(data); list = screens(f); mode = 'story'; message = ''; pausedAt = null;
  if (push && boot.live) history.pushState({}, '', home + encodeURIComponent(f.user));
  document.title = `${f.user}'s ${f.year} on GitHub, in pixels`;
  field.blur();
  show(0);
}

let waiting = '', turn = 0;
const known = new Map();
if (boot.data) known.set(boot.data.user.toLowerCase(), boot.data);
if (boot.sample?.data) known.set(boot.sample.user.toLowerCase(), boot.sample.data);

async function open(raw, push = true) {
  const name = tidy(raw);
  if (!name) { message = ''; arrange(); field.focus(); return; }
  if (!NAME.test(name)) return goHome('invalid', push);
  const have = known.get(name.toLowerCase());
  if (have) return tellYear(have, push);
  if (!boot.live) return goHome('preview', push);
  const mine = ++turn, since = now();
  waiting = name; mode = 'wait'; message = ''; field.blur(); restart(); arrange();
  say.textContent = `Looking up ${name}.`;
  let got = null, error = 'unavailable';
  try {
    const res = await fetch(`${home}_/year/${encodeURIComponent(name)}.json`);
    const body = await res.json();
    if (res.ok) got = body; else error = body.error;
  } catch { /* said below */ }
  await new Promise((r) => setTimeout(r, Math.max(0, 900 - (now() - since) * 1000)));
  if (mine !== turn || mode !== 'wait') return;
  if (!got) return goHome(error, push);
  known.set(name.toLowerCase(), got); known.set(got.user.toLowerCase(), got);
  tellYear(got, push);
}
/** Takes a name, an @name or a profile's address. */
function tidy(raw) {
  const s = String(raw).trim(), m = /github\.com\/([^/?#\s]+)/i.exec(s);
  return (m ? m[1] : s).replace(/^@/, '');
}

// ----------------------------------------------------------------- sharing ---
function file(kind, id) {
  const site = boot.live ? `${(boot.origin || location.origin).replace(/^https?:\/\//, '')}/${f.user}` : '';
  const { canvas: c, scale } = picture(f, kind, id, site, look), small = document.createElement('canvas'), big = document.createElement('canvas');
  small.width = c.w; small.height = c.h;
  small.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(c.px.buffer), c.w, c.h), 0, 0);
  big.width = c.w * scale; big.height = c.h * scale;
  const g = big.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(small, 0, 0, big.width, big.height);
  return new Promise((done, fail) => big.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));
}
// Phones only open their share sheet right after a tap, so the picture for it
// is drawn beforehand, once the card is on screen.
let ready = null;
function prepare() {
  const who = f, as = look;
  setTimeout(() => { if (f === who && look === as && mode === 'story' && boot.live && navigator.canShare) file('story').then((b) => { if (look === as) ready = { who, pic: new File([b], fileName('story'), { type: 'image/png' }) }; }, () => {}); }, 1200);
}
const fileName = (kind, id) => `${f.user.toLowerCase()}-${f.year}-${id && id !== 'card' ? `${id}-` : ''}${kind}.png`;

async function save(kind, id) {
  try {
    const blob = await file(kind, id), name = fileName(kind, id);
    if (!boot.live) {
      if (!saver) return tell("Saving isn't available in this view.");
      await saver.save({ filename: name, data: blob });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    tell('Picture saved.');
  } catch (err) { if (err?.code !== 'declined') tell("The picture couldn't be saved here."); }
}

async function share() {
  const about = { title: document.title, text: words2(), url: address() };
  try {
    if (navigator.canShare) {
      const pic = ready?.who === f ? ready.pic : new File([await file('story')], fileName('story'), { type: 'image/png' });
      if (navigator.canShare({ ...about, files: [pic] })) return await navigator.share({ ...about, files: [pic] });
    }
    if (navigator.share) return await navigator.share(about);
  } catch (err) { if (err?.name === 'AbortError') return; }
  copy();
}
async function copy() {
  try { await navigator.clipboard.writeText(address()); tell('Link copied.'); } catch { tell(address(), 8); }
}

function act(id) {
  if (!boot.live && ['share', 'copy', 'x', 'linkedin'].includes(id)) return tell('This button works once the site is online.');
  const does = {
    prev: () => step(-1), next: () => step(1), pause: () => { pause(pausedAt === null); drawControls(); },
    save: () => save('story', list[at].id), story: () => save('story'), post: () => save('post'), share, copy,
    again: () => show(0), new: () => { field.value = ''; look = roll(look); goHome(); field.focus(); },
  };
  does[id]?.();
}

// ------------------------------------------------------------------ events ---
form.addEventListener('submit', (e) => { e.preventDefault(); open(field.value); });
field.addEventListener('input', () => {
  if (message) { message = ''; arrange(); }
  dirty = true;
});
$('sample').addEventListener('click', () => open(boot.sample?.user ?? 'Enricko'));
$('cat').addEventListener('click', another);
for (const el of [$('go'), $('sample'), $('sound'), $('cat'), field]) watch(el);
const music = () => { if (sound.can) { sound.toggle(); tell(sound.on ? 'Music on' : 'Music off', 1.2); } };
$('sound').addEventListener('click', music);
// browsers allow sound only after a tap or a key: whichever comes first starts it
for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, (ev) => { if (ev.target !== $('sound') && ev.key !== 'm' && !sound.playing) sound.wake(); }, true);
document.addEventListener('selectionchange', () => { dirty = true; });

// tap the left side to go back, the rest to go on; hold to stop the clock
let press = null;
view.addEventListener('pointerdown', (e) => {
  if (mode !== 'story' || (e.pointerType === 'mouse' && e.button)) return;
  press = { x: e.clientX, y: e.clientY, t: now(), was: pausedAt !== null };
  if (!press.was && at < list.length - 1) pause(true);
});
addEventListener('pointerup', (e) => {
  if (!press) return;
  const p = press, dx = e.clientX - p.x;
  press = null;
  if (mode !== 'story') return;
  if (!p.was) pause(false);
  if (Math.abs(dx) > 40) return step(dx < 0 ? 1 : -1);
  if (now() - p.t < 0.35) step(p.x < innerWidth * 0.33 ? -1 : 1);
});
addEventListener('pointercancel', () => { if (press && !press.was) pause(false); press = null; });
addEventListener('keydown', (e) => {
  focusSeen = true; dirty = true;
  if (mode !== 'story' || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === ' ' && document.activeElement?.closest?.('#ui') == null) { e.preventDefault(); act('pause'); }
  else if (e.key === 'Escape') act('new');
  else if (e.key === 'm') music();
});
addEventListener('resize', resize);
field.addEventListener('blur', () => setTimeout(resize, 120));
document.addEventListener('visibilitychange', () => {
  sound.sleep(document.hidden);
  if (document.hidden && pausedAt === null) { pause(true); document.documentElement.dataset.slept = '1'; } else if (!document.hidden && document.documentElement.dataset.slept) { delete document.documentElement.dataset.slept; pause(false); }
});
calm.addEventListener?.('change', () => { restart(); });
addEventListener('popstate', () => { const name = decodeURIComponent(location.pathname.slice(home.length)); if (name) open(name, false); else goHome('', false); });

// ----------------------------------------------------------------- drawing ---
let last = 0;
function draw(stamp) {
  requestAnimationFrame(draw);
  if (document.hidden || stamp - last < 30) return; // about 30 pictures a second
  if (still() && !dirty && !note && !(mode === 'home' && document.activeElement === field)) return;
  last = stamp; dirty = false;
  const t = time(), focused = focusSeen ? document.activeElement?.id : null;
  sound.hush(mode === 'story' && pausedAt !== null && (!press || now() - press.t > 0.35));
  frame.cat = null;
  if (mode === 'home') scene.paint(frame, still() ? 99 : t, scene.L, { text: field.value, focus: document.activeElement === field, hot, down, message, focused });
  else scene.paint(frame, still() && mode === 'wait' ? now() : t);
  if (before) { const k = (now() - turnedAt) / TURN; if (k < 1) frame.dissolve(before, k); else before = null; }
  follow(frame.cat);
  if (frame.cat && focused === 'cat') frame.frame(frame.cat[0] - 2, frame.cat[1] - 2, frame.cat[2] + 4, frame.cat[3] + 4, '#ffffff');
  if (frame.cat && !still() && now() - rolledAt < 0.45) sparkle(frame, frame.cat, (now() - rolledAt) / 0.45);
  if (mode === 'story') {
    const secs = list[at].secs, end = Number.isFinite(secs);
    if (list.length > 1) progress(frame, list.length, at, end ? (still() ? 1 : Math.min(1, t / secs)) : 1);
    for (const b of controls) button(frame, b.id === 'pause' && pausedAt !== null && !press ? { ...b, icon: 'play' } : b, { hot: hot === b.id, down: down === b.id, focus: focused === b.id });
    if (end && !still() && pausedAt === null && t >= secs) step(1);
  }
  if (sound.can && speaker) button(frame, { ...speaker, icon: !sound.on ? 'mute' : sound.playing || (now() % 1.4 > 0.7 && !still()) ? 'loud' : 'soft' }, { hot: hot === 'sound', down: down === 'sound', focus: focused === 'sound' });
  if (note) {
    const age = now() - note.from;
    if (age > note.secs) { note = null; dirty = true; } else toast(frame, note.text, size.h - (mode === 'story' && at === list.length - 1 ? (size.w > size.h ? 74 : 104) : 60), Math.min(1, age / 0.15));
  }
  ctx.putImageData(image, 0, 0);
}

setTimeout(() => sound.prepare(), 600); // so the music is there at the first tap
if (!boot.live && globalThis.claude?.use) globalThis.claude.use('downloads').then((d) => { saver = d; }, () => {});
resize();
if (boot.data) tellYear(boot.data, false); else if (boot.error) { field.value = boot.user ?? ''; goHome(boot.error, false); } else goHome('', false);
requestAnimationFrame(draw);
