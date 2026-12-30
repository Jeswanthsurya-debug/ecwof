import { test } from 'node:test';
import assert from 'node:assert/strict';
import score from '../api/score.js';
import claims from '../api/claims.js';

const res = () => { const r = { code: 0, body: null, headers: {} }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.setHeader = (k, v) => { r.headers[k] = v; }; return r; };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
const withFetch = async (impl, fn) => { const real = globalThis.fetch; globalThis.fetch = impl; try { await fn(); } finally { globalThis.fetch = real; } };

test('score: bad repo is 400, missing repo is 404, rate limit is 502', async () => {
  let r = res(); await score({ query: { repo: 'nonsense' } }, r); assert.equal(r.code, 400);
  r = res(); await withFetch(async () => json({}, 404), () => score({ query: { repo: 'o/r' } }, r)); assert.equal(r.code, 404);
  r = res(); await withFetch(async (u) => (u.endsWith('/repos/o/r') ? json({ html_url: 'u' }) : json({}, 403)), () => score({ query: { repo: 'o/r' } }, r)); assert.equal(r.code, 502);
});

test('score: friendly repo returns ticks and a score', async () => {
  const routes = { '/repos/o/r': { html_url: 'u', stargazers_count: 1 }, '/repos/o/r/contents': [{ name: 'README.md' }, { name: 'CONTRIBUTING.md' }] };
  const f = async (url) => { const p = url.replace('https://api.github.com', ''); for (const [k, v] of Object.entries(routes)) if (p === k) return json(v); return json({}, 404); };
  const r = res(); await withFetch(f, () => score({ query: { repo: 'https://github.com/o/r' } }, r));
  assert.equal(r.code, 200); assert.deepEqual(r.body.ticks.slice(0, 2), [1, 1]);
});

test('claims: validates, then succeeds without a database', async () => {
  let r = res(); await claims({ method: 'POST', body: {} }, r); assert.equal(r.code, 400);
  r = res(); await claims({ method: 'POST', body: { project: 'p', issue: 'i', email: 'bad' } }, r); assert.equal(r.code, 400);
  r = res(); await claims({ method: 'POST', body: { project: 'p', issue: 'i' } }, r); assert.deepEqual(r.body, { ok: true, emailed: false });
});
