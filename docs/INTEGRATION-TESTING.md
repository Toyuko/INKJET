# Integration testing guide

**Updated:** 4 December 2026 (PROMPT 12)

This document distinguishes **unit/contract**, **live HTTP**, and **external integration** tests. Builds and TypeScript alone do **not** prove the platform.

---

## Layers

| Layer | What | Command / location |
|---|---|---|
| Shared unit | Pricing, permissions, warranty, MAC | `pnpm --filter @ijp/shared test` |
| Protocol unit | ANSER frame encode/decode | `pnpm --filter @ijp/protocol test` |
| API contract / security-pack | Static source assertions + optional live | `pnpm --filter @ijp/api test` |
| Live HTTP smoke | Running API + Docker DB | `node --env-file=.env apps/api/test/e2e-http.mjs` |
| Web build | Next.js production compile | `pnpm --filter @ijp/web build` (unset `NODE_ENV` if set to `development`) |
| Desktop native | Tauri / Rust | `cargo check` in `apps/desktop/src-tauri` |
| Mobile device | Expo + printer-net | EAS development build — not unit CI |
| Xero / Stripe | External sandboxes | Requires DEMO / `sk_test_` credentials |

---

## Enabling live API tests in the Node test suite

```bash
# Terminal 1
pnpm --filter @ijp/api dev

# Terminal 2
set IJP_API_BASE_URL=http://localhost:8787   # Windows PowerShell: $env:IJP_API_BASE_URL=...
# IJP_AGENT01_SECURITY_BATCH defaults ON after PR #1 (set 0 only to re-document old defects)
pnpm --filter @ijp/api test
```

Skipped without `IJP_API_BASE_URL`: live admin settings, live catalogue price fields, live anonymous prices, live xero_tokens HTTP.

---

## Recommended smoke after every coordination merge

1. `pnpm db:migrate` (with `DATABASE_URL` loaded)  
2. `pnpm typecheck`  
3. `pnpm test`  
4. Start API → `node --env-file=.env apps/api/test/e2e-http.mjs`  
5. `pnpm --filter @ijp/web build`  

Record results in `docs/END-TO-END-TEST-REPORT.md` when the gate set changes.

---

## Auth notes for HTTP tests

Better Auth requires **email verification** before sign-in. Local E2E verifies by updating `user.email_verified` (column is snake_case in Postgres). Prefer Mailpit confirmation links for human QA.

Sessions use cookies (web) or Bearer (desktop plugin). Send `Origin: $WEB_URL` on credentialed requests.

---

## Price privacy sign-off

Must hold on every release:

- Public catalogue / product detail / share / embed / agent site: **no cents**  
- Operators without `pricePermission`: **no cents**  
- Only `POST /v1/prices` after capability checks returns money views  

Automated: shared price helpers + API static suite + live catalogue assertions in `e2e-http.mjs`.

---

## Xero / Stripe test plan (when credentials arrive)

### Xero DEMO

1. Set `XERO_*` in `.env` (never commit).  
2. Sign in as **admin** → `GET /v1/admin/integrations` → Connect URL includes OAuth `state`.  
3. Complete OAuth; callback must reject bad/expired state.  
4. Sync items; create DRAFT quote; retrieve; exercise refresh.  
5. Confirm DEMO tenant only.

### Stripe test mode

1. Set `sk_test_` / `pk_test_` / `whsec_`.  
2. SetupIntent + save PaymentMethod; accept quote with idempotency key.  
3. Webhook signature verify; failure path sets `payment_failed`.  
4. Confirm Postgres `payment_methods` stores brand/last4 only — never PAN/CVV.

---

## What “green CI” means

`.github/workflows/ci.yml` runs **typecheck + unit/contract tests** only. It does not:

- Start Docker  
- Hit a live API  
- Call Xero/Stripe  
- Build Tauri or EAS binaries  
- Deploy anywhere  

Treat CI green as necessary, not sufficient, for Stage 1 readiness.
