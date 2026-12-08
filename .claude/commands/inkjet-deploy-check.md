---
description: Staging release-readiness check for Worker API + Vercel web — verifies everything, deploys nothing
---
Determine whether the current branch could be deployed to the **existing zero-cost staging** (Worker `inkjetprint-api-staging`, Vercel project `web`). Do NOT deploy, push, set secrets, or touch DNS.

1. Clean tree? `git status`; branch name and diff vs `cursor/master-architecture-prompt-00`.
2. `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test` — all green.
3. `pnpm --filter @ijp/api cf:check` — bundle builds, size under 3 MB gzip, bindings unchanged vs `wrangler.toml` on the base branch (no new KV/R2/Queue resources that would need creating).
4. `pnpm --filter @ijp/web build` (mirrors `apps/web/vercel.json`: frozen root install + filtered build).
5. Migrations: list any new files in `packages/db/drizzle/` since base; review each for destructive SQL; state that they must be applied to Neon staging manually by the owner, in order, before the Worker goes out.
6. Env/secrets: diff `env.ts` / `cf-entry.ts` vs base — list any NEW secret the owner must `wrangler secret put` or add to Vercel, by name only.
7. Integrations still safe: Stripe test-mode guard, Xero DEMO, Resend sandbox sender, `APP_ENV=staging`, `workers_dev = true`.
8. CORS/auth: `TRUSTED_ORIGINS` in wrangler.toml covers the Vercel aliases being used.
Output a GO / NO-GO table with blockers, plus the exact commands the OWNER would run (e.g. `cd apps/api; npx wrangler deploy`) — for them to run, not you.
