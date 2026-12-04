# End-to-end test report — PROMPT 12

**Date:** 4 December 2026  
**Branch:** `cursor/master-architecture-prompt-00` @ `0bdddf9` + local stabilisation fixes (`0002` Better Auth two-factor columns)  
**Scope:** Stabilisation after Phase 2 PR merges. **Not** production. **Not** merged to `main`.

---

## Summary

| Gate | Result |
|---|---|
| Live API HTTP smoke (`apps/api/test/e2e-http.mjs`) | **14 pass / 0 fail / 2 blocked** |
| Unit / contract (`pnpm test`) | **Pass** (shared 34, protocol 13, API 18 + 5 skipped live) |
| Typecheck | **8/8 packages** |
| Web production build | **Pass** |
| DB migrations on clean DB (`ijp_e2e`) | **Pass** (0000+0001+0002 → 67 tables) |
| GitHub Actions CI | Previously green on coordination (run 47374790047) |
| `cargo check` (Tauri) | **Blocked** — Rust installed; MSVC `link.exe` missing |
| Xero DEMO live OAuth | **Blocked** — credentials missing |
| Stripe test-mode live charges | **Blocked** — credentials missing |
| Mobile native / EAS / iOS+Android device | **Not run** — no store credentials / devices |
| SPH Soft AP hardware | **Not run** — no approved SPH lab |

---

## Live HTTP results (`IJP_API_BASE_URL=http://localhost:8787`)

| # | Case | Status | Notes |
|---|---|---|---|
| 1 | `GET /health` | PASS | `{"ok":true,"version":"3.0.0"}` |
| 2 | `GET /v1/catalogue/products` price privacy | PASS | 51 items; no `rrpCents` / `yourCents` / `totalCents` |
| 3 | `GET /v1/catalogue/categories` price privacy | PASS | 9 categories; no money keys |
| 4 | Anonymous `GET /v1/admin/settings/xero_tokens` | PASS | 403 |
| 5 | Anonymous `POST /v1/prices` | PASS | 400 gated (no cents leaked) |
| 6 | Better Auth sign-up | PASS | `/api/auth/sign-up/email` |
| 7 | Email verify (dev DB helper) | PASS | sets `email_verified` |
| 8 | Better Auth sign-in | PASS | session cookie |
| 9 | `GET /v1/me` | PASS | authenticated user |
| 10 | `POST /v1/onboarding/business` | PASS | `awaiting_approval` |
| 11 | Quote create without approval | PASS | 400 gated |
| 12 | Mailing-list subscribe DOI | PASS | `check_email` |
| 13 | Non-staff admin integrations | PASS | 403 |
| 14 | No PAN/CVV columns in PG | PASS | empty |
| — | Stripe test keys | BLOCKED | see env list below |
| — | Xero DEMO keys | BLOCKED | see env list below |

**Critical fix during PROMPT 12:** Better Auth schema mismatch (`two_factor.verified` / `failed_verification_count` / `locked_until`) caused **all** `/v1/*` routes to 500 via `loadActor`. Fixed with migration **`0002_better_auth_two_factor_fields`**.

---

## Blocked tests — required env vars (do not invent)

### Stripe (test mode only)

| Variable | Purpose |
|---|---|
| `STRIPE_SECRET_KEY` | Must start with `sk_test_` |
| `STRIPE_PUBLISHABLE_KEY` | Must start with `pk_test_` |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing (`whsec_…`) |

### Xero (DEMO company only)

| Variable | Purpose |
|---|---|
| `XERO_CLIENT_ID` | OAuth app client id |
| `XERO_CLIENT_SECRET` | OAuth secret |
| `XERO_TENANT_ID` | Demo org tenant |
| `XERO_REDIRECT_URI` | Already set locally to `http://localhost:8787/integrations/xero/callback` |
| `XERO_WEBHOOK_KEY` | Webhook verification (optional for first OAuth smoke) |

### Other gaps

| Variable | Blocks |
|---|---|
| `ABR_GUID` | Live ABR enrichment (checksum ABN still works offline) |
| `EXPO_ACCESS_TOKEN` | Push + EAS |
| `YOUTUBE_API_KEY` / `YOUTUBE_CHANNEL_ID` | Video sync |
| MSVC Build Tools (`link.exe`) | `cargo check` / Tauri native build |
| SPH hardware + Soft AP docs (decisions 39, 47) | Printer Soft AP / SPH lab |
| Apple/Google signing + EAS submit ids | Store builds |

---

## How to re-run

```bash
pnpm db:up
# ensure DATABASE_URL in .env; load env for migrate
pnpm db:migrate
pnpm --filter @ijp/api dev
node --env-file=.env apps/api/test/e2e-http.mjs
pnpm typecheck && pnpm test
# optional: IJP_API_BASE_URL=http://localhost:8787 pnpm --filter @ijp/api test
```

Do **not** claim Stage 1 pilot readiness until blocked credential and hardware items above are provisioned and re-tested.
