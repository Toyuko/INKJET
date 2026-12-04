# Stripe test-mode setup

**Status:** **BLOCKED** — `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, and `STRIPE_WEBHOOK_SECRET` are empty locally.  
Implementation: `apps/api/src/services/stripe.ts` (SetupIntent, off-session PaymentIntent, webhook construct).  

**Rule:** `sk_test_` / `pk_test_` only until Stage 1B sign-off. Never commit keys. Never store PAN/CVC in PostgreSQL (only `pm_…`, brand, last4, expiry).

---

## Required environment variables

| Variable | Where | Notes |
|---|---|---|
| `STRIPE_SECRET_KEY` | API `.env` | Must start with `sk_test_` |
| `STRIPE_WEBHOOK_SECRET` | API `.env` | `whsec_…` from CLI or Dashboard |
| `STRIPE_PUBLISHABLE_KEY` | Web / mobile public env | Must start with `pk_test_` |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Mobile EAS / local | Same publishable key for native PaymentSheet |

Optional: `STRIPE_EPHEMERAL_API_VERSION` — must match `@stripe/stripe-react-native` (default in code: `2025-10-29.clover`).

`stripeReadiness()` refuses live keys when `APP_ENV` is not `production`.

---

## Configuration steps

1. Create Stripe account under **INKJETPRINT Pty Ltd**; stay in **Test mode**.
2. Developers → API keys → copy test secret + publishable keys into local secret store / `.env`.
3. Webhooks:
   - Local: `stripe listen --forward-to localhost:8787/integrations/stripe` → paste webhook signing secret.  
   - Staging: Dashboard endpoint → staging API `/integrations/stripe` (exact path as in `webhooks.ts`).
4. Restart API. Confirm `stripeReadiness().readyForCharges === true` and `testMode === true`.

---

## Validation checklist (after credentials)

| Check | Expected |
|---|---|
| SetupIntent | `createSetupIntent` returns client secret + ephemeral key |
| Save method | Only `pm_…` IDs; DB row has brand/last4 only |
| PaymentIntent accept | Quote accept with `idempotencyKey: quote-accept:${quoteId}` |
| Success | Order `paid` / `awaiting_payment` per PI status |
| Failure | Catch path → `payment_failed` + customer notify |
| Webhook signature | Invalid sig rejected |
| Idempotency | Double accept does not double-charge |
| Refunds | Via Stripe Dashboard/API; app must not invent refund tables without Agent 04 |

Card number / CVV columns must remain absent (asserted in `e2e-http.mjs`).

---

## Mobile / web clients

- Mobile: `@stripe/stripe-react-native` plugin in `app.config.ts`; PaymentSheet wiring may still be incomplete — device test after keys.  
- Web: use Elements / publishable key from env when account payment UI is exercised.

Until keys exist, mark Stripe integration **BLOCKED** and skip live charge tests.
