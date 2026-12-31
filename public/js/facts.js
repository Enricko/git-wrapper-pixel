// From a year's data to the things the screens say. Nothing here is guessed:
// a fact that can't be had is null, and its screen is left out.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const count = (n) => Math.round(n).toLocaleString('en-US');
export const many = (n, one, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;

const dayOf = (year, i) => new Date(Date.UTC(year, 0, 1 + i));
export function shortDate(year, i) {
  const d = dayOf(year, i);
  return `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`;
}
export function clock(h) {
  return h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
}

export function facts(data) {
  const { year, days } = data;
  const months = new Array(12).fill(0), weekdays = new Array(7).fill(0);
  let active = 0, run = 0, streak = 0, streakEnd = -1, top = -1;
  days.forEach((n, i) => {
    const d = dayOf(year, i);
    months[d.getUTCMonth()] += n;
    weekdays[d.getUTCDay()] += n;
    if (n > 0) { active++; run++; } else run = 0;
    if (run > streak) { streak = run; streakEnd = i; }
    if (n > 0 && (top < 0 || n > days[top])) top = i;
  });
  const best = Math.max(...months), hot = Math.max(...weekdays);
  const ms = months.map((n, i) => [n, i]).filter(([n]) => n === best && n > 0).map(([, i]) => i);
  const hours = data.commits?.hours, read = hours ? hours.reduce((a, b) => a + b, 0) : 0;
  const peak = read >= 5 ? hours.indexOf(Math.max(...hours)) : null;
  const langs = (data.languages ?? []).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const all = langs.reduce((a, [, n]) => a + n, 0);
  return {
    user: data.user, year, total: data.total, days, months, active, face: data.face ?? null,
    // the busiest month: the later one when two are level
    month: ms.length ? { index: ms.at(-1), name: MONTHS[ms.at(-1)], count: best, share: best / Math.max(1, data.total) } : null,
    streak: streak > 0 ? { length: streak, from: streakEnd - streak + 1, to: streakEnd, text: streak === 1 ? shortDate(year, streakEnd) : `${shortDate(year, streakEnd - streak + 1)} to ${shortDate(year, streakEnd)}` } : null,
    day: top >= 0 ? { index: top, count: days[top], date: shortDate(year, top), weekday: WEEKDAYS[dayOf(year, top).getUTCDay()] } : null,
    weekday: hot > 0 ? { index: weekdays.indexOf(hot), name: WEEKDAYS[weekdays.indexOf(hot)], count: hot } : null,
    hours: peak === null ? null : { list: hours, peak, from: read, capped: !!data.commits.capped, utc: !!data.commits.utc, text: clock(peak) },
    languages: langs.length ? langs.slice(0, 5).map(([name, n]) => ({ name, commits: n, share: n / all })) : null,
    languageCount: langs.length,
    top: data.top && data.top.commits > 0 ? data.top : null,
    pulls: data.pulls ?? 0, issues: data.issues ?? 0, reviews: data.reviews ?? 0, newRepos: data.newRepos ?? 0,
    private: data.private ?? null,
  };
}

/** How strong a day is, 0 to 4, against the year's own busy days. */
export function levels(days) {
  const some = days.filter((n) => n > 0).sort((a, b) => a - b);
  if (!some.length) return days.map(() => 0);
  const q = (p) => some[Math.min(some.length - 1, Math.floor(p * some.length))];
  const [a, b, d] = [q(0.25), q(0.5), q(0.78)], most = some.at(-1);
  return days.map((n) => (n <= 0 ? 0 : n > d || n === most ? 4 : n > b ? 3 : n > a ? 2 : 1));
}

/** The year in one line, for link previews and screen readers. */
export function sentence(f) {
  if (!f.total) return `No contributions to show for ${f.year}.`;
  const bits = [many(f.total, 'contribution')];
  if (f.streak?.length > 1) bits.push(`a ${count(f.streak.length)}-day streak`);
  if (f.month) bits.push(`the most in ${f.month.name}`);
  if (f.languages) bits.push(`mostly ${f.languages[0].name}`);
  return `${bits.join(', ')}.`;
}
