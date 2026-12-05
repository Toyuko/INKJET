# PROMPT 23 — Staging email verification (HTTP provider, AUD $0)

**Status:** READY TO RUN  
**Depends on:** Prompt 21 (Worker + Neon live), Prompt 22 (R2 optional for this work)  
**Branch:** `cursor/master-architecture-prompt-00`  
**Spend target:** AUD $0 (free-tier email only; no paid SES/Mailgun/domain purchase)

Copy the block below into a new agent chat to execute.

---

```text
PROMPT 23 — STAGING EMAIL VERIFICATION VIA FREE HTTP PROVIDER

INKJETPRINT — ZERO-COST STAGING INFRASTRUCTURE

You are continuing the existing INKJETPRINT monorepo project.

Prompt 21–22 delivered live staging:
- API Worker: https://inkjetprint-api-staging.ijp-touy.workers.dev
- Neon Postgres: inkjetprint-staging (polished-star-61938352)
- Web Preview: use the latest Preview URL from Vercel (API_URL already points at the Worker)
- R2 media: LIVE (Prompt 22)
- Email verification: BLOCKED — Workers cannot use nodemailer/SMTP

Read before changing code:
- docs/PROMPT-21-ZERO-COST-ACTIVATION-REPORT.md
- docs/PROMPT-22-R2-ACTIVATION-REPORT.md
- docs/ZERO-COST-ARCHITECTURE.md
- docs/INTEGRATION-TESTING.md (email_verified workaround)
- apps/api/src/services/email.ts
- apps/api/src/auth.ts
- apps/api/src/routes/growth.ts (mailing-list double opt-in)
- apps/api/wrangler.toml
- infra/zero-cost/env.zero-cost.example

OBJECTIVE

Make Better Auth email verification (and password reset) work on the Cloudflare Workers staging API using a free HTTP email API — not SMTP/nodemailer.

Preserve local Node + Mailpit/SMTP for development.

Do not claim production deliverability. Staging only. AUD $0.

CONSTRAINTS

- No paid email plan, no AWS SES spend, no domain purchase.
- Do not merge to main or promote Production Vercel.
- Do not invent secrets into chat/logs/git.
- Do not disable requireEmailVerification as a permanent “fix”.
- Do not use scripts/verify-e2e-user.mjs as the product path (ops-only fallback).
- Keep Spam Act 2003 rules for marketing mail (double opt-in, unsubscribe) — do not send campaign blasts in this prompt unless verification path is proven.
- Prefer extending sendEmail() rather than rewriting Better Auth.

PHASE 1 — AUDIT

1. Map every sendEmail call site (auth verification, password reset, mailing-list confirm, workers/email jobs, growth).
2. Confirm Workers path currently no-ops (email.ts).
3. Document which messages are in-scope for Prompt 23:
   - REQUIRED: sign-up verification, password reset
   - SHOULD: mailing-list confirm (same transport)
   - OUT OF SCOPE unless free tier clearly allows: bulk campaigns, PDF quote attachments
4. Compare free HTTP options that work from Workers fetch():
   - Resend free tier (recommended default in prior reports)
   - Cloudflare Email Sending / Email Routing (only if already available on this account at $0 and suitable for transactional API send)
5. Choose one provider. Record free-tier limits (daily/monthly) and from-address constraints (onboarding domain vs resend.dev test domain).

Create a short audit note: docs/PROMPT-23-EMAIL-AUDIT.md

PHASE 2 — OWNER ACTIONS (STOP IF BLOCKED)

If the chosen provider needs a dashboard signup or DNS that only the account owner can complete:

1. Stop automated secret creation.
2. Give exact steps (URLs, which free plan, which API key to create).
3. Ask the owner to create the key locally and confirm when ready.
4. Do not paste API keys into chat.

Acceptable staging from-address strategies (pick the first that works at $0):
A. Provider test domain (e.g. onboarding/resend.dev) for staging only
B. Existing verified inkjetprint.com.au if already on the free provider
C. Cloudflare-provided sending identity if free and already activatable

Do not buy a domain or paid DNS.

PHASE 3 — IMPLEMENT TRANSPORT

1. Extend apps/api/src/services/email.ts:
   - Local/Node: keep nodemailer + SMTP_URL / Mailpit
   - Workers / QUEUE_BACKEND=cloudflare: HTTP provider via fetch()
   - Fail loudly in logs when provider misconfigured (do not silent-success)
2. Add env vars (zod in env.ts + wrangler secrets/vars + env.zero-cost.example):
   - EMAIL_PROVIDER=resend|smtp|none (or equivalent)
   - RESEND_API_KEY (secret) — or provider-equivalent
   - EMAIL_FROM already exists — ensure staging From is allowed by provider
3. Attachments: if provider free tier cannot send Buffer attachments from Workers, document BLOCKED for quote-PDF email; do not break text verification mail.
4. Keep nodemailer aliased/stubbed for Workers bundle (already in wrangler.toml).

PHASE 4 — WIRING & DEPLOY

1. Put secrets with wrangler secret put (never echo values).
2. Redeploy inkjetprint-api-staging.
3. Ensure BETTER_AUTH_URL / API_URL / WEB_URL / TRUSTED_ORIGINS still match staging Worker + Preview origins.
4. Do not change Production Vercel env.

PHASE 5 — E2E TESTS (LIVE STAGING)

Use a real mailbox the owner controls, or provider test inbox if available.

Required:
1. Register new user via Better Auth with Origin = staging web origin.
2. Receive verification email (or provider dashboard event proving send).
3. Open/confirm verification link → emailVerified true → can sign in without Neon manual update.
4. Password reset request sends email.
5. Sign-in still rejects unverified users.
6. Catalogue/price privacy regressions still PASS (51 products, no price cents on public routes).
7. Optional: mailing-list subscribe confirm email if in-scope.

Negative:
- Missing API key → sendEmail does not pretend success for verification (or returns/throws in a way auth can surface).
- No SMTP fallback on Workers.

Update or add tests:
- Unit: provider selection / Workers vs Node branch
- Keep existing API security/catalogue tests green

PHASE 6 — CLEANUP & REPORT

1. Retire reliance on scripts/verify-e2e-user.mjs for happy-path docs (keep as ops emergency only).
2. Update docs/PROMPT-21 outstanding email blocker as resolved for staging (or partial).
3. Write docs/PROMPT-23-EMAIL-ACTIVATION-REPORT.md with:
   - Provider chosen + free-tier limits used
   - From address used
   - E2E results
   - Remaining blockers (DNS/DKIM for inkjetprint.com.au, attachments, campaigns)
   - AUD $0 confirmation
4. Do not commit secrets. Commit code/docs only when asked.

SUCCESS CRITERIA

- Staging registration → inbox verification → sign-in works without DB email_verified hack.
- Password reset email sends on staging Worker.
- Local Mailpit path still works.
- AUD $0; no production promote; no invented credentials in git/chat.
```

---

## Context snapshot (for the executor)

| Item | Value |
| --- | --- |
| Worker | `inkjetprint-api-staging` → https://inkjetprint-api-staging.ijp-touy.workers.dev |
| Neon | `inkjetprint-staging` / `ijp_staging` |
| Current email.ts | Workers → warn + return (BLOCKED) |
| Auth | `requireEmailVerification: true`, `sendOnSignUp: true` |
| Queue | `ijp-inkjetprint-email` producer exists; consumer still ack/log stub |
| Ops workaround | `scripts/verify-e2e-user.mjs` |
| Recommended default | Resend free HTTP API via `fetch` inside `sendEmail` |

## Owner prep (before / during Prompt 23)

1. Create a free Resend account (or confirm Cloudflare Email Sending is free and usable for API transactional send).  
2. Create an API key with send permission only.  
3. Decide staging From: provider test domain **or** verify `inkjetprint.com.au` on free tier (DNS only — no paid DNS product).  
4. Have a real inbox ready for E2E (or use provider test recipient rules).

## Out of scope for Prompt 23

- Production DKIM/SPF cutover marketing  
- Live Xero quote PDF email at scale  
- Replacing BullMQ email worker locally  
- Prompt 24+ (custom domain, paid deliverability, etc.)
