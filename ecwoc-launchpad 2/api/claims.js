// Vercel serverless function: POST /api/claims  (emails the plan through Resend; no database on Vercel)
const STEPS = ['Fork the repo and run the setup', 'Claim the issue with a friendly comment', 'Open a draft pull request early', 'Respond to review and merge'];

export default async function handler(req, res) {
  if (req.method === 'GET') return res.status(200).json({ count: 0, db: false });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const b = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const project = String(b.project || '').slice(0, 100), issue = String(b.issue || '').slice(0, 200), email = String(b.email || '').trim().slice(0, 200);
  if (!project || !issue) return res.status(400).json({ error: 'missing_fields' });
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'bad_email' });
  let emailed = false;
  if (email && process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM || 'ECWoC Launchpad <onboarding@resend.dev>', to: [email], subject: `Your first PR plan for ${project}`,
        text: `You claimed: ${issue}\nProject: ${project}\n\nYour 4-step plan:\n${STEPS.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nGood luck with your first pull request.` }),
    });
    emailed = r.ok;
  }
  return res.status(200).json({ ok: true, emailed });
}
function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
