const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const STEPS = ['Fork the repo and run the setup', 'Claim the issue with a friendly comment', 'Open a draft pull request early', 'Respond to review and merge'];

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return J({ error: 'bad_json' }, 400); }
  const project = String(b.project || '').slice(0, 100), issue = String(b.issue || '').slice(0, 200), email = String(b.email || '').trim().slice(0, 200);
  if (!project || !issue) return J({ error: 'missing_fields' }, 400);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: 'bad_email' }, 400);
  if (!env.DB) return J({ error: 'no_db' }, 503);
  await env.DB.prepare('INSERT INTO claims (project, issue, email, created_at) VALUES (?, ?, ?, ?)').bind(project, issue, email || null, new Date().toISOString()).run();
  let emailed = false;
  if (email && env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM || 'ECWoC Launchpad <onboarding@resend.dev>', to: [email], subject: `Your first PR plan for ${project}`,
        text: `You claimed: ${issue}\nProject: ${project}\n\nYour 4-step plan:\n${STEPS.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nGood luck with your first pull request.` }),
    });
    emailed = r.ok;
  }
  return J({ ok: true, emailed });
}

export async function onRequestGet({ env }) {
  if (!env.DB) return J({ count: 0, db: false });
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM claims').first();
  return J({ count: r ? r.n : 0, db: true });
}
