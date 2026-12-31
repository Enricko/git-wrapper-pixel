// The sound of what is to be seen: for each screen, what sounds when. The times
// come from the screens themselves, and the notes from the year, so the garden
// plays its twelve months and every lantern that goes up can be heard.

import { ARCADE, BOOKS, COVER, CUPS, GARDEN, HOURS, LANTERNS, VOLCANO, WINDOWS } from './scenes.js';

const BEAT = 0.375, SIXTEENTH = BEAT / 4;
const FIVE = [0, 2, 4, 7, 9]; // C D E G A: they go with every chord here
const five = (i, from = 60) => from + 12 * Math.floor(i / 5) + FIVE[((i % 5) + 5) % 5];
const onBeat = (t) => Math.round(t / SIXTEENTH) * SIXTEENTH;

const LIST = {
  cover: () => [
    ...Array.from({ length: 8 }, (_, i) => [COVER.walk + i * BEAT / 2, 'step', 60, 0.6]),
    [COVER.hop, 'hop'], [COVER.land, 'chime', 84, 0.8],
  ],
  // twelve houses light up, one after the other; a quiet month stays quiet
  days: (f) => {
    const most = Math.max(...f.months), out = [];
    let sum = 0;
    f.months.forEach((n, m) => {
      const from = sum / f.days.length;
      sum += new Date(Date.UTC(f.year, m + 1, 0)).getUTCDate();
      if (n) out.push([onBeat(WINDOWS.from + WINDOWS.secs * (1 - Math.cbrt(1 - from))), 'plink', five(m, 72), 0.35 + 0.65 * (n / most)]);
    });
    return out;
  },
  // the bigger the month, the higher and the louder its note
  month: (f) => {
    const most = f.month.count, out = f.months.map((n, i) => n ? [GARDEN.tree(i), 'pluck', five(Math.round((n / most) * 10), 60), 0.7 + 0.5 * (n / most)] : null).filter(Boolean);
    [72, 76, 79, 84, 88, 91].forEach((n, i) => out.push([GARDEN.bloom + i * SIXTEENTH, 'chime', n, 0.75]));
    return out;
  },
  streak: (f) => {
    const n = f.streak.length, out = [];
    let last = -1;
    for (let i = 0; i < n; i++) { const k = Math.round(LANTERNS.at(i, n) / SIXTEENTH); if (k !== last) { out.push([k * SIXTEENTH, 'plink', five([0, 2, 1, 3, 2, 4, 3, 5][out.length % 8] + Math.floor(out.length / 8), 72), 0.7]); last = k; } }
    return out;
  },
  day: () => [[VOLCANO.rumble, 'rumble'], [VOLCANO.boom, 'boom'], [VOLCANO.boom + BEAT, 'meow'], [VOLCANO.boom + SIXTEENTH, 'hop', 60, 0.7]],
  hours: () => [
    ...Array.from({ length: 12 }, (_, i) => [onBeat(HOURS.from + i * 2 * HOURS.step), 'plink', five(i, 72), 0.35]),
    [HOURS.peak, 'chime', 79, 1], [HOURS.peak + BEAT, 'chime', 84, 0.8],
  ],
  languages: (f) => [...f.languages.map((_, i) => [BOOKS.at(i) + BOOKS.secs, 'thud', 60, 1 - i * 0.1]), [BOOKS.at(f.languages.length) + 0.375, 'step', 60, 0.8]],
  repo: () => [...Array.from({ length: 16 }, (_, i) => [ARCADE.from + i * SIXTEENTH, 'blip', five(i, 60), 0.6]), [ARCADE.from + ARCADE.secs, 'coin', 83]],
  shelf: (f) => [f.active, f.pulls, f.newRepos, f.languageCount > 1 ? 1 : 0, f.issues, f.reviews].filter((n) => n > 0).map((_, i) => [CUPS.at(i) + 0.1875, 'chime', [77, 81, 84, 89, 93, 96][i], 0.6]),
  card: () => [[0.1875, 'hop', 60, 0.6], [0.75, 'thud'], ...Array.from({ length: 6 }, (_, i) => [1.5 + i * 1.5, 'pop', i + 3, 0.5])],
};

/** What sounds on a screen: [[second, sound, note, gain], ...]. */
export const cues = (id, f) => LIST[id]?.(f) ?? [];
