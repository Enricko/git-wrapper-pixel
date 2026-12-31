// The site in the browser: draws the screens, and keeps the real (invisible)
// controls in the same places as the drawn ones.

import { Canvas } from './canvas.js';
import { coat, roll, words as inWords } from './coats.js';
import { cues } from './cues.js';
import { facts } from './facts.js';
import { OUTSIDE } from './links.js';
import { enlarged, overlay, patch } from './fine.js';
import { SIZES, credit, film, picture } from './pictures.js';
import { screens } from './scenes.js';
import { Sound } from './sound.js';
import { EACH, MOST, clean, legible, spent } from './remarks.js';
import { PLACES, button, homeLayout, homeScreen, insets, measure, menuLayout, menuScreen, pagesOf, progress, sheetLayout, sheetScreen, shrink, soundBox, sparkle, storyLayout, toast, waitScreen, wallLayout, wallScreen } from './ui.js';
import { record, ways } from './video.js';

const $ = (id) => document.getElementById(id);
const boot = JSON.parse($('boot').textContent);
const home = `${boot.root ?? ''}/`; // the site's own path: / unless it lives under one
const view = $('view'), ctx = view.getContext('2d'), fine = $('fine'), over = fine.getContext('2d'), field = $('name'), form = $('ask'), nav = $('nav'), say = $('say'), line = $('line');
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
const sound = new Sound({ changed: () => { nameSound(); dirty = true; }, clock: () => onScreen() });
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ------------------------------------------------------------------- state ---
const now = () => performance.now() / 1000;
let size, frame, image, mode = 'home', scene = null, at = 0, list = [], f = null, controls = [];
let began = now(), held = 0, pausedAt = null, hot = null, down = null, message = '', note = null, focusSeen = false, dirty = true;
let before = null, turnedAt = -9; // the last screen, while it gives way to the next
let saver = null; // how files are saved inside a preview
let sheet = null, canFilm = null, thanks = []; // the box that asks what to save; whether this browser can make videos; the support buttons
let menu = null, wall = null; // the menu above Share; the box with the comments
let look = roll(), rolledAt = -9; // the cat and fox: a random one, until it is clicked

