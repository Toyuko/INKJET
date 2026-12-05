# PROMPT 29 — Stage 1B release readiness

**Date:** 5 December 2026  
**Branch:** `cursor/autonomous-prompts-27-29` (not `main`)  
**Staging API (unchanged this run):** https://inkjetprint-api-staging.ijp-touy.workers.dev  
**Final status:** **NOT READY — CRITICAL BLOCKERS**

This review does not treat Prompt 27 or 28 reports as proof. Evidence is the test run and source inspection below.

---

## Critical workflows

| Workflow | Result | Evidence |
| --- | --- | --- |
| Public catalogue, no price leak | **PASS** (staging HTTP) | API suite live cases against Worker when `IJP_API_BASE_URL` is set: catalogue + `/v1/prices` none-view. 64/64 API tests pass. |
| Email verification Gate D | **BLOCKED** | Resend sandbox wired (Prompt 23). Inbox click not closed here. |
| ABN live lookup | **BLOCKED** | `ABR_GUID` unset; route returns 503 `abr_not_configured` (tested: not 500). |
| Admin approval → prices | **BLOCKED** live | Code exists. Not re-proven with a new staging business this run. |
| Quote → Xero → invoice | **BLOCKED** | No DEMO Xero secrets. Code paths exist (Prompt 26). |
| Stripe test pay / refund | **BLOCKED** | No `sk_test_` in this run. Test-mode gates exist. |
| Order list / dispatch UI | **PASS** (code) | `/admin/orders` + account Orders. Live dispatch not exercised. |
| Printer register + warranty PDF on Worker | **PARTIAL** | Documents consumer added locally. **Not deployed.** No physical printer. |
| Cloud start/stop printer | **PASS** (absent) | Static test: authorize route has no protocol fetch. |
| NexLink / Xonnect files | **BLOCKED** | Decision logic **PASS** in unit tests. Installers not in repo. |
| Desktop Windows / Mac | **BLOCKED** | `link.exe` missing. Not a Mac. |
| Agent allocation / do-not-quote | **PASS** (unit) | `resolveAreaCheck` tests. DB migration **not applied**, so staging API does not have the tables yet. |
| Area Map polygons | **BLOCKED** | Postcode list only. No fabricated geometry. |
| Payout money movement | **PASS** (refused) | No bank fields; `moneySent: false`. |
| Mobile EAS Android/iOS | **BLOCKED** | Not built this run. |
| Web 390px / 360px | **BLOCKED** | No browser pass this run. |
| Production deploy | **Not done** | `main` untouched. |

## Security notes

- Price privacy live checks passed in the API suite.  
- Area Map route is staff-gated; pin schema has no customer identity columns (static test).  
- Stripe/Xero webhooks still require secrets before signature tests are meaningful in production.  
- `REQUIRE_STAFF_2FA` remains off so staging staff are not locked out.  
- Pre-existing `tsc` noise in `youtube.ts` and `shims/empty-module.ts` was **not** introduced here and was not “fixed” by deleting tests.

## Performance

No load test (paid-usage risk). Catalogue live requests in the suite completed (tens to hundreds of ms). No new index beyond `orders.quote_id` unique and campaign tracked-code unique.

## Spec vs stage

| Band | Position |
| --- | --- |
| Stage 1A | Code largely present; live email, ABR, Xero, Stripe, device smoke **not** closed. |
| Stage 1B | Orders UX and commerce code ahead of credentials. Auto-quote limits exist. Desktop and private upload E2E open. |
| Agent v3.1 | Schema + API + unit tests on this branch. Not on staging until `0004` is migrated. Area Map geometry deferred. |
| Stage 2 / 3 | Not treated as Stage 1B blockers. |

## Cost (no upgrades purchased)

| Item | Notes |
| --- | --- |
| Cloudflare Workers, R2, KV, Queues, Vercel | Existing staging. Stay inside free/current plan. |
| Neon | Existing. New tables are small. |
| Resend | Sandbox from-address until domain verify. |
| Stripe / Xero | $0 until owner creates test/DEMO apps. |
| Map tiles | $0. Public OSM not used. Paid tiles need approval. |
| Apple/Google developer, code signing | Not purchased. |
| AWS | Not used. |

## Launch sequence (when blockers clear)

1. Apply `0003` and `0004` on Neon staging (additive).  
2. Deploy Worker from this branch only after migrate succeeds.  
3. ABR GUID → one approve-business proof.  
4. Stripe test + Xero DEMO (owner secrets).  
5. Gate D inbox verify.  
6. Then consider a controlled pilot. Do not point production DNS here.

## Related docs

- `docs/KNOWN-ISSUES-AND-BLOCKERS.md`  
- `docs/OWNER-APPROVAL-CHECKLIST.md`  
- `docs/PRODUCTION-DEPLOYMENT-RUNBOOK.md`  
- `docs/PROMPT-27-PRINTER-DESKTOP-REPORT.md`  
- `docs/PROMPT-28-AGENT-V3.1-ADMIN-REPORT.md`
