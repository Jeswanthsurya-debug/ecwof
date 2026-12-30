# Next steps

## 1. Login with Clerk (not wired yet)
Add Clerk's browser SDK to `public/index.html`, then verify the session token in `functions/api/claims.js` with `@clerk/backend` (`verifyToken`) using `CLERK_SECRET_KEY`. Store `user_id` on each claim. Keep keys in Cloudflare secrets.

## 2. Shared project list
Add a `projects` table (see `migrations/`), a `/api/projects` endpoint, and load the grid from it instead of the built-in sample array.

## 3. Better scoring
Cache scores in D1 for an hour, and add PR merge rate for a stronger signal.

## Prompt for Claude Code
"Read README.md and docs/NEXT_STEPS.md. Add Clerk login following step 1, keep all tests passing, add tests for the new code, and do not hardcode any keys."