const still = () => calm.matches;
const onScreen = () => (pausedAt ?? now()) - began - held; // how long this screen has been there
const time = () => (still() ? 99 : onScreen());
let cue = true; // the music starts over with the next picture
const TURN = 0.3;
const restart = () => { if (frame && !still()) { before = new Canvas(frame.w, frame.h).copy(frame); turnedAt = now(); } began = now(); held = 0; if (pausedAt !== null) pausedAt = began; cue = true; dirty = true; };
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
  if (size && [field, line].includes(document.activeElement) && w === size.cssW && h < size.cssH) return;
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
  form.hidden = mode !== 'home'; nav.hidden = mode !== 'story'; thanks = [];
  let music = soundBox(size.w, mode === 'story');
  if (mode === 'home') {
    const L = homeLayout(size.w, size.h, { sample: boot.sample?.user ?? 'Enricko' });
    scene = { s, L, paint: homeScreen(s, boot.year) };
    thanks = L.support;
    place(field, L.field.box); place($('go'), L.go.box); place($('sample'), L.sample.box);
    $('sample').textContent = L.sample.label; $('sample').hidden = !!message;
  } else if (mode === 'wait') {
    scene = { s, paint: waitScreen(s, waiting) };
  } else {
    const last = at === list.length - 1;
    Object.assign(s, insets(size.w, size.h, last));
    scene = { s, paint: list[at].make(s) };
    controls = storyLayout(size.w, size.h, last, { sound: sound.can, comments: boot.comments ? said.total : null });
    music = controls.find((b) => b.id === 'sound')?.box ?? music;
    const apart = new Set(['sound', ...OUTSIDE.map((x) => x.id)]);
    thanks = controls.filter((b) => b.id !== 'sound' && apart.has(b.id));
    controls = controls.filter((b) => !apart.has(b.id));
    if (sheet) { sheet.L = sheetLayout(size.w, size.h, { busy: !!sheet.busy, video: canFilm !== false }); sheet.back = null; controls = sheet.L.items; thanks = []; preview(); }
    if (wall) {
      const full = wall.full = spent(said.list, f.user);
      wall.L = wallLayout(size.w, size.h, { full }); wall.pages = pagesOf(said.list, wall.L.list); // the list is as large with a page or with more
      if (wall.pages.length > 1) wall.L = wallLayout(size.w, size.h, { full, pages: wall.pages.length });
      wall.page = Math.min(wall.page, wall.pages.length - 1); wall.back = null; controls = wall.L.items; thanks = [];
      place(line, wall.L.field);
    }
    if (menu) { menu = menuLayout(size.w, size.h, controls.find((b) => b.id === 'share').box, { more: !!navigator.share }); controls = [...controls, ...menu.items]; }
    drawControls();
  }
  // easier to hit than it looks: the finger's box is larger than the drawn one
  speaker = { id: 'sound', box: music };
  $('wall').hidden = !wall; line.hidden = !wall || wall.full;
  $('sound').hidden = !sound.can || !!sheet || !!wall;
  for (const { id } of OUTSIDE) { const b = thanks.find((x) => x.id === id); $(id).hidden = !b; if (b) place($(id), b.box); }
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
  say.textContent = `Another cat and fox: ${inWords(look)}.`;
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
      const link = !!LINKS[b.id];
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
  const words = { again: 'Play again', new: 'Look up another name', get: 'Download pictures or the video', png: `Save this part as a picture, ${sheet?.kind === 'wide' ? '1920 by 1080' : '1080 by 1920'}`, video: 'Save the whole story as a video', tall: 'Portrait, 1080 by 1920', wide: 'Landscape, 1920 by 1080' };
  for (const b of controls) {
    const el = $(b.id);
    place(el, b.box);
    el.setAttribute('aria-label', b.id === 'pause' && pausedAt !== null ? 'Play' : b.say ?? words[b.id] ?? b.label);
    if (b.id === 'share') el.setAttribute('aria-expanded', String(!!menu));
    if (b.id === 'tall' || b.id === 'wide') el.setAttribute('aria-pressed', String(b.on)); else el.removeAttribute('aria-pressed');
    if (el.tagName === 'A') el.href = LINKS[b.id]();
  }
}
// places that take a link in an address of theirs; Instagram has none and gets the picture
const LINKS = {
  x: () => `https://x.com/intent/post?${new URLSearchParams({ text: words2(), url: address() })}`,
  facebook: () => `https://www.facebook.com/sharer/sharer.php?${new URLSearchParams({ u: address() })}`,
  whatsapp: () => `https://wa.me/?${new URLSearchParams({ text: `${words2()} ${address()}` })}`,
  linkedin: () => `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url: address() })}`,
};
const host = () => (boot.live ? (boot.origin || location.origin).replace(/^https?:\/\//, '') : '');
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
  sheet = menu = wall = null;
  hot = down = null;
  restart(); arrange();
  say.textContent = list[at].say;
  if (at === list.length - 1) prepare();
}
function step(by) {
  if (mode !== 'story' || sheet || wall) return;
  if (at + by < 0) return restart();
  if (at + by > list.length - 1) return;
  show(at + by);
}

function tell(text, secs = 2.6) { note = { text, from: now(), secs }; say.textContent = text; dirty = true; }

function goHome(error = '', push = true) {
  mode = 'home'; f = null; closeSheet(false); menu = wall = null; message = error ? SAY[error] ?? SAY.unavailable : ''; note = null; pausedAt = null;
  if (push && boot.live && location.pathname !== home) history.pushState({}, '', home);
  document.title = `Pixel Year: any GitHub name, all of ${boot.year}, in pixels`;
  restart(); arrange();
  say.textContent = message || 'Type a GitHub username.';
}

function tellYear(data, push = true) {
  f = facts(data); list = screens(f); sound.story(list.map(({ id }) => [id, cues(id, f)])); mode = 'story'; message = ''; pausedAt = null;
  if (push && boot.live) history.pushState({}, '', home + encodeURIComponent(f.user));
  document.title = `${f.user}'s ${f.year} on GitHub, in pixels`;
  field.blur(); line.value = '';
  show(0); hear();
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
  const { canvas: c, scale } = picture(f, kind, id, host(), look), small = document.createElement('canvas'), big = document.createElement('canvas');
  small.width = c.w; small.height = c.h;
  small.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(c.px.buffer), c.w, c.h), 0, 0);
  big.width = c.w * scale; big.height = c.h * scale;
  const g = big.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(small, 0, 0, big.width, big.height);
  overlay()(g, c, scale);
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

