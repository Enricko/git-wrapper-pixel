// One person's year from GitHub's public data, in the shape the screens use.
//
// The token should be a fine-grained one with no permissions at all: it then
// sees exactly what anyone can see. Anything marked private is dropped here a
// second time. Names, emails and commit messages are never asked for. The
// profile photo is, and only a small drawing of it is kept.

import { face } from './face.mjs';

const API = 'https://api.github.com/graphql';
export const NAME = /^[a-z\d][a-z\d-]{0,38}(?:_[a-z\d]{1,20})?$/i;

/** Something a visitor can be told about, by its code. */
export class YearError extends Error {
  constructor(code, detail = '') { super(detail || code); this.code = code; }
}

export const YEAR_QUERY = `query Year($login: String!, $from: DateTime!, $to: DateTime!) {
  repositoryOwner(login: $login) { __typename login }
  user(login: $login) {
    id
    login
    avatarUrl(size: 192)
    contributionsCollection(from: $from, to: $to) {
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 100) {
        contributions { totalCount }
        repository { name isPrivate isFork stargazerCount owner { login } primaryLanguage { name } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } }
  }
  rateLimit { remaining resetAt }
}`;

/** Commit times of several repositories at once, a page of each. */
export function historyQuery(n) {
  const list = Array.from({ length: n }, (_, i) => i);
  return `query Commits($id: ID!, $since: GitTimestamp!, $until: GitTimestamp!, ${list.map((i) => `$o${i}: String!, $n${i}: String!, $c${i}: String`).join(', ')}) {
${list.map((i) => `  r${i}: repository(owner: $o${i}, name: $n${i}) { isPrivate defaultBranchRef { target { ... on Commit { history(first: 100, after: $c${i}, since: $since, until: $until, author: { id: $id }) { pageInfo { hasNextPage endCursor } nodes { oid author { date } } } } } } }`).join('\n')}
}`;
}

async function ask(query, variables, { token, fetch: get = fetch, timeout = 12000 }) {
  let res;
  try {
    res = await get(API, {
      method: 'POST', signal: AbortSignal.timeout(timeout),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'pixel-year' },
      body: JSON.stringify({ query, variables }),
    });
  } catch (err) { throw new YearError('unavailable', String(err)); }
  if (res.status === 403 || res.status === 429) throw new YearError('busy', `GitHub said ${res.status}`);
  if (!res.ok) throw new YearError('unavailable', `GitHub said ${res.status}`);
  const body = await res.json().catch(() => null);
  if (!body) throw new YearError('unavailable', 'GitHub sent no JSON');
  if (body.errors?.some((e) => e.type === 'RATE_LIMITED')) throw new YearError('busy', 'GraphQL limit reached');
  if (!body.data) throw new YearError('unavailable', body.errors?.[0]?.message ?? 'no data');
  return body.data;
}

/** The offset of a time like 2026-12-31T23:59:59+07:00, in minutes. */
const offset = (stamp) => { const m = /([+-])(\d\d):?(\d\d)$/.exec(stamp); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0; };

/** Hours of the day the commits were made in, on the author's own clock.
 *  Cloud tools stamp commits in UTC; those take the offset most others have. */
export function hoursOf(stamps, year) {
  const seen = new Map();
  for (const s of stamps) { const o = offset(s); if (o) seen.set(o, (seen.get(o) ?? 0) + 1); }
  const usual = [...seen].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const hours = new Array(24).fill(0);
  let read = 0;
  for (const s of stamps) {
    const d = new Date(Date.parse(s) + (offset(s) || usual) * 60000);
    if (Number.isNaN(+d) || d.getUTCFullYear() !== year) continue;
    hours[d.getUTCHours()]++; read++;
  }
  return { hours, read, utc: seen.size === 0 };
}

/**
 * Look up one year.
 * limits: repos is how many repositories to read commit times from, rounds how
 * many requests that may take. A year with more commits is marked as capped.
 */
