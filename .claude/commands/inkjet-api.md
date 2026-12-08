---
description: Work on or review the Hono API — routes, validation, auth, Node vs Workers compatibility
argument-hint: "<route, feature or file to work on / review>"
---
Task: $ARGUMENTS

Context to load first: `apps/api/src/app.ts` (route mounting + CORS), the relevant `apps/api/src/routes/*.ts`, `apps/api/src/lib/context.ts` (actor/roles), `apps/api/src/env.ts`, and the matching contract in `packages/api-client/src` and `packages/shared/src`.

When adding or changing an endpoint:
1. Validate every body/query/param with `zValidator` + zod 4. Never trust client-sent role, user id or business id — derive from the actor and check membership.
2. Prices only via `services/pricing.ts` / `POST /v1/prices`. Never add a price field to catalogue, share, showcase or push payloads.
3. Errors: throw `HTTPException` with a user-safe message; log details server-side.
4. Business rules go in `packages/shared` with a node:test; HTTP shape goes in `packages/api-client`. Update `docs/SHARED-DATA-CONTRACTS.md` if the contract changed.
5. Workers compatibility: no new top-level import of `pg`, `ioredis`, `bullmq`, `nodemailer`, `@hono/node-server`, `fs`, `net`. Use lazy imports behind `DB_DRIVER`/`QUEUE_BACKEND`, or add a shim in `src/shims/` + `[alias]` in `wrangler.toml`. Neon HTTP has no interactive transactions — use `lib/db-tx.ts`.
6. New env var → `env.ts`, `cf-entry.ts` (`CfEnv` + `applyEnv`), `.env.example`, `infra/zero-cost/env.zero-cost.example`, `docs/ENVIRONMENT-VARIABLES.md`.
7. Add/extend tests in `apps/api/test/` (permissions, price-privacy, security-pack patterns).

Verify: `pnpm --filter @ijp/api typecheck`, `pnpm --filter @ijp/api test`, `pnpm --filter @ijp/api cf:check`. To exercise it live, run `pnpm dev:api` locally (needs `pnpm db:up`) — never against staging without approval.
