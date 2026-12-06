# WEBSITE STAGE 1B REPORT

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`

## Stage 1B website acceptance

| Criterion | Result |
| --- | --- |
| Customer quote accept + payment route UI | **PASS (code)** — Stripe/Xero live **BLOCKED** |
| Invoice / payment sync | **BLOCKED** B1/B2 |
| Stripe saved cards / BECS test | **BLOCKED** B2; web has no Stripe.js Elements yet (uses saved methods / terms / xero_link) |
| Webhooks signature + idempotency | **PASS (code exists)** — live proof blocked |
| Agent allocations / pins / campaigns / payouts | **PASS (code + portal UI)** — Neon `0004` migrate required for staging |
| Agent website kit embed | **PASS (existing + retained)** |
| Area Map staff-only postcodes | **PASS (admin allocations page + API)** — polygons deferred |
| Automatic quote rules | **PASS (shared/API code)** — staging proof pending |
| Consumables discount approvals | **PASS (API + admin paths)** — agent list of requests still thin |

## Newly implemented (1B web)

- `/agent/portal/*` for dashboard, leads, allocations, pins, campaigns, commissions, earnings, website kit, news
- api-client agent v3.1 methods + `GET /agents/campaigns`
- Safe earnings payload (no `baseCents`)
- Quote accept flow on web with PO upload and pay method selection

## Explicitly not claimed complete

Live Xero invoice sync, Stripe test charge, paid-invoice commission, ABS map geometry, lawyer-final agent agreement (dec 72).
