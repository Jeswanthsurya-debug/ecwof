import { parseRepo, scoreRepo } from '../_lib/score.js';
const J = (o, s = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': cache } });

export async function onRequestGet({ request, env }) {
  const p = parseRepo(new URL(request.url).searchParams.get('repo'));
  if (!p) return J({ error: 'bad_repo' }, 400);
  try {
    const out = await scoreRepo(p.owner, p.repo, { token: env.GITHUB_TOKEN });
    if (out.error) return J(out, out.error === 'not_found' ? 404 : 502);
    return J(out, 200, 'public, max-age=300');
  } catch {
    return J({ error: 'github_error' }, 502);
  }
}
