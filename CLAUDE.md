# INKJETPRINT (INKJET) — Claude Code project guide

Project rules here override the global `~/.claude/CLAUDE.md`. The controlling product spec is **App Plan v3.1**: `README.md` lists the 10 ground rules (prices never public, no card storage, warranty wording, etc.). Read them before you change any customer-facing behaviour.

## Monorepo map (pnpm 10.18 workspaces + Turbo, Node 26, `nodeLinker: hoisted`)

| Path | What | Stack | Checks |
|---|---|---|---|
| `apps/api` | REST API + jobs | Hono 4, Better Auth, Drizzle, zod 4, Stripe, Xero, pdf-lib | `typecheck`, `test` (node:test + tsx), `cf:check` |
| `apps/web` | Website + admin + agent portal | Next.js 16 App Router (`src/proxy.ts`, not middleware — it must live in `src/` next to `src/app`), React 19 | `typecheck`, `build`. Ad-hoc tests: `src/lib/*.test.ts` run via `pnpm --filter @ijp/web exec tsx <file>` |
| `apps/mobile` | iOS/Android | Expo SDK 58, RN 0.88, expo-router, EAS | `typecheck`, `test` |
| `apps/desktop` | Printer Console / Site Gateway | Tauri 2.13 (Rust) + React + Vite | `typecheck`, `test`, `cargo check` in `src-tauri` |
| `packages/db` | Schema, migrations, seed | Drizzle ORM + drizzle-kit, `pg` (Node) / `@neondatabase/serverless` (edge) | `typecheck` |
| `packages/shared` | Business rules (pricing order, warranty, roles, permissions matrix) | pure TS | `test` |
| `packages/protocol` | ANSER NexGen protocol v2.3.1 (frames, CRC16) | pure TS | `test` |
| `packages/api-client` | Typed client used by web/mobile/desktop | pure TS | `typecheck` |

There is **no ESLint, Prettier or Playwright** set up in this repo. Don't say lint or e2e passed. Propose adding them; don't install them without being asked.

## Runtime topology

**Local (Node):** `pnpm db:up` starts Docker: Postgres 16 on host **5433**, Valkey on 6379 (BullMQ), S3-compatible `pgsty/silo` on 9000/9001, Mailpit on 1025/8025. The API runs as `tsx src/index.ts` via `@hono/node-server`, and the worker as `src/workers/index.ts`. Defaults are `DB_DRIVER=node-postgres` and `QUEUE_BACKEND=bullmq`, with SMTP email to Mailpit.

**Staging (zero-cost):** this is the only cloud environment that exists.
- Web: Vercel project `web` → `https://inkjetprint.vercel.app` (noindex, `syd1`; `apps/web/vercel.json` installs from the root with `--frozen-lockfile`). Next rewrites `/v1/*` and `/api/auth/*` to `API_URL`, so auth cookies are first-party.
- API: Cloudflare Worker `inkjetprint-api-staging` (`apps/api/wrangler.toml`, entry `src/cf-entry.ts`, `nodejs_compat`) on `*.workers.dev`.
- DB: Neon free tier, accessed via the `neon-http` driver (`packages/db/src/neon.ts`). Use the **pooled** connection string.
- R2 bucket `ijp-inkjetprint-staging-media` (binding `MEDIA_BUCKET`). The Worker serves public `GET /media/catalogue/*`, and private files use S3-API signed URLs.
- Queues: 7 producers (`QUEUE_*`). Consumers exist only for xero, email and documents. rewards, push, console and schedule are ack-only stubs.
- KV `RATE_LIMIT_KV` handles rate limiting (replaces Redis `hit()` on the edge).
- Email goes through Resend over HTTP. The sender is `onboarding@resend.dev` until the domain is verified.

**Production does not exist.** `docs/PRODUCTION-DEPLOYMENT-RUNBOOK.md` is notes only. `main` is an initial-commit stub and is not the deploy branch. CI (`.github/workflows/ci.yml`) runs `typecheck` + `test` on `cursor/master-architecture-prompt-00` and `agent/**`.

## Node ↔ Workers compatibility (how it's solved — keep it this way)

- `wrangler.toml [alias]` maps `pg`, `ioredis`, `bullmq`, `nodemailer` and `@hono/node-server` to **shims** in `apps/api/src/shims/`. Never call these on the edge path.
- `apps/api/src/db.ts` is a lazy proxy that picks the driver from `DB_DRIVER`. `apps/api/src/lib/queue.ts` lazy-imports BullMQ and otherwise uses `queue-cloudflare.ts`. `env.ts` is a lazy zod-parsed proxy, and `cf-entry.ts` `applyEnv()` copies bindings into `process.env` and then calls `resetEnvCache()`.
- When adding a new env var or secret used on Workers, add it to **all** of: `env.ts` schema, `cf-entry.ts` `CfEnv` + `applyEnv` map, `.env.example`, `infra/zero-cost/env.zero-cost.example`, and the `wrangler.toml` comment/`[vars]`.
- Any new Node-only dependency in `apps/api` needs either a shim plus alias, or a lazy import behind a backend switch. Verify with `pnpm --filter @ijp/api cf:check`, which runs `wrangler deploy --dry-run` (no upload or auth). The bundle is about 1.1 MB gzipped, and the free-plan limit is 3 MB.
- neon-http has **no interactive transactions**. Use the `lib/db-tx.ts` helpers, not `db.transaction()` with dependent reads.

