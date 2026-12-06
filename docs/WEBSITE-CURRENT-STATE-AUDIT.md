# WEBSITE CURRENT STATE AUDIT

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`  
**Live preview inspected:** https://inkjetprint.vercel.app/  
**Spec reference:** App Plan v3.1 (PDF not in repo; encoded via TECHNICAL-AUDIT, SHARED-DATA-CONTRACTS, FEATURE-COMPLETION-MATRIX, Prompt 24–29 reports)

## Verdict

Stage 1A/1B website **scaffolding and most API contracts already existed**. This completion pass adds missing public SEO/legal surfaces, web onboarding, customer portal depth, agent portal web UI, password reset, quote CTAs, sitemap, and a price-leak fix on agent earnings. Pilot readiness remains blocked by external credentials (Xero DEMO, Stripe test, ABR GUID, Resend Gate D) and Neon migrations `0003`/`0004`.

## What existed before this branch

| Area | State |
| --- | --- |
| Public marketing pages | Home, products, detail, services, about, contact, support, downloads, agent marketing, nexlink |
| Auth | Better Auth email/password, verify-email UX, 2FA verify on sign-in |
| Customer `/account` | Single dashboard page (quotes/orders/trials/RFQs/printers/rewards) + support + care-guide |
| Admin | Broad staff UI for approvals, quotes, catalogue, pricing, fleet, allocations/area map, etc. |
| API | Public catalogue (price-stripped), sales, library, agents v3.0, agent-v31 routes, webhooks, growth/embed |
| DB | Auth/core/catalogue/sales/equipment/engage + agent-v31 schema (migrations pending on Neon) |
| Preview | Vercel web preview live; API via Worker when `API_URL` set |

## What this branch adds (implementation)

- Customer portal routes: quotes (+ detail/accept), orders, team, sites, printers, downloads, settings (2FA/delete), onboarding
- Agent portal under `/agent/portal` (dashboard, leads, allocations, pins, campaigns, commissions, earnings, website kit, news)
- Forgot/reset password pages
- Product `RequestQuoteButton` for approved customers
- `/privacy`, `/terms` interim pages; footer links; sitemap; robots sitemap/host
- `/register` landing (not bare redirect)
- api-client agent v3.1 methods + campaigns GET
- Earnings API strips `baseCents` (customer sell price)

## Spec PDF

**Not found in repository.** Work proceeds from in-repo v3.1 artefacts and Prompt reports. Owner should place the official PDF under `docs/` when available.

## Live vs local

Live preview matches the public marketing experience (hero, featured catalogue from API, category filters, no public prices, mailing DOI form, agent CTA). Authenticated portal depth on preview depends on `API_URL` pointing at the staging Worker; without it, account/admin fail with API-unavailable messaging (by design).

## Integrations

| Integration | Code | Live proof |
| --- | --- | --- |
| Neon | Staging DB | Migrations 0003/0004 not applied (B5) |
| Cloudflare Worker API | Staging URL documented | Health available when deployed |
| R2 | Partial catalogue media | 25 images still missing |
| Resend | Wired | Gate D inbox verification pending |
| ABR | Soft-fail without GUID | Blocked B3 |
| Xero DEMO | Service + webhooks | Blocked B1 |
| Stripe test | Service + webhooks | Blocked B2 |
| YouTube | Service stub | Key missing; tsc debt |

## Security notes observed

- Public catalogue strips money fields; web `assertNoPublicPrices` fail-closed
- Admin/account gates are client redirect + server `require*` — no Next middleware cookie gate historically; `proxy.ts` now also references `/agent/portal`
- Area Map is staff-only API; postcode-only payload; ABS polygons deferred
- Agent earnings previously could leak `baseCents` — fixed on this branch
