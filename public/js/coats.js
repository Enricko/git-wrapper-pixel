// The cat and fox comes in many looks: a coat, a scarf and eyes. A visitor
// gets a random one and can click it for another. Pictures the server makes
// take the look from the letters of the name, so a link's preview stays the same.

import { PORTRAIT_COLORS } from './portrait.js';
import { random } from './canvas.js';

// fur light to dark (5), outline, tips light and dark, inner ear light and dark
const FUR = {
  snow: ['#fdf8f1', '#dcdbea', '#b3b2d0', '#8583ab', '#545179', '#464860', '#7e7c98', '#5d5b78', '#eab0ab', '#c07e8c'],
  fox: ['#f79a5b', '#e27d47', '#c4603b', '#983f33', '#64283a', '#5a2a3c', '#5b3a4c', '#40273a', '#ffd3b0', '#d98a78'],
  ash: ['#8f97b3', '#767d9c', '#5e6385', '#474a69', '#2f3049', '#2b2c44', '#3f4260', '#2f3049', '#e0a3ab', '#a86c80'],
  sand: ['#fbe3b4', '#efc98f', '#d6a56d', '#ab7a55', '#6f4b44', '#634743', '#9a6b50', '#744c42', '#f3b5a0', '#c9807a'],
  cocoa: ['#c48a68', '#a96f55', '#8a5548', '#673c3d', '#43273a', '#3f2838', '#5f3a40', '#452a36', '#f0b7a5', '#bd7d7c'],
  night: ['#6a72b8', '#565b9e', '#434581', '#333363', '#222147', '#211f45', '#2f2d5c', '#232148', '#e7a6c4', '#a86a99'],
  frost: ['#d4e8f7', '#b2cfe8', '#8aaed0', '#6386b0', '#3d577f', '#3a5277', '#5a7ba6', '#43608a', '#f1b6c2', '#c7839b'],
  plum: ['#e6c3ee', '#cba0dc', '#a97cc2', '#80579b', '#523569', '#4d3463', '#7b5296', '#5b3b74', '#ffb9cb', '#c97f9f'],
};
// scarf light to dark
const SCARF = {
  grey: ['#8d92a6', '#6d7288', '#53576c', '#3b3e52', '#2a2b3b'],
  red: ['#ff8a7a', '#e2524f', '#b83a46', '#86283d', '#571b30'],
  teal: ['#7fe3d4', '#3fb8ae', '#2b8f90', '#1f656f', '#15424e'],
  gold: ['#ffe08a', '#f3b63f', '#cf8a2c', '#985c26', '#623823'],
  green: ['#a5e887', '#5fbf62', '#3e9553', '#2a6a47', '#1b4336'],
  blue: ['#8fc4ff', '#4f8df0', '#3b66c4', '#2c4591', '#1d2c60'],
  violet: ['#c9a6ff', '#956be6', '#7049ba', '#4f3389', '#33215c'],
  pink: ['#ffb3d6', '#f273ab', '#c64d88', '#8f3567', '#5c2247'],
};
// eye light and dark
const EYES = { amber: ['#ffd27a', '#cf7f35'], green: ['#b9f08a', '#4f9f52'], blue: ['#9fe0ff', '#3f86cf'], violet: ['#dcb8ff', '#8a5fd0'], rose: ['#ffb8c4', '#d05f7c'] };
const DARK = new Set(['ash', 'night', 'cocoa']);

const OWN = { enricko: ['snow', 'grey', 'amber'] };

const any = (o, not) => { const k = Object.keys(o).filter((x) => x !== not); return k[Math.floor(Math.random() * k.length)]; };
/** A random look. After `last` always another coat and scarf, so that the change shows. */
export const roll = (last = []) => [any(FUR, last[0]), any(SCARF, last[1]), any(EYES)];

/** The three choices for a name. */
export function pick(name) {
  const key = String(name).toLowerCase();
  if (OWN[key]) return OWN[key];
  let seed = 2166136261;
  for (const ch of key) seed = Math.imul(seed ^ ch.codePointAt(0), 16777619);
  const rnd = random(seed);
  const from = (o) => { const k = Object.keys(o); return k[Math.floor(rnd() * k.length)]; };
  const fur = from(FUR);
  let scarf = from(SCARF);
  if (fur === 'snow' && scarf === 'grey') scarf = 'red'; // that pair is Enricko's
  if (fur === 'fox' && (scarf === 'red' || scarf === 'gold')) scarf = 'teal';
  return [fur, scarf, from(EYES)];
}

/** Palettes for the small sprites and for the portrait, for a name or for a look. */
export function coat(who) {
  const [furName, scarfName, eyeName] = Array.isArray(who) ? who : pick(who);
  const f = FUR[furName], s = SCARF[scarfName], [eye, iris] = EYES[eyeName];
  const nose = DARK.has(furName) ? '#1c1430' : '#3a2a3c';
  return {
    name: [furName, scarfName, eyeName],
    small: { W: f[0], S: f[1] === '#dcdbea' ? '#c9c8de' : f[1], O: f[5], T: f[6], P: f[8], D: s[2], d: s[0], L: '#2c2a3e', E: eye, K: '#2a2233', N: nose },
    portrait: {
      ...PORTRAIT_COLORS, W: f[0], a: f[1], b: f[2], c: f[3], d: f[4], t: f[6], u: f[7], p: f[8], q: f[9],
      I: '#221d33', h: '#fdf8f1', e: eye, f: iris, n: nose, 1: s[0], 2: s[1], 3: s[2], 4: s[3], 5: s[4],
    },
    scarf: s, fur: f,
  };
}
