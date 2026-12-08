---
description: Whole-platform INKJET health audit — toolchain, deps, architecture drift, docs vs code, staging safety
---
Produce an audit of the INKJET monorepo. Read-only unless the user approves fixes.

1. **Toolchain**: `node -v` (needs 26), `pnpm -v` (10.18.0) and `where pnpm` (a stale pnpm under a winget Node 24 install shadows the npm-global one — flag it), `docker info`, `psql --version`, `npx wrangler --version` (from apps/api), `vercel --version`, `gh auth status`, `cargo --version`, `eas --version`.
2. **Dependencies**: `pnpm install --frozen-lockfile`; `pnpm outdated -r` (summarise majors); `pnpm audit --prod`; duplicate React versions across apps (web 19.2 vs mobile 19.3 is intentional for RN — verify still aligned with Expo SDK).
3. **Checks**: run `/inkjet-test` steps 2–5 and summarise.
4. **Architecture drift**: compare `CLAUDE.md`, `docs/ZERO-COST-ARCHITECTURE.md` and `docs/PROJECT-ARCHITECTURE.md` against code — wrangler bindings vs `cf-entry.ts`, migrations list vs journal, env vars in `env.ts` vs `.env.example` and `docs/ENVIRONMENT-VARIABLES.md`.
5. **Open blockers**: read `docs/KNOWN-ISSUES-AND-BLOCKERS.md`, `docs/OUTSTANDING-DECISIONS.md`, the latest `docs/PROMPT-*-REPORT.md`; report which are still true in code.
6. **Staging safety**: confirm no AWS/live Stripe/live Xero config was enabled, `workers_dev = true`, worker name unchanged, `.env*` untracked.
Output: scorecard (green/amber/red per area), top 10 actions, and anything needing owner approval.