## API conventions

- Routes live in `apps/api/src/routes/*.ts` and mount in `app.ts`: `/v1/*` (after `loadActor`), `/v1/admin/*`, `/v1/gateway` (gateway token), `/integrations/*` (webhooks verify their own signatures), `/api/auth/*` (Better Auth), `/health`.
- Validate input with `@hono/zod-validator` and zod 4. Business rules belong in `packages/shared` with tests, and the HTTP contract in `packages/api-client`. Update `docs/SHARED-DATA-CONTRACTS.md` / `docs/API-INTEGRATION-STANDARDS.md` when a contract changes.
- Authorization: the actor and role come from the session (`lib/context.ts`). Never trust a client-sent role or business id without checking membership. `REQUIRE_STAFF_2FA` gates `/v1/admin`.
- Prices come only from `services/pricing.ts` via `POST /v1/prices`. `apps/api/test/price-privacy.test.ts` and `security-pack.test.ts` enforce this, and must keep passing.
- CORS and Better Auth `trustedOrigins` both read `WEB_URL` + `TRUSTED_ORIGINS`. Tauri origins are hard-coded.

## Auth

Better Auth (`apps/api/src/auth.ts`) uses the drizzle adapter, email+password with **required email verification**, the bearer plugin (desktop reads the `set-auth-token` header), twoFactor, and expo. The web `src/proxy.ts` only checks for a cookie as a UX gate (the real check is in the API), and forwards the visitor IP to the API with `EDGE_PROXY_SECRET` for per-visitor rate limits. Verification links point to `${WEB_URL}/verify-email`.

## Database

- Schema is in `packages/db/src/schema/*.ts` (about 80 tables, `casing: "snake_case"`). Migrations `0000`–`0004` are in `packages/db/drizzle/`.
- Change the schema, then run `pnpm db:generate`, then **review the SQL**. Migrations must be additive: no `DROP`/`TRUNCATE`/destructive `ALTER` without written owner approval.
- `pnpm db:migrate` only against the local Docker DB (`localhost:5433`). **Never** run migrate, seed, `drizzle-kit push` or `studio` against Neon staging unless the user explicitly says so in chat for that run.
- `drizzle.config.ts` falls back to port **5432** if `DATABASE_URL` is unset, so always set `DATABASE_URL` explicitly.

## Integrations

- **Stripe**: test mode only (`sk_test_`/`pk_test_`). `services/stripe.ts` blocks live keys outside production. Only PaymentMethod IDs are stored, never card data.
- **Xero**: DEMO company only, OAuth2 tokens stored in `xero_tokens`, and jobs go through the `xero` queue.
- **Resend** on Workers, SMTP and Mailpit locally (`services/email/providers`).
- Other integrations: ABR (ABN lookup), YouTube Data API, Expo push.

## Secrets and env files

- `.env`, `.env.local` and `.env.neon.staging` exist locally and contain real values. **Do not read, print or edit them.** Reference vars by name only. Templates: `.env.example` (local), `infra/zero-cost/env.zero-cost.example` (staging), and `docs/ENVIRONMENT-VARIABLES.md` (full matrix).
- Worker secrets are managed with `wrangler secret put` (user-run). Vercel env is managed in the Vercel dashboard / `vercel env` (user-run).

## Hard safety boundaries (staging is zero-cost — keep it that way)

Never do any of these without explicit approval in chat for that exact action: `wrangler deploy` (except `--dry-run`), `wrangler secret`, creating any CF resource (queues/KV/R2), `vercel --prod`/`vercel deploy`/`vercel env`, migrations against Neon, DNS changes, any AWS resource (the `infra/aws-staging` pack is **parked**), live Stripe/Xero, paid plan upgrades, `git push`, merges to `main`, or EAS builds.

## Definition of done for a change

1. `pnpm typecheck`
2. `pnpm test`
3. API change → `pnpm --filter @ijp/api cf:check`
4. Web change → `pnpm --filter @ijp/web build`
5. Schema change → generated SQL reviewed, additive only

Report failures honestly, separating pre-existing failures from ones you introduced. Project commands: `/inkjet-audit`, `/inkjet-test`, `/inkjet-api`, `/inkjet-database`, `/inkjet-cloudflare`, `/inkjet-performance`, `/inkjet-security`, `/inkjet-deploy-check`.

## Docs worth reading for context

`docs/PROJECT-ARCHITECTURE.md`, `docs/ZERO-COST-ARCHITECTURE.md`, `docs/DEVELOPMENT-ENVIRONMENT.md`, `docs/KNOWN-ISSUES-AND-BLOCKERS.md`, `docs/OUTSTANDING-DECISIONS.md` (don't silently decide these), `docs/MASTER-IMPLEMENTATION-TRACKER.md`.
