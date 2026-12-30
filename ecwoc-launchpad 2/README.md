# ECWoC Launchpad

Find your first open-source project. Launchpad ranks projects by how welcoming they are to newcomers, gives you a 4-step plan for your first pull request, and can score a real GitHub repo from the public GitHub API.

Built for **Elite Coders Winter of Code (ECWoC)**. Status: working prototype. The 9 listed projects are sample data.

## What works today
- Pick skills and time, and the project list re-ranks instantly.
- Open a project: meters, beginner issues, claim an issue, a 4-step PR plan with progress and confetti.
- **Score live from GitHub** (`/api/score`): checks for README, CONTRIBUTING, `good first issue` labels, code of conduct, CI or tests, and the median time to first reply on recent issues.
- Add your own project to the list (saved in your browser).
- Claims are stored in Cloudflare D1 (`/api/claims`), and the plan can be emailed with Resend.
- Demo mode (the "Play demo" button) for screen recordings.

## What is not built yet
- Login (Clerk). See `docs/NEXT_STEPS.md`.
- A shared, database-backed project list. Added projects live in the browser only.

## Quick start
```bash
git clone <your-repo-url> && cd ecwoc-launchpad
npm install
cp .dev.vars.example .dev.vars        # add GITHUB_TOKEN (recommended) and RESEND_API_KEY (optional)
npx wrangler d1 create ecwoc-launchpad # copy the database_id into wrangler.toml
npm run db:local
npm run dev                            # http://localhost:8788
npm test
```
Without `GITHUB_TOKEN`, GitHub allows only 60 requests per hour per IP, and one score uses about 10. Create a token with no scopes (public data only) and put it in `.dev.vars`.

## Deploy on Vercel (works today)
The repo is set up for Vercel. If your repo has this project inside a folder (for example `ecwoc-launchpad/`), set it in **Project Settings, Build and Deployment, Root Directory** to that folder. Framework: Other. Output directory: `public` (already set in `vercel.json`).
Add these in **Settings, Environment Variables**, then redeploy: `GITHUB_TOKEN` (recommended), `RESEND_API_KEY` (optional), `MAIL_FROM` (optional).
On Vercel, `/api/score` (live GitHub scoring) and `/api/claims` (email the plan) work. There is no database on Vercel, so the shared claim counter is off.

## Deploy (Cloudflare Pages, adds the D1 claim counter)
1. Push this repo to GitHub.
2. Cloudflare dashboard, Workers and Pages, Create, Pages, connect the repo. Build command: none. Output directory: `public`.
3. Settings, Bindings: add a D1 binding named `DB`. Run `npm run db:remote` once.
4. Settings, Variables and secrets: `GITHUB_TOKEN`, `RESEND_API_KEY`, `MAIL_FROM`.

Keys live in Cloudflare secrets or `.dev.vars` (git-ignored). Never put them in the front-end.

## How the score works
Each repo gets six yes/no checks, turned into four numbers (reply speed, docs, good first issues, kindness). The formula is in `functions/_lib/score.js` and mirrors the on-page checklist. It measures signals of a welcoming repo. It does not judge code quality.

## Contributing
Beginners are welcome. Read `CONTRIBUTING.md` and pick an issue labelled `good first issue`.

License: MIT
