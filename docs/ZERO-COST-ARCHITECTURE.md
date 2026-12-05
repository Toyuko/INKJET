# Zero-cost architecture (PROMPT 20)

## Decision

INKJETPRINT initial staging will **not** use AWS. Target recurring infra cost: **AUD $0**.

## Final recommended architecture

```mermaid
flowchart LR
  Web[Vercel_Pro_web] -->|rewrite_/v1| API[CF_Workers_Hono]
  API --> Neon[(Neon_Postgres_free)]
  API --> R2[(Cloudflare_R2)]
  API --> Q[CF_Queues]
  Q --> Cons[CF_Queue_consumers]
  Cons --> Neon
  Cons --> R2
  API --> KV[CF_KV_rate_limits]
```

| Layer | Choice | Reuse |
| --- | --- | --- |
| Web | Keep Vercel (`inkjetprint.vercel.app`, noindex) | `apps/web` unchanged hosting |
| API | Hono on Cloudflare Workers | `apps/api` + `cf-entry.ts` |
| DB | Neon free + Drizzle | migrations 0000–0002; `createNeonHttpDb` |
| Storage | R2 via S3 SDK | `lib/storage.ts` |
| Jobs | CF Queues adapter | `lib/jobs.ts` + `queue-cloudflare.ts`; BullMQ retained |
| Auth | Better Auth | Needs Workers + Neon verification |

## Compatibility audit summary

| Area | Compatible? | Notes |
| --- | --- | --- |
| Hono `app.fetch` | Yes | Export from `cf-entry.ts` |
| `@hono/node-server` | N/A on CF | Local only |
| `pg` Pool | No on Workers | Use `neon-http` / `DB_DRIVER` |
| BullMQ / ioredis | No on Workers | Abstraction + CF Queues |
| `@aws-sdk/client-s3` | Yes w/ R2 endpoint | Existing signed URLs |
| `nodemailer` | **Blocked** on Workers | Needs HTTP email (Resend free) or keep Node worker |
| `pdf-lib` / `Buffer` / `node:crypto` | Partial | Needs `nodejs_compat`; verify bundle size |
| Better Auth + Expo | Unverified on Workers | Must test after Neon bind |
| Desktop / mobile | Unchanged | Point `EXPO_PUBLIC_API_URL` later |
| packages/auth, integrations, config | **Missing** | Not in monorepo — logic lives in `apps/api` |

## Free-tier limits (order-of-magnitude — verify on vendor dashboards)

| Service | Typical free allowance | Risk |
| --- | --- | --- |
| Cloudflare Workers | 100k req/day class | Heavy admin/console traffic |
| Cloudflare Queues | Limited ops/day | Burst webhooks |
| Cloudflare R2 | 10 GB-class storage / ops caps | Large firmware binaries |
| Cloudflare KV | Read-heavy free tier | Rate-limit keys |
| Neon free | Compute suspends when idle; storage cap | Cold starts; not for heavy BI |
| Vercel Pro | Already paid team plan (existing) | Not Hobby — commercial OK |

Idle Neon suspend is acceptable for staging; first request may be slow.

## Features that cannot claim AUD $0 without care

| Feature | Limitation |
| --- | --- |
| Always-on Redis/BullMQ | Not free on CF — use Queues or keep local |
| SMTP via nodemailer | Not on Workers — BLOCKED until HTTP mail |
| Custom domain for API | Domain purchase forbidden this phase — use `workers.dev` |
| Live Stripe/Xero | Forbidden — DEMO/test only |
| Unlimited firmware CDN | R2 free egress/ops can exhaust |

## Environment variables

See `infra/zero-cost/env.zero-cost.example`.

## PROMPT 21 activation (5 Dec 2026)

**Stopped at Phase 1.** Wrangler and Neon CLI are installed but not authenticated. Exact login commands: `docs/PROMPT-21-ZERO-COST-ACTIVATION-REPORT.md`. No Workers / R2 / Queues / Neon resources created.
