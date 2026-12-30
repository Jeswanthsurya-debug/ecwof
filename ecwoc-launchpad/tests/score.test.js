import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRepo, scoreRepo, model } from '../functions/_lib/score.js';

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
function fakeGitHub(routes) {
  return async (url) => {
    const p = url.replace('https://api.github.com', '');
    for (const [k, v] of Object.entries(routes)) if (p === k || p.startsWith(k + '?')) return json(v);
    return json({ message: 'Not Found' }, 404);
  };
}

test('parseRepo accepts urls and owner/repo', () => {
  assert.deepEqual(parseRepo('https://github.com/a/b'), { owner: 'a', repo: 'b' });
  assert.deepEqual(parseRepo('a/b.js'), { owner: 'a', repo: 'b.js' });
  assert.equal(parseRepo('nonsense'), null);
});

test('model matches the front-end formula', () => {
  assert.deepEqual(model([1, 1, 1, 1, 1, 1]), [95, 95, 95, 95]);
  assert.deepEqual(model([0, 0, 0, 0, 0, 0]), [40, 40, 40, 40]);
});

test('friendly repo scores high', async () => {
  const f = fakeGitHub({
    '/repos/o/r': { html_url: 'https://github.com/o/r', stargazers_count: 5, language: 'JS', description: 'd' },
    '/repos/o/r/contents': [{ name: 'README.md' }, { name: 'CONTRIBUTING.md' }, { name: 'CODE_OF_CONDUCT.md' }],
    '/repos/o/r/contents/.github/workflows': [{ name: 'ci.yml' }],
    '/repos/o/r/issues': [{ number: 1, comments: 2, created_at: '2026-01-01T00:00:00Z' }],
    '/repos/o/r/issues/1/comments': [{ created_at: '2026-01-01T02:00:00Z' }],
  });
  // good first issue list shares the /issues path, so it returns the same item (an issue, not a PR)
  const out = await scoreRepo('o', 'r', { fetchImpl: f });
  assert.deepEqual(out.ticks, [1, 1, 1, 1, 1, 1]);
  assert.equal(out.score, 95);
  assert.equal(out.medianReplyHours, 2);
});

test('bare repo scores low and 404 is reported', async () => {
  const f = fakeGitHub({ '/repos/o/r': { html_url: 'u', stargazers_count: 0 } });
  const out = await scoreRepo('o', 'r', { fetchImpl: f });
  assert.deepEqual(out.ticks, [0, 0, 0, 0, 0, 0]);
  assert.equal(out.score, 40);
  assert.deepEqual(await scoreRepo('x', 'y', { fetchImpl: fakeGitHub({}) }), { error: 'not_found' });
});

test('a rate limit is an error, not a low score', async () => {
  const f = async (url) => (url.endsWith('/repos/o/r') ? json({ html_url: 'u' }) : json({ message: 'rate limit' }, 403));
  const out = await scoreRepo('o', 'r', { fetchImpl: f });
  assert.deepEqual(out, { error: 'github_error', status: 403 });
});
