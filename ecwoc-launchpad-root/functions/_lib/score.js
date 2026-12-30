// Scores how welcoming a GitHub repo is to newcomers, using the public GitHub API.
const GH = 'https://api.github.com';

export function parseRepo(input) {
  const m = String(input || '').trim().match(/^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  return m ? { owner: m[1], repo: m[2] } : null;
}

async function gh(path, token, f) {
  const r = await f(GH + path, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'ecwoc-launchpad', ...(token ? { authorization: 'Bearer ' + token } : {}) },
  });
  if (r.status === 404) return { status: 404 };
  if (!r.ok) return { status: r.status, error: true };
  return { status: 200, data: await r.json() };
}

// Same formula as the front-end checklist: [reply speed, docs, good first issues, kindness]
export function model(t) {
  const [readme, contributing, gfi, coc, replies, tests] = t;
  return [
    Math.round(40 + 55 * replies),
    Math.round(40 + 30 * readme + 25 * contributing),
    Math.round(40 + 55 * gfi),
    Math.round(40 + 30 * coc + 25 * tests),
  ];
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

export async function scoreRepo(owner, repo, { token, fetchImpl = fetch } = {}) {
  const base = `/repos/${owner}/${repo}`;
  const f = fetchImpl;
  const info = await gh(base, token, f);
  if (info.status === 404) return { error: 'not_found' };
  if (info.error) return { error: 'github_error', status: info.status };
  const [root, dotgh, docs, wf, gfi, issues] = await Promise.all([
    gh(base + '/contents', token, f), gh(base + '/contents/.github', token, f), gh(base + '/contents/docs', token, f),
    gh(base + '/contents/.github/workflows', token, f),
    gh(base + '/issues?labels=' + encodeURIComponent('good first issue') + '&state=open&per_page=5', token, f),
    gh(base + '/issues?state=all&per_page=15&sort=created&direction=desc', token, f),
  ]);
  // A rate limit or outage must never be scored as a bad repo: fail loudly instead.
  const failed = [root, dotgh, docs, wf, gfi, issues].find((r) => r.error && (r.status === 403 || r.status === 429 || r.status >= 500));
  if (failed) return { error: 'github_error', status: failed.status };
  const names = [root, dotgh, docs].flatMap((l) => (Array.isArray(l.data) ? l.data.map((x) => String(x.name).toLowerCase()) : []));
  const has = (p) => names.some((n) => n.startsWith(p));
  const readme = has('readme'), contributing = has('contributing');
  const coc = has('code_of_conduct') || has('code-of-conduct');
  const tests = (Array.isArray(wf.data) && wf.data.length > 0) || ['test', 'tests', '__tests__', 'spec'].some((n) => names.includes(n));
  const gfiCount = Array.isArray(gfi.data) ? gfi.data.filter((i) => !i.pull_request).length : 0;
  // median hours to the first comment on up to 5 recent issues that have comments
  const recent = (Array.isArray(issues.data) ? issues.data : []).filter((i) => !i.pull_request && i.comments > 0).slice(0, 5);
  const hours = [];
  for (const i of recent) {
    const c = await gh(`${base}/issues/${i.number}/comments?per_page=1`, token, f);
    if (Array.isArray(c.data) && c.data[0]) hours.push((new Date(c.data[0].created_at) - new Date(i.created_at)) / 36e5);
  }
  const med = median(hours);
  const replies = med !== null && med <= 24;
  const ticks = [readme, contributing, gfiCount > 0, coc, replies, tests].map((b) => (b ? 1 : 0));
  const metrics = model(ticks);
  const d = info.data;
  return {
    repo: `${owner}/${repo}`, url: d.html_url, description: d.description || '', language: d.language || '', stars: d.stargazers_count,
    ticks, metrics, score: Math.round(metrics.reduce((a, b) => a + b, 0) / 4), medianReplyHours: med === null ? null : Math.round(med * 10) / 10,
    evidence: [
      readme ? 'README found' : 'no README', contributing ? 'CONTRIBUTING found' : 'no CONTRIBUTING guide',
      gfiCount ? `${gfiCount}${gfiCount >= 5 ? '+' : ''} open good first issue(s)` : 'no open good first issues',
      coc ? 'code of conduct found' : 'no code of conduct', med === null ? 'not enough issue replies to measure' : `median first reply ${Math.round(med * 10) / 10}h`,
      tests ? 'CI or tests found' : 'no CI or tests found',
    ],
  };
}
