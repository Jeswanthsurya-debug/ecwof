// Vercel serverless function: GET /api/score?repo=owner/name
import { parseRepo, scoreRepo } from '../functions/_lib/score.js';

export default async function handler(req, res) {
  const p = parseRepo(req.query && req.query.repo);
  if (!p) return res.status(400).json({ error: 'bad_repo' });
  try {
    const out = await scoreRepo(p.owner, p.repo, { token: process.env.GITHUB_TOKEN });
    if (out.error) return res.status(out.error === 'not_found' ? 404 : 502).json(out);
    res.setHeader('cache-control', 'public, s-maxage=300');
    return res.status(200).json(out);
  } catch {
    return res.status(502).json({ error: 'github_error' });
  }
}
