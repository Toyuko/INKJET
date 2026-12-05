# PROMPT 20 — Zero-cost infrastructure migration

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00`  
**Business decision:** No AWS for initial staging. Target **AUD $0**/month infra.

## Phases completed

| Phase | Status |
| --- | --- |
| A Compatibility audit + proposed architecture | **Done** |
| B Cloudflare Workers config | **Prepared** (`wrangler.toml`, `cf-entry.ts`) — not deployed |
| C Neon driver + migrations path | **Prepared** (`createNeonHttpDb` / `DB_DRIVER`) — no Neon project created |
| D R2 integration | **Prepared** (S3 endpoint + `R2_*` env + layout JSON) |
| E Queues abstraction | **Done** (`jobs.ts` + BullMQ default + CF adapter) |
| F Free-tier preview deploy | **Blocked** — `wrangler` not authenticated; no Neon account in CLI |
| G Website → staging API | **Blocked** on F |
| H Live E2E | **Blocked** on F |

**Confirmation: no paid infrastructure was created in this turn.** No AWS, no paid Neon/R2 upgrades, no domain purchase.

---

## 1. Recommended final free architecture

**Vercel Pro (web) + Cloudflare Workers (Hono API) + Neon free Postgres + Cloudflare R2 + Cloudflare Queues/KV.**  
Local Node retains BullMQ + `pg` + MinIO. See `docs/ZERO-COST-ARCHITECTURE.md`.

## 2. Vercel commercial-plan assessment

Team **Toyuko's projects** plan = **`pro`**.  
Project `web` already hosts INKJETPRINT preview. **Retain** website on Vercel; commercial use permitted.  
**Do not migrate** Next.js to Cloudflare until Workers API is proven — Hobby migration N/A.

Friendly URL preserved: **https://inkjetprint.vercel.app** (noindex).

## 3. Cloudflare Workers compatibility

| Component | Verdict |
| --- | --- |
| Hono app | Compatible (`app.fetch`) |
| Node server entry | Keep for local; CF uses `cf-entry.ts` |
| DB `pg` | Incompatible → Neon HTTP |
| BullMQ | Incompatible → Queues adapter |
| S3 SDK → R2 | Compatible with endpoint |
| nodemailer | **BLOCKED** on Workers |
| pdf-lib / Buffer / crypto | Needs `nodejs_compat`; verify size |
| Better Auth | **Unverified** — test after bind |

## 4. Neon database compatibility

PostgreSQL + existing Drizzle schema/migrations **compatible**.  
Added `@neondatabase/serverless` + `createNeonHttpDb()` without duplicating schema.  
Migrations 0000–0002 unchanged. Seed (catalogue + 48 spare parts upsert) unchanged.  
**No Neon database provisioned** (no account auth in this session).

## 5. Migration results

- Code adapters prepared.  
- **No live DB migration run** against Neon (no `DATABASE_URL`).  
- SiamEZ not contacted.

## 6. Queue migration strategy

- `lib/jobs.ts` — business job contracts.  
- `lib/queue.ts` — default **BullMQ** (preserved).  
- `lib/queue-cloudflare.ts` — CF Queues + KV rate-limit port (`QUEUE_BACKEND=cloudflare`).  
- Consumer Worker stubs in `cf-entry.ts` — need real handler wiring after Neon.  
- Idempotency via optional `jobId` in message `_meta`.

## 7. R2 storage readiness

- `storage.ts` builds R2 endpoint from `R2_ACCOUNT_ID` / `S3_ENDPOINT`.  
- Public catalogue keys may use `R2_PUBLIC_BASE_URL`.  
- Layout: `infra/zero-cost/r2-media-layout.json`.  
- 26 product image mappings preserved for sync.  
- **No R2 bucket created** (Wrangler not logged in).

## 8. Website hosting decision

**Keep Vercel Pro.** No Workers migration of Next.js in this prompt.

## 9. Free-tier limits

Workers/Queues/R2/KV/Neon free caps apply — see `ZERO-COST-ARCHITECTURE.md`. Design assumes retries, idempotency, and idle Neon suspend. Not unlimited.

## 10. Required account registrations

1. Cloudflare account + `wrangler login`  
2. Neon free project  
3. R2 bucket + S3 API tokens  
4. CF Queues + KV namespace  
5. Optional: Resend (or similar) free email for Workers  
6. Existing Vercel Pro (already available)

## 11. Required environment variables

See `infra/zero-cost/env.zero-cost.example` (`DB_DRIVER`, `QUEUE_BACKEND`, Neon `DATABASE_URL`, R2/`S3_*`, Better Auth, Vercel `API_URL`).

## 12. Features that cannot operate on free tiers (or blocked until alt)

| Feature | Status |
| --- | --- |
| AWS ECS/RDS/ElastiCache/S3 | Abandoned for staging |
| nodemailer SMTP on Workers | **BLOCKED** — need HTTP mail |
| Always-on Redis BullMQ in cloud | **BLOCKED** on free CF — use Queues |
| Custom API domain | **BLOCKED** — no domain purchase; use workers.dev |
| Live Stripe / live Xero | Forbidden |
| Guaranteed always-warm Neon | Free tier suspends |
| Full PDF/warranty worker on CF | **At risk** — bundle + CPU limits; may keep Node worker hybrid |

## 13. No paid infrastructure created

**Confirmed.** Wrangler unauthenticated; Neon not provisioned; Vercel `API_URL` not pointed at a new paid API; AWS untouched.

---

## Next actions for operator

1. Run `wrangler login` and create free Neon + R2 + Queues.  
2. Provide Neon pooled `DATABASE_URL` (staging only).  
3. Re-run Prompt 20 Phase F–H: migrate/seed, deploy Worker, set Vercel `API_URL`, live tests.  
