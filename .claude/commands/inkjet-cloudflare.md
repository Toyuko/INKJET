---
description: Validate the Cloudflare Worker (bindings, bundle, Node shims, queues, R2, KV) without deploying
argument-hint: "[check | dev | <question>]"
---
Task: $ARGUMENTS (default: check)

Files: `apps/api/wrangler.toml`, `apps/api/src/cf-entry.ts`, `apps/api/src/lib/queue-cloudflare.ts`, `apps/api/src/lib/r2-media.ts`, `apps/api/src/shims/*`.

**check**
1. `pnpm --filter @ijp/api cf:check` (dry run, no auth/upload). Report bundle size vs 3 MB free-plan gzip limit.
2. Cross-check bindings: every `QUEUE_*`, `RATE_LIMIT_KV`, `MEDIA_BUCKET` in `wrangler.toml` must appear in `CfEnv` and `bindCloudflareQueueEnv`; every queue in `lib/jobs.ts` `QUEUES` must map to a producer. List queues with no consumer (currently rewards/push/console/schedule are ack-only in `handleQueue`).
3. Cross-check env: every var read in `env.ts` that staging needs is either a `[vars]` entry or listed as a secret in the wrangler.toml comment and copied in `applyEnv`.
4. Grep `apps/api/src` for Node-only imports reachable from `app.ts` that are not aliased (`fs`, `net`, `tls`, `child_process`, `pg`, `ioredis`, `bullmq`, `nodemailer`).
5. `compatibility_date` / `nodejs_compat` still present.

**dev**: `pnpm --filter @ijp/api cf:dev` runs locally with Miniflare (local KV/R2/Queues simulators). It needs a `apps/api/.dev.vars` file the USER creates (DATABASE_URL pointing to a non-production DB, BETTER_AUTH_SECRET, etc.) — never create it with real values yourself.

Never run `wrangler deploy` (without --dry-run), `wrangler secret`, `wrangler queues/kv/r2 create`, `wrangler login`, or anything that changes the account. Those are user actions.
