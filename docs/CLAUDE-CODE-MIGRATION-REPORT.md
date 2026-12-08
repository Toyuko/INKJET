# Claude Code migration report (8 Dec 2026)

Branch: `cursor/mobile-client-demo-ready`. Nothing was committed, pushed or deployed, and no cloud resource was touched.

## What changed

| File | Change |
|---|---|
| `CLAUDE.md` | New project guide covering architecture, Node↔Workers rules, API, auth, DB, integrations, secrets, safety boundaries, and the definition of done |
| `.claude/commands/inkjet-*.md` | 8 slash commands: audit, test, api, database, cloudflare, performance, security, deploy-check |
| `.claude/settings.json` | Allows the read-only checks. Asks before deploy, secret, resource-create, migrate, seed, push, AWS and EAS commands. Denies reading `.env*`, `.dev.vars` and mobile credentials |
| `apps/api/package.json` | devDeps `wrangler@^4.171`, `@cloudflare/workers-types`. Scripts `cf:check` (dry-run bundle) and `cf:dev` |
| `apps/web/package.json` | `test` script that runs the 5 existing `src/lib/*.test.ts` files (previously never run by `pnpm test` or CI) |
| `.env.example` | Added the missing documented vars: `DB_DRIVER`, `DB_POOL_MAX`, `PORT`, `QUEUE_BACKEND`, `R2_*`, `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_VERIFY_EXPIRES_HOURS`, and the mobile Stripe/EAS keys |
| `apps/api/.dev.vars.example` | Template for `wrangler dev` |
| `docs/ENVIRONMENT-VARIABLES.md` | Full matrix: local vs Worker var vs Worker secret vs Vercel |
| `.gitignore` | Added `.wrangler/`, `.dev.vars`, `.claude/settings.local.json` |
| `pnpm-lock.yaml` | Updated for the wrangler additions only |

## Verification

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | Pass |
| `pnpm typecheck` | 8/8 pass |
| `pnpm test` | 135 tests, 0 fail, 9 skipped (live-HTTP API cases need `IJP_API_BASE_URL` and a running API) |
| `pnpm --filter @ijp/web build` | Pass |
| `pnpm --filter @ijp/api cf:check` | Bundle 5.8 MB raw / 1.1 MB gzip, under the 3 MB free limit. All 10 bindings resolve |
| `drizzle-kit check` | Migrations 0000–0004 consistent, no DROP/TRUNCATE |
| ESLint / Prettier / Playwright | **Not configured in the repo**, so not run |
| Live migrate on Docker, R2 round-trip, `cargo check` | Not run: Docker Desktop was not running, R2 needs owner credentials, and the Rust check was out of scope |

## Known issues

1. **Two pnpm installs on PATH.** The first is bundled with a winget Node **24** LTS, so pnpm's engine check warns `wanted node >=26`. Scripts still run on Node 26. The npm-global pnpm (`%APPDATA%\npm`) is **broken** (missing `pnpm.cjs`). Fix it with `corepack enable` and `corepack prepare pnpm@10.18.0 --activate`, then remove the winget Node 24 package.
2. Docker Desktop was not running, so local Postgres/Valkey/silo/Mailpit could not be exercised.
3. Wrangler, Vercel, gh and Neon are unauthenticated in this shell. That is fine for local work, but the owner must log in for remote actions.
4. `wrangler dev` with `DB_DRIVER=neon-http` needs a real Neon endpoint (a dev branch), not local Docker Postgres.
5. CI only triggers on `cursor/master-architecture-prompt-00` and `agent/**`, not on the current branch.
6. Queues rewards/push/console/schedule are producer-only (ack stubs), which is pre-existing.
