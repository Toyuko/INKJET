# PROMPT 21 — Zero-cost staging activation

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00`  
**Spend:** AUD $0 (no AWS, no paid Cloudflare, no domain purchase, no live Stripe/Xero)  
**Result:** Staging API is live on Cloudflare Workers + Neon. Web Preview connected via `API_URL`. R2 and transactional email remain blocked on free-tier gates.

---

## Phase 1 — Auth (PROMPT 21A)

| Check | Status |
| --- | --- |
| Wrangler OAuth | PASS |
| Neon OAuth | PASS |
| Vercel CLI | PASS (`toyuko` / `toyukos-projects`) |

---

## Phase 2 — Neon

| Item | Value |
| --- | --- |
| Project | `inkjetprint-staging` |
| Project ID | `polished-star-61938352` |
| Region | `aws-ap-southeast-2` |
| Database | `ijp_staging` |
| Driver | `neon-http` (pooled URL in gitignored `.env.neon.staging`) |
| Migrations | `0000`–`0002` applied |
| Seed | PASS |

### Validate counts (post-seed)

| Table | Count |
| --- | --- |
| categories | 9 |
| products | 55 (public catalogue returns **51** active/unhidden) |
| spare_parts | 48 |
| transactional tables | empty at seed time |

**Do not use** SiamEZ Neon `weathered-hall-67567123`.

---

## Phase 3 — Cloudflare resources

| Resource | Name / ID | Status |
| --- | --- | --- |
| Workers subdomain | `ijp-touy.workers.dev` | Registered (free) |
| Worker | `inkjetprint-api-staging` | **LIVE** |
| Worker URL | https://inkjetprint-api-staging.ijp-touy.workers.dev | PASS |
| KV | `IJP_INKJETPRINT_RATE_LIMIT` (`7c602a5f7c114f19a493cfdc763c6515`) | Bound as `RATE_LIMIT_KV` |
| Queues | `ijp-inkjetprint-{email,xero,documents,rewards,push,console,schedule}` | Producer bindings live |
| R2 bucket `ijp-inkjetprint-staging-files` | — | **BLOCKED** — enable R2 once in Dashboard (API code `10042`). No paid plan required for free tier. |

---

## Phase 4 — Worker deploy notes

- Entry: `apps/api/src/cf-entry.ts` (lazy env/db after secrets).
- `QUEUE_BACKEND=cloudflare`, `DB_DRIVER=neon-http`.
- Node-only packages stubbed via Wrangler `[alias]` (`pg`, `ioredis`, `bullmq`, `nodemailer`, `@hono/node-server`).
- Email: Workers path no-ops SMTP (**verification emails BLOCKED** until a free HTTP mail provider).
- Bundle ~5.7 MiB / gzip ~1.1 MiB — within Workers limits.

Secrets set via `wrangler secret put` (values never printed): `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `API_URL`, `DATA_KEY`.

---

## Phase 5–7 — Vercel web

| Item | Status |
| --- | --- |
| Preview `API_URL` | Set → Worker URL |
| Preview `NEXT_PUBLIC_API_URL` | Set (config) |
| Preview redeploy | https://web-edyoa8vnz-toyukos-projects.vercel.app |
| `/api/staging-status` on Preview | `api.mode=staging-ready`, health 200 |
| `inkjetprint.vercel.app` (older Production alias) | Staging-status route 404 — Production env **not** updated (no prod promote / no prod env write beyond existing site) |

---

## Phase 8 — Live E2E

| Test | Result |
| --- | --- |
| `GET /health` | PASS `{ ok: true, version: "3.0.0" }` |
| Categories | PASS 9 |
| Products (public) | PASS 51 — **no price fields** (only `priceDisplayMode`) |
| Product detail | PASS |
| Spare parts | PASS 48 |
| `POST /v1/prices` guest | PASS → `view.kind=none`, `action=sign_in` (no money) |
| Register | PASS (needs `Origin` from trusted web origin) |
| Email verification delivery | **BLOCKED** (no Workers SMTP) |
| Sign-in after DB `email_verified=true` (ops workaround) | PASS |
| Onboarding business | PASS `201` `awaiting_approval` |
| Prices (awaiting approval member) | PASS → `action=request_quote` (no cents) |
| Quote create | PASS `APP-001001`, `totalCents: null`, route `review` |
| Xero queue enqueue | Fired to CF queue producer (consumer is ack/log stub — no live Xero) |
| Signed R2 downloads / image keys | **BLOCKED** until R2 enabled; API returns `imageUrl: null` rather than fake AWS signatures |
| Live Stripe / Xero | Not exercised (correct) |

---

## Phase 9 — Cost control

- No paid Cloudflare upgrades.
- No AWS account spend.
- No custom domain purchase.
- Neon free project only.
- Vercel Pro (already owned) used for web Preview only.

---

## Outstanding blockers (owner actions)

1. **Enable R2 (free)** in Cloudflare Dashboard:  
   https://dash.cloudflare.com/f5835c48a20afe16c2f916c8642ab853/r2/onboarding  
   Then: create bucket `ijp-inkjetprint-staging-files`, add R2 binding + API tokens, upload catalogue images, set `S3_*` / `R2_*` secrets.
2. **Email:** choose a free HTTP provider (e.g. Resend free tier) before claiming end-user email verification works. Until then, staging can mark `email_verified` in Neon for test users only (`scripts/verify-e2e-user.mjs`).
3. Optional: alias Preview deployment to `inkjetprint.vercel.app` or set Production `API_URL` if that hostname should hit the Worker (requires explicit owner approval — not done here).

---

## URLs (staging)

| Surface | URL |
| --- | --- |
| API Worker | https://inkjetprint-api-staging.ijp-touy.workers.dev |
| Web Preview (API wired) | https://web-edyoa8vnz-toyukos-projects.vercel.app |
| Staging status JSON | https://web-edyoa8vnz-toyukos-projects.vercel.app/api/staging-status |

---

## Code touchpoints this prompt

- `apps/api/wrangler.toml`, `src/cf-entry.ts`, lazy `env` / `db`, queue/email/storage Workers safety
- `packages/db` neon/node split
- `scripts/verify-e2e-user.mjs`, `scripts/validate-neon-seed.mjs` (prior)
- No merge to `main`, no production Worker/custom domain, no invented pricing/secrets in chat
