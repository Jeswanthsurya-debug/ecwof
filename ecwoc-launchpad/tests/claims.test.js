import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequestGet } from '../functions/api/claims.js';

const req = (b) => new Request('http://x/api/claims', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) });
const db = () => { const rows = []; return { rows, prepare: () => ({ bind: (...a) => ({ run: async () => rows.push(a) }), first: async () => ({ n: rows.length }) }) }; };

test('validates input', async () => {
  assert.equal((await onRequestPost({ request: req('nope'), env: {} })).status, 400);
  assert.equal((await onRequestPost({ request: req({ project: 'p' }), env: {} })).status, 400);
  assert.equal((await onRequestPost({ request: req({ project: 'p', issue: 'i', email: 'bad' }), env: { DB: db() } })).status, 400);
  assert.equal((await onRequestPost({ request: req({ project: 'p', issue: 'i' }), env: {} })).status, 503);
});

test('stores a claim and counts it', async () => {
  const d = db();
  const r = await onRequestPost({ request: req({ project: 'Atlas', issue: 'Fix nav' }), env: { DB: d } });
  assert.deepEqual(await r.json(), { ok: true, emailed: false });
  assert.equal(d.rows.length, 1);
  assert.equal((await (await onRequestGet({ env: { DB: d } })).json()).count, 1);
});

test('sends the plan by email through Resend when a key is set', async () => {
  const d = db(); const calls = [];
  const real = globalThis.fetch; globalThis.fetch = async (u, o) => { calls.push([u, JSON.parse(o.body)]); return new Response('{}', { status: 200 }); };
  try {
    const r = await onRequestPost({ request: req({ project: 'Atlas', issue: 'Fix nav', email: 'a@b.co' }), env: { DB: d, RESEND_API_KEY: 'k' } });
    assert.equal((await r.json()).emailed, true);
    assert.equal(calls[0][0], 'https://api.resend.com/emails');
    assert.deepEqual(calls[0][1].to, ['a@b.co']);
  } finally { globalThis.fetch = real; }
});
