---
description: Run every INKJET check (typecheck, unit/contract tests, web tests, Worker dry-run, web build) and summarise
argument-hint: "[api|web|mobile|desktop|shared|protocol|db] (optional: limit to one workspace)"
---
Run the INKJET verification suite from the repo root. If `$ARGUMENTS` names a workspace, run only that workspace's steps (`pnpm --filter @ijp/<name> typecheck` / `test`), plus `cf:check` for api and `build` for web.

Full suite, in order (run long steps in the background; never stop at the first failure — collect all):
1. `pnpm install --frozen-lockfile` (must not modify the lockfile)
2. `pnpm typecheck` (Turbo, 8 tasks)
3. `pnpm test` (node:test via tsx — shared, protocol, desktop, mobile, api, web). Note skipped counts: api live-HTTP cases skip unless `IJP_API_BASE_URL` is set.
4. `pnpm --filter @ijp/api cf:check` — `wrangler deploy --dry-run`; report the gzip size (free plan limit 3 MB) and confirm no upload happened.
5. `pnpm --filter @ijp/web build`
6. Optional, only if Docker is running and the user agrees: `pnpm db:up`, then run the live API tests with `IJP_API_BASE_URL=http://127.0.0.1:8787` against a locally started API.

There is no ESLint/Prettier/Playwright in this repo — say so rather than reporting them as passed.

Report a table: step | result | counts (pass/fail/skip) | duration. For each failure: file:line, the error, and whether it pre-exists (check with `git stash`-free reasoning: compare against `git diff` — do not stash the user's work). Do not change application code to make tests pass; propose fixes and ask.
