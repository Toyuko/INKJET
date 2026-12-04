# End-to-end test report

**Updated:** 4 December 2026 — PROMPT 12 stabilisation + **PROMPT 13** Phase 3 readiness  
**Branch:** `cursor/master-architecture-prompt-00`  
**Scope:** Local + readiness probes. **Not** production. **Not** merged to `main`.

---

## Summary

| Gate | Result |
|---|---|
| Live API HTTP smoke (`apps/api/test/e2e-http.mjs`) | **14 pass / 0 fail / 5 blocked** (Stripe, Xero×2, admin approve→pay, desktop MSVC) |
| Unit / contract (`pnpm test`) | Pass (shared / protocol / API static) |
| Typecheck | 8/8 packages |
| Web production build | Pass |
| DB migrations | `0000`+`0001`+`0002` on local + clean `ijp_e2e` |
| GitHub Actions | Coordination CI previously green |
| `cargo check` | **BLOCKED** — MSVC `link.exe` missing |
| Xero DEMO live | **BLOCKED** — credentials missing |
| Stripe test live charges | **BLOCKED** — credentials missing |
| Expo device / EAS | **Not run** |
| AWS / Vercel deploy | **Not created / not deployed** (docs only) |

---

## Live HTTP cases (executable without external paid APIs)

| Case | Status |
|---|---|
| `GET /health` | PASS |
| Catalogue products/categories price privacy | PASS |
| Anonymous admin `xero_tokens` → 403 | PASS |
| Anonymous `POST /v1/prices` gated | PASS |
| Auth sign-up / verify / sign-in / `/v1/me` | PASS |
| `POST /v1/onboarding/business` → awaiting_approval | PASS |
| Quote without approval gated | PASS |
| Mailing-list DOI subscribe | PASS |
| Non-staff admin integrations → 403 | PASS |
| No PAN/CVV columns in Postgres | PASS |
| Stripe test credentials | BLOCKED |
| Stripe SetupIntent/PaymentIntent live | BLOCKED |
| Xero DEMO credentials | BLOCKED |
| Xero OAuth / draft quote sync live | BLOCKED |
| Admin approve → quote → pay | BLOCKED |
| Desktop MSVC linker | BLOCKED |

Re-run:

```bash
pnpm --filter @ijp/api dev
node --env-file=.env apps/api/test/e2e-http.mjs
```

---

## Phase 3 docs (PROMPT 13)

| Doc | Purpose |
|---|---|
| `docs/DESKTOP-BUILD-SETUP.md` | MSVC Build Tools + cargo/tauri validation |
| `docs/XERO-SETUP.md` | DEMO OAuth env + checklist |
| `docs/STRIPE-SETUP.md` | Test-mode keys + checklist |
| `docs/VERCEL-DEPLOYMENT.md` | Preview/staging web (no prod domain) |
| `docs/AWS-STAGING-ARCHITECTURE.md` | Sydney staging plan + cost ballpark (**no resources created**) |
| `docs/EXPO-EAS-SETUP.md` | EAS profiles + Apple/Google credential gaps |
| `apps/web/vercel.json` | Install/build/region hints for monorepo |

---

## Missing credentials (do not invent)

- `XERO_CLIENT_ID`, `XERO_CLIENT_SECRET`, `XERO_TENANT_ID`, `XERO_WEBHOOK_KEY`  
- `STRIPE_SECRET_KEY` (`sk_test_`), `STRIPE_PUBLISHABLE_KEY` (`pk_test_`), `STRIPE_WEBHOOK_SECRET`  
- `EXPO_ACCESS_TOKEN`, `EAS_PROJECT_ID`, Apple Team ID, Play service account JSON  
- MSVC Build Tools (not a secret — local install)  

---

Do **not** claim Stage 1A pilot readiness until blocked items above are provisioned, staging exists, and device/integration suites are re-run green.