async function save(kind, id, done = 'Picture saved.') {
  try { await keep(await file(kind, id), fileName(kind, id), done); } catch (err) { if (err?.code !== 'declined') tell("The picture couldn't be saved here."); }
}
/** Hands a file to the visitor. */
async function keep(blob, name, done) {
  if (!boot.live) {
    if (!saver) return tell("Saving isn't available in this view.");
    await saver.save({ filename: name, data: blob });
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  tell(done, 4);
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

/** Instagram takes no links from a page: a phone hands it the picture, a computer saves it. */
async function instagram() {
  const pic = ready?.who === f ? ready.pic : new File([await file('story')], fileName('story'), { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [pic] })) {
    try { return await navigator.share({ files: [pic] }); } catch (err) { if (err?.name === 'AbortError') return; }
  }
  await keep(pic, pic.name, 'Picture saved. Add it to your Instagram story.');
}

// ------------------------------------------------------------ the download ---
const PART = { cover: 'Cover', days: 'All the days', month: 'Biggest month', streak: 'Longest streak', day: 'Busiest day', hours: 'Hours', languages: 'Languages', repo: 'Top repo', shelf: 'Shelf', card: 'Card', quiet: 'The year' };
function openSheet() {
  menu = null;
  sheet = { kind: size.w > size.h ? 'wide' : 'story', part: at, was: pausedAt !== null, busy: null, L: null, back: null, small: null };
  if (!sheet.was) pause(true);
  arrange(); say.textContent = 'What to download.';
  if (canFilm === null) ways(1080, 1920).then((way) => { canFilm = !!way; if (sheet && !sheet.busy) arrange(); }, () => { canFilm = false; if (sheet) arrange(); });
}
function closeSheet(again = true) {
  if (!sheet) return;
  const { was, busy } = sheet;
  if (busy) busy.stop = true;
  sheet = null;
  if (!was) pause(false);
  if (again) { arrange(); $('get')?.focus({ preventScroll: true }); }
}
/** The picture in the box: what will be saved, made small. */
function preview() {
  if (sheet.busy) return;
  const { canvas } = picture(f, sheet.kind, list[sheet.part].id, host(), look);
  fitIn(canvas);
  for (const b of sheet.L.items) if (b.id === 'tall' || b.id === 'wide') b.on = (b.id === 'tall') === (sheet.kind === 'story');
  drawControls();
}
function fitIn(canvas) { const [, , vw, vh] = sheet.L.view; sheet.big = enlarged(canvas, 2); sheet.small = shrink(canvas, Math.max(1, Math.ceil(Math.max(canvas.w / (vw - 2), canvas.h / (vh - 2))))); dirty = true; }
async function makeVideo() {
  const mine = sheet, who = f, busy = { done: 0, stop: false };
  mine.busy = busy; arrange(); say.textContent = 'Making the video. This takes a minute.';
  try {
    let shown = 0;
    const { blob, sound: codec } = await record(film(f, mine.kind, host(), look), { stopped: () => busy.stop, progress: (done, c) => { busy.done = done; if (sheet === mine && now() - shown > 0.25) { shown = now(); fitIn(c); } dirty = true; } });
    await keep(blob, `${who.user.toLowerCase()}-${who.year}-${mine.kind === 'wide' ? 'landscape' : 'portrait'}.mp4`, codec ? 'Video saved.' : 'Video saved. This browser made it without sound.');
  } catch (err) {
    if (err?.code !== 'stopped' && err?.code !== 'declined') tell(err?.code === 'unable' ? "This browser can't make videos. Try Chrome, Edge or Safari." : "The video couldn't be made here.", 5);
  }
  mine.busy = null;
  if (sheet === mine) arrange();
}

// ---------------------------------------------------- the menu and the comments ---
function openMenu() {
  if (menu) return closeMenu();
  menu = {}; arrange(); $(menu.items[0].id).focus({ preventScroll: true });
}
function closeMenu() {
  if (!menu) return;
  menu = null; arrange(); $('share')?.focus({ preventScroll: true });
}

const said = { list: [], total: 0, state: '' };
/** Fetches the comments; the button says how many there are. */
async function hear() {
  if (!boot.comments) return;
  if (!said.list.length) said.state = 'Loading...';
  try {
    const res = await fetch(`${home}_/comments.json`), got = await res.json();
    if (!res.ok) throw new Error('no comments');
    Object.assign(said, { list: got.comments, total: got.total, state: got.total ? '' : 'No comments yet. Write the first one.' });
  } catch { if (!said.list.length) said.state = "The comments didn't load. Try again in a minute."; }
  heard();
}
function heard() {
  // the same words for a screen reader, as text only
  $('wall').replaceChildren(...said.list.map((c) => { const li = document.createElement('li'); li.textContent = `${c.user}: ${c.text}`; return li; }));
  if (mode === 'story' && at === list.length - 1 && !sheet) arrange();
}
function openWall() {
  menu = null; wall = { page: 0, busy: false, L: null, pages: [[]], back: null };
  line.setAttribute('aria-label', `Your comment, as ${f.user}`);
  arrange(); say.textContent = `Comments. ${said.total}`; hear();
  if (!matchMedia('(pointer: coarse)').matches) line.focus({ preventScroll: true }); // on a phone the keyboard would hide them
}
function closeWall() { wall = null; line.blur(); arrange(); $('talk')?.focus({ preventScroll: true }); }
const REFUSED = {
  enough: `Each name can write ${EACH} comments.`, busy: 'A lot of comments at once. Try again in a few minutes.', link: "Links can't be posted here.", again: 'That comment is already here.', empty: 'Write something first.', hidden: SAY.hidden,
};
async function post() {
  const mine = wall, text = clean(line.value);
  if (!mine || mine.busy) return;
  if (!text) { tell(line.value.trim() ? 'Only letters, numbers and signs here.' : REFUSED.empty); return line.focus({ preventScroll: true }); }
  mine.busy = true; dirty = true;
  let error = 'unavailable';
  try {
    const res = await fetch(`${home}_/comments.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: f.user, text }) }), body = await res.json();
    if (res.ok) { error = null; said.list = [body.comment, ...said.list]; Object.assign(said, { total: body.total, state: '' }); } else error = body.error;
  } catch { /* said below */ }
  mine.busy = false; dirty = true;
  if (error) return tell(REFUSED[error] ?? "The comment couldn't be posted. Try again in a minute.", 4);
  line.value = ''; mine.page = 0; heard(); tell('Comment posted.');
  if (mine.full && wall === mine) $('close')?.focus({ preventScroll: true });
}
const turnTo = (by) => { wall.page = (wall.page + by + wall.pages.length) % wall.pages.length; dirty = true; say.textContent = `Page ${wall.page + 1} of ${wall.pages.length}.`; };

function act(id) {
  // a link has to stay on the page until the browser has followed it
  if (menu?.items.some((b) => b.id === id)) setTimeout(closeMenu);
  if (!boot.live && [...PLACES.map((p) => p.id), 'more'].includes(id)) return tell('This button works once the site is online.');
  const does = {
    prev: () => step(-1), next: () => step(1), pause: () => { pause(pausedAt === null); drawControls(); },
    share: openMenu, more: share, talk: openWall, post, newer: () => turnTo(-1), older: () => turnTo(1),
    get: openSheet, copy, instagram: () => instagram().catch(() => tell("The picture couldn't be made here.")),
    tall: () => { sheet.kind = 'story'; preview(); }, wide: () => { sheet.kind = 'wide'; preview(); },
    before: () => { sheet.part = (sheet.part + list.length - 1) % list.length; preview(); say.textContent = PART[list[sheet.part].id]; }, after: () => { sheet.part = (sheet.part + 1) % list.length; preview(); say.textContent = PART[list[sheet.part].id]; },
    png: () => save(sheet.kind, list[sheet.part].id), video: makeVideo, cancel: () => { if (sheet?.busy) sheet.busy.stop = true; }, close: () => (wall ? closeWall() : closeSheet()),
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
for (const el of [$('go'), $('sample'), $('sound'), $('cat'), field, line, ...OUTSIDE.map((s) => $(s.id))]) watch(el);
line.maxLength = MOST;
line.addEventListener('input', () => { dirty = true; });
line.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); post(); } });
const music = () => { if (sound.can) { sound.toggle(); tell(sound.on ? 'Music on' : 'Music off', 1.2); } };
$('sound').addEventListener('click', music);
// browsers allow sound only after a tap or a key: whichever comes first starts it
for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, (ev) => { if (ev.target !== $('sound') && ev.key !== 'm' && !sound.playing) sound.wake(); }, true);
document.addEventListener('selectionchange', () => { dirty = true; });

// tap the left side to go back, the rest to go on; hold to stop the clock
let press = null;
view.addEventListener('pointerdown', (e) => {
  if (menu) return closeMenu(); // a tap beside it
  if (mode !== 'story' || sheet || wall || (e.pointerType === 'mouse' && e.button)) return;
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
  if (sheet) { if (e.key === 'Escape') sheet.busy ? act('cancel') : closeSheet(); else if (!sheet.busy && e.key === 'ArrowRight') act('after'); else if (!sheet.busy && e.key === 'ArrowLeft') act('before'); return; }
  if (menu) { if (e.key === 'Escape') closeMenu(); return; }
  if (wall) { if (e.key === 'Escape') closeWall(); return; }
  if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === ' ' && document.activeElement?.closest?.('#ui') == null) { e.preventDefault(); act('pause'); }
  else if (e.key === 'Escape') act('new');
  else if (e.key === 'm') music();
});
addEventListener('resize', resize);
for (const el of [field, line]) el.addEventListener('blur', () => setTimeout(resize, 120));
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
  sound.hold(mode === 'story' && pausedAt !== null && (!press || now() - press.t > 0.35));
  if (cue) { cue = false; sound.scene(mode === 'story' ? list[at].id : mode); }
  frame.cat = null; frame.fine = null;
  const inside = sheet ?? wall;
  if (inside) {
    // the story waits behind the box, a little darker
    if (!inside.back) { scene.paint(frame, t); frame.veil(0, 0, size.w, size.h, '#0c0820', 0.62); inside.back = new Canvas(size.w, size.h).copy(frame); }
    frame.copy(inside.back); frame.cat = null; before = null;
    if (wall) {
      wallScreen(frame, wall.L, { user: f.user, full: wall.full, text: wall.full ? '' : legible(line.value), caret: document.activeElement === line ? legible(line.value.slice(0, line.selectionEnd)).length : null, blink: still() || now() % 1 < 0.55, pages: wall.pages, page: wall.page, total: said.total, state: said.state, busy: wall.busy });
    } else sheetScreen(frame, sheet.L, { small: sheet.small, big: sheet.big, part: PART[list[sheet.part].id], count: `${sheet.part + 1} of ${list.length}`, busy: sheet.busy });
  } else if (mode === 'home') scene.paint(frame, still() ? 99 : t, scene.L, { text: field.value, focus: document.activeElement === field, hot, down, message, focused });
  else scene.paint(frame, still() && mode === 'wait' ? now() : t);
  if (before) { const k = (now() - turnedAt) / TURN; if (k < 1) { frame.dissolve(before, k); frame.fine ??= before.fine; } else before = null; }
  if (menu) frame.cat = null; // what lies under the menu can't be clicked
  follow(frame.cat);
  if (frame.cat && focused === 'cat') frame.frame(frame.cat[0] - 2, frame.cat[1] - 2, frame.cat[2] + 4, frame.cat[3] + 4, '#ffffff');
  if (frame.cat && !still() && now() - rolledAt < 0.45) sparkle(frame, frame.cat, (now() - rolledAt) / 0.45);
  if (mode === 'story') {
    const secs = list[at].secs, end = Number.isFinite(secs);
    if (!inside) credit(frame, host());
    if (list.length > 1 && !inside) progress(frame, list.length, at, end ? (still() ? 1 : Math.min(1, t / secs)) : 1);
    for (const b of controls) {
      if (b === menu?.items[0]) menuScreen(frame, menu);
      button(frame, b.id === 'pause' && pausedAt !== null && !press ? { ...b, icon: 'play' } : b, { hot: hot === b.id, down: down === b.id, focus: focused === b.id });
    }
    if (end && !still() && pausedAt === null && t >= secs) step(1);
  }
  for (const b of thanks) button(frame, b, { hot: hot === b.id, down: down === b.id, focus: focused === b.id });
  if (sound.can && speaker && !inside) button(frame, { ...speaker, icon: !sound.on ? 'mute' : sound.playing || (now() % 1.4 > 0.7 && !still()) ? 'loud' : 'soft' }, { hot: hot === 'sound', down: down === 'sound', focus: focused === 'sound' });
  if (note) {
    const age = now() - note.from;
    if (age > note.secs) { note = null; dirty = true; } else toast(frame, note.text, wall && !wall.L.wide ? wall.L.list[1] + 24 : size.h - (inside ? 24 : mode === 'story' && at === list.length - 1 ? (size.w > size.h ? 84 : 130) : 60), Math.min(1, age / 0.15));
  }
  ctx.putImageData(image, 0, 0);
  finer();
}
/** What is finer than the picture's own pixels lies over it, on a canvas of its own. */
let room = null;
function finer() {
  const p = patch(frame, size.k, room);
  fine.hidden = !p;
  if (!p) return;
  room = p.px;
  const css = size.css / size.k;
  if (fine.width !== p.w || fine.height !== p.h) { fine.width = p.w; fine.height = p.h; }
  Object.assign(fine.style, { left: `${p.x * css}px`, top: `${p.y * css}px`, width: `${p.w * css}px`, height: `${p.h * css}px` });
  over.putImageData(new ImageData(new Uint8ClampedArray(p.px.buffer), p.w, p.h), 0, 0);
}

setTimeout(() => sound.prepare(), 600); // so the music is there at the first tap
if (!boot.live && globalThis.claude?.use) globalThis.claude.use('downloads').then((d) => { saver = d; }, () => {});
resize();
if (boot.data) tellYear(boot.data, false); else if (boot.error) { field.value = boot.user ?? ''; goHome(boot.error, false); } else goHome('', false);
requestAnimationFrame(draw);
