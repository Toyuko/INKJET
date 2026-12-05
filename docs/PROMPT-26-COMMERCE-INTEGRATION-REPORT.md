# PROMPT 26 — Commerce integration report

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00` (not `main`)  
**Spend:** AUD $0 · no AWS · no production deploy · no live Xero/Stripe charges  
**Scope:** Demo/test hardening of Xero + Stripe + quotes + orders; **do not** invent allocation tables or go live.

### Verdict

Commerce **code paths are substantially complete** for Stage 1A pilot prep: quote accept is transaction-safe under neon-http, PO total mismatch is enforced, orders list/dispatch/refund APIs exist, CF Queues consume Xero jobs (not ack-stubs), Stripe charge/refund/webhook idempotency is wired, and admin + customer order UX is present.

**Commerce is not PASS overall.** Live quote→invoice→pay→dispatch remains **BLOCKED** on owner DEMO Xero and Stripe test secrets. No fabricated financial data; no production keys.

---

## Requirement scorecard

Statuses: **PASS** · **PARTIAL** · **BLOCKED** · **NOT STARTED**

| Area | Status | Evidence / gap |
| --- | --- | --- |
| Quote accept atomicity | **PARTIAL** | `withDbTransaction` + optimistic `sent`/`viewed` → `accepted`; returns existing order when already accepted (`idempotent: true`). True SQL tx on node-pg; neon-http degrades safely. |
| PO compare on accept | **PASS** (code) | `poAmountCents` vs quote total → **409 `po_total_mismatch`** unless `acknowledgePoMismatch`. |
| Quote cancel | **PASS** (code) | `POST /v1/quotes/:id/cancel`; frees vouchers; audit. |
| Quote expiry | **PASS** (code) | `quote_followups` worker sets `expired` when past `expiresAt`. |
| Xero DEMO quotes/invoices | **BLOCKED** live | `processXeroJob` + `xeroDemoReadiness`; contact match by ABN → name → email. Needs `XERO_*` secrets + DEMO tenant OAuth. |
| CF Queue Xero consumer | **PASS** (code) | `cf-entry` imports `processXeroJob` (create/send/accept/record_payment). |
| Stripe SetupIntent / saved methods | **BLOCKED** live | Routes + `stripeReadiness`; needs `sk_test_` / `pk_test_` / webhook secret. |
| Stripe charge on accept | **PARTIAL** / **BLOCKED** live | `chargeSaved` with `idempotencyKey: quote-accept:${quoteId}`; test-mode readiness gate. |
| Stripe webhook idempotency | **PASS** (code) | `stripe_evt:${ev.id}` in settings; duplicate short-circuit. |
| Admin refund (test only) | **PASS** (code) | `POST /admin/orders/:id/refund` requires admin + Stripe test mode. |
| Customer orders list/detail | **PASS** (code) | `GET /v1/orders`, `GET /v1/orders/:id` + tracking URL helper; web `/account` Orders card; api-client `orders.*`. |
| Admin orders / dispatch | **PASS** (code) | `GET/PATCH /admin/orders`; `/admin/orders` UI + Sales nav; dispatch notify `N-DISPATCH`. |
| Mobile orders screen | **NOT STARTED** | API ready; accept/pay still app-primary; web account covers visibility MVP. |
| Financial security | **PARTIAL** | No PAN stored; refunds test-gated; audit on accept/update/refund; staging E2E unproven without keys. |

---

## What shipped in this prompt

| Change | Where |
| --- | --- |
| neon-http-safe transactions | `apps/api/src/lib/db-tx.ts` |
| Xero job processor + CF consumer | `workers/xero-jobs.ts`, `cf-entry.ts` |
| Accept: PO mismatch, idempotent re-accept, Stripe idempotency | `routes/sales.ts` |
| Quote cancel | `routes/sales.ts` + api-client |
| Customer orders APIs | `routes/sales.ts` |
| Admin orders list / dispatch / refund | `routes/admin.ts` |
| Stripe webhook event idempotency | `routes/webhooks.ts` |
| Stripe refund + readiness | `services/stripe.ts` |
| Xero contact email match | `services/xero.ts` |
| Admin Orders page + nav | `apps/web/src/app/admin/orders/page.tsx`, `admin/layout.tsx` |
| Customer Orders card | `apps/web/src/app/account/page.tsx` |
| api-client orders + accept PO fields | `packages/api-client` |
| Commerce static tests | `apps/api/test/commerce.test.ts` (**8/8 pass**; full api suite **57/57**) |

---

## Blockers (owner action — wait for approval before live demo)

1. **Xero DEMO** — `XERO_CLIENT_ID`, `XERO_CLIENT_SECRET`, `XERO_TENANT_ID`, `XERO_WEBHOOK_KEY` + OAuth connect on `/admin/integrations`.  
2. **Stripe test** — `STRIPE_SECRET_KEY` (`sk_test_…`), publishable key, webhook signing secret.  
3. **Gate D** (Prompt 23) — Resend verification send to Hotmail still needs send approval if not already done.  
4. **ABR GUID** (Prompt 25) — optional for commerce but needed for clean onboarding.

**Do not** enable live Stripe (`sk_live_`) or production Xero without explicit owner approval.

---

## Suggested demo script (after credentials)

1. Approved business, verified email → request/auto quote (or staff send).  
2. Accept with deliberate wrong `poAmountCents` → expect **409**; retry with `acknowledgePoMismatch` or matching total.  
3. Pay with Stripe test card / BECS → order `paid` / `awaiting_payment`.  
4. Confirm Xero invoice + PDF path via queue.  
5. Admin **Orders** → Dispatch with carrier + tracking → customer `/account` shows tracking.  
6. Admin refund (test) on paid Stripe order → `refunded`.  
7. Re-POST same Stripe webhook event → `duplicate: true`.

---

## Matrix / tracker updates

- **M1** Stripe saved methods / charge → remains **BLOCKED** (keys) with code **PARTIAL**.  
- **M2** Orders list / dispatch / tracking → **PARTIAL** (API + admin + web customer; mobile screen open; live E2E blocked).  
- Xero / Stripe rows in master tracker → still **Blocked** on secrets; code + queue consumer **Testing**.

---

## Follow-up (stale inventory cleanup)

A post-pass inventory flagged several items that were **already fixed** in Prompt 26 (PO compare, cancel, orders APIs, refunds, Stripe evt idempotency, `withDbTransaction`, CF consumers). Remaining real gaps closed in follow-up:

| Fix | Detail |
| --- | --- |
| CF `queue` on default export | Workers ignore a lone named `queue` export |
| Workers env map | `XERO_*` + `STRIPE_*` copied in `cf-entry` `applyEnv` |
| Accept/invoice idempotency | Skip `invoiceFromQuote` when `order.xeroInvoiceId` set |
| `record_payment` dedupe | `xero_payment_recorded:{orderId}` settings key |
| Decline/cancel → Xero | `decline_quote` job → `setQuoteStatus(DECLINED)` |
| Stripe PI status gate | `ne(status, nextStatus)` before enqueue payment |
| Xero webhook dedupe + JSON guard | `xero_evt:…` + parse try/catch |
| Expiry voucher release | `quote_followups` clears vouchers on expire |
| BECS charge types | `payment_method_types: ['au_becs_debit']` on BECS accept |
| `orders.quote_id` unique | Migration `0003_orders_quote_unique.sql` |

Still **BLOCKED** live: DEMO Xero + Stripe test secrets. Mobile orders screen still open (web account covers MVP).

---

## Stop / approval gate

Prompt 26 implementation work is **complete for code + static tests + this report**.  
**Awaiting owner approval** before: supplying secrets, running live DEMO commerce, or starting the next prompt.