export async function lookUp(name, year, { token, fetch: get, limits = { repos: 12, rounds: 8 } } = {}) {
  if (!NAME.test(name)) throw new YearError('invalid');
  if (!token) throw new YearError('unavailable', 'no GITHUB_TOKEN');
  const io = { token, fetch: get }, from = `${year}-01-01T00:00:00Z`, to = `${year}-12-31T23:59:59Z`;
  const data = await ask(YEAR_QUERY, { login: name, from, to }, io);
  if (!data.user) throw new YearError(data.repositoryOwner?.__typename === 'Organization' ? 'organization' : 'missing');
  const { user } = data, all = user.contributionsCollection, drawing = face(user.avatarUrl, { fetch: get }); // meanwhile

  const days = new Array(Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 864e5)).fill(0);
  for (const w of all.contributionCalendar.weeks) for (const d of w.contributionDays) {
    const i = Math.round((Date.parse(`${d.date}T00:00:00Z`) - Date.UTC(year, 0, 1)) / 864e5);
    if (i >= 0 && i < days.length) days[i] = d.contributionCount;
  }

  const mine = (r) => r.owner.toLowerCase() === user.login.toLowerCase();
  const repos = all.commitContributionsByRepository
    .filter((x) => x.repository && x.repository.isPrivate === false && x.contributions.totalCount > 0)
    .map((x) => ({ owner: x.repository.owner.login, name: x.repository.name, stars: x.repository.stargazerCount, language: x.repository.primaryLanguage?.name ?? null, commits: x.contributions.totalCount, stamps: new Map(), after: null, more: true, read: false }))
    .sort((a, b) => b.commits - a.commits);

  // commit times, a few repositories to a request
  const reading = repos.slice(0, limits.repos);
  let rounds = 0;
  while (rounds < limits.rounds) {
    const batch = reading.filter((r) => r.more).slice(0, 6);
    if (!batch.length) break;
    rounds++;
    const vars = { id: user.id, since: new Date(Date.UTC(year, 0, 1) - 864e5).toISOString(), until: new Date(Date.UTC(year + 1, 0, 1) + 864e5).toISOString() };
    batch.forEach((r, i) => Object.assign(vars, { [`o${i}`]: r.owner, [`n${i}`]: r.name, [`c${i}`]: r.after }));
    let part;
    try { part = await ask(historyQuery(batch.length), vars, io); } catch { break; } // the rest of the year still stands
    batch.forEach((r, i) => {
      const got = part[`r${i}`], h = got?.isPrivate === false ? got.defaultBranchRef?.target?.history : null;
      if (!h) { r.more = false; return; }
      for (const c of h.nodes ?? []) if (c?.author?.date) r.stamps.set(c.oid, c.author.date);
      r.after = h.pageInfo.endCursor; r.more = h.pageInfo.hasNextPage; r.read = !r.more;
    });
  }

  // a commit that also sits in someone's copy of a repository counts once, in the original
  const seen = new Set(), stamps = [];
  for (const r of [...reading].sort((a, b) => mine(b) - mine(a) || b.commits - a.commits)) {
    let fresh = 0;
    for (const [oid, date] of r.stamps) if (!seen.has(oid)) { seen.add(oid); stamps.push(date); fresh++; }
    if (r.stamps.size) r.commits = Math.max(0, r.commits - (r.stamps.size - fresh));
  }
  const clock = hoursOf(stamps, year), languages = new Map();
  for (const r of repos) if (r.language) languages.set(r.language, (languages.get(r.language) ?? 0) + r.commits);
  const top = [...repos].sort((a, b) => b.commits - a.commits)[0];
  const made = (user.repositories?.nodes ?? []).filter((r) => r?.createdAt?.startsWith(String(year))).length;
  return {
    user: user.login, year, readAt: new Date().toISOString().slice(0, 16) + 'Z',
    total: all.contributionCalendar.totalContributions, days, private: all.restrictedContributionsCount || null,
    pulls: all.totalPullRequestContributions, issues: all.totalIssueContributions, reviews: all.totalPullRequestReviewContributions,
    newRepos: made < 100 ? made : 0, // at 100 the list was cut, so the number isn't known
    commits: clock.read ? { read: clock.read, capped: reading.some((r) => r.more) || repos.length > reading.length, hours: clock.hours, utc: clock.utc } : null,
    languages: [...languages].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]),
    top: top && top.commits > 0 ? { owner: top.owner, name: top.name, commits: top.commits, stars: top.stars, language: top.language } : null,
    face: await drawing,
  };
}
