// What a comment may be, the same in the browser and on the server.

import { BODY, plain, width } from './canvas.js';

export const MOST = 140; // characters
export const EACH = 2; // comments under one name
/** Whether a name has had its comments. */
export const spent = (comments, user) => comments.filter((c) => c.user.toLowerCase() === user.toLowerCase()).length >= EACH;
/** Only what the pixel font can draw: accents go, and so do emoji and other scripts. */
export const legible = (text) => [...plain(String(text).replace(/\s/g, ' '))].filter((c) => c in BODY).join('');
/** The text as it will be shown, on one line. */
export const clean = (text) => legible(text).replace(/ +/g, ' ').trim().slice(0, MOST).trim();

/** Text in lines of at most max pixels, each with the place in the text where it starts. Words too long for a line are cut. */
export function broken(text, max, font = BODY) {
  const out = [];
  let from = 0;
  while (from < text.length) {
    let to = from, space = -1;
    while (to < text.length && width(text.slice(from, to + 1).trimEnd(), font) <= max) { if (text[to] === ' ') space = to; to++; }
    if (to < text.length && space >= from) to = space + 1; else if (to === from) to++;
    out.push({ text: text.slice(from, to).trimEnd(), from });
    from = to;
  }
  return out;
}

/** How long ago, in as few letters as there is room for. */
export function ago(at, now = Date.now()) {
  const mins = Math.max(0, Math.floor((now - at) / 60e3)), date = new Date(at);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h`;
  if (mins < 60 * 24 * 7) return `${Math.floor(mins / 60 / 24)}d`;
  return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getUTCMonth()]} ${date.getUTCDate()}`;
}
