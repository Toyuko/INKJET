---
description: INKJET-specific security review — auth, roles, price privacy, webhooks, secrets, Workers edge
argument-hint: "[scope: branch | file/dir | all]"
---
Scope: $ARGUMENTS (default: changes on the current branch vs `cursor/master-architecture-prompt-00`, else all of apps/api).

Check, citing file:line for each finding (severity: critical/high/medium/low):
1. **AuthZ**: every `/v1/admin/*` handler requires staff/admin via `lib/context.ts`; business-scoped routes verify membership of the `x-business-id`; no route trusts a role/user id from the body. `REQUIRE_STAFF_2FA` path still enforced.
2. **Price privacy (ground rule 1)**: no price/cost/margin fields in public, catalogue, share (`/s`, `/q`, `/r`, `/p`), `/embed`, push or email payloads. Run `pnpm --filter @ijp/api test` — `price-privacy` and `security-pack` must pass.
3. **Webhooks** (`routes/webhooks.ts`): Stripe signature via `STRIPE_WEBHOOK_SECRET`, Xero HMAC via `XERO_WEBHOOK_KEY`, raw body used, replay/idempotency handled.
4. **Better Auth**: `requireEmailVerification`, trustedOrigins match CORS, cookies secure on staging, rate limiting (`hit()` → KV on Workers).
5. **Input validation**: zod on every route; uploads limited (type/size); signed URL TTL `SIGNED_URL_SECONDS`.
6. **Secrets**: `git grep -nE "sk_live|sk_test_[A-Za-z0-9]{10}|re_[A-Za-z0-9]{20}|BEGIN (RSA|PRIVATE)|postgres(ql)?://[^@ ]+:[^@ ]+@[^ ]*neon"` across tracked files; confirm `.env*` are gitignored and untracked (`git ls-files | grep -i env`). Never open `.env`, `.env.local`, `.env.neon.staging`.
7. **Stripe/Xero**: live-key guard in `services/stripe.ts` intact; Xero DEMO only; no card/BECS numbers stored (ground rule 2); no Xonnect/Net Commander licence keys (rule 3).
8. **Edge**: `TRUST_PROXY` only trusts headers Cloudflare overwrites; `/media/*` only serves the `catalogue/` prefix.
9. **Web**: `next.config.ts` headers (X-Frame-Options except `/embed`, noindex off-production), `proxy.ts` matcher; no secrets in `NEXT_PUBLIC_*`.
10. `pnpm audit --prod` — summarise high/critical only; propose upgrades, don't apply.

Output prioritised findings + concrete fixes. Ask before changing code.
