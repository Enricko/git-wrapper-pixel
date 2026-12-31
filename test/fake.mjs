// A stand-in for GitHub: answers the two questions the site asks.

export const day = (year, i) => new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10);
export function calendar(year, days) {
  const all = days.map((n, i) => ({ date: day(year, i), contributionCount: n })), weeks = [];
  for (let i = 0; i < all.length; i += 7) weeks.push({ contributionDays: all.slice(i, i + 7) });
  return { totalContributions: days.reduce((a, b) => a + b, 0), weeks };
}
export const repo = (owner, name, commits, more = {}) => ({ contributions: { totalCount: commits }, repository: { name, isPrivate: false, isFork: false, stargazerCount: 0, owner: { login: owner }, primaryLanguage: { name: 'Rust' }, ...more } });

/** people: {login: {days, repos, history: {"owner/name": [[oid, date], ...]}, ...}} */
export function github(people, { year = 2026, status = 200 } = {}) {
  const calls = [];
  const reply = (body, code = status) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json' } });
  const fetch = async (url, init) => {
    const { query, variables: v } = JSON.parse(init.body);
    calls.push({ url, query, variables: v, headers: init.headers });
    if (status !== 200) return reply({ message: 'no' });
    if (query.startsWith('query Year')) {
      const p = people[v.login.toLowerCase()];
      if (!p) return reply({ data: { repositoryOwner: null, user: null }, errors: [{ type: 'NOT_FOUND' }] });
      if (p.org) return reply({ data: { repositoryOwner: { __typename: 'Organization', login: v.login }, user: null }, errors: [{ type: 'NOT_FOUND' }] });
      return reply({ data: { repositoryOwner: { __typename: 'User', login: p.login }, user: {
        id: `id-${p.login}`, login: p.login, repositories: { nodes: (p.made ?? []).map((createdAt) => ({ createdAt })) },
        contributionsCollection: { restrictedContributionsCount: p.private ?? 0, totalPullRequestContributions: p.pulls ?? 0, totalIssueContributions: p.issues ?? 0, totalPullRequestReviewContributions: p.reviews ?? 0, contributionCalendar: calendar(year, p.days), commitContributionsByRepository: p.repos ?? [] },
      } } });
    }
    const p = Object.values(people).find((x) => `id-${x.login}` === v.id), data = {};
    for (let i = 0; `o${i}` in v; i++) {
      const list = p.history?.[`${v[`o${i}`]}/${v[`n${i}`]}`], from = Number(v[`c${i}`] ?? 0);
      data[`r${i}`] = list ? { isPrivate: false, defaultBranchRef: { target: { history: { pageInfo: { hasNextPage: from + 100 < list.length, endCursor: String(from + 100) }, nodes: list.slice(from, from + 100).map(([oid, date]) => ({ oid, author: { date } })) } } } } : null;
    }
    return reply({ data });
  };
  return { fetch, calls };
}
