# WEBSITE GAP ANALYSIS

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`  
**Against:** App Plan v3.1 Stage 1A / 1B website scope

## Closed on this branch (code)

| Gap | Resolution |
| --- | --- |
| Thin customer portal | Multi-page portal with quotes accept, orders, team, sites, printers, downloads, settings |
| No web agent portal | `/agent/portal/*` wired to agents + agent-v31 APIs |
| No sitemap / legal pages | `sitemap.ts`, `/privacy`, `/terms` (interim) |
| Bare `/register` redirect | Landing page with journey copy |
| No web business onboarding | `/account/onboarding` with ABN lookup soft-fail |
| No forgot password | `/forgot-password`, `/reset-password` |
| Product → quote on web | `RequestQuoteButton` |
| Agent earnings could expose `baseCents` | Mapped safe response |
| No agent campaigns GET | Added + portal table |
| Agent marketing outdated | Updated for portal availability |

## Remaining gaps (by priority)

### P0 — External / owner (cannot fake)

| ID | Gap | Blocker |
| --- | --- | --- |
| G1 | Xero quote/invoice/payment sync proof | B1 DEMO secrets |
| G2 | Stripe card/BECS test charges | B2 test keys + webhook |
| G3 | Live ABR Lookup | B3 `ABR_GUID` |
| G4 | Email verification inbox proof | B4 Resend Gate D |
| G5 | Neon apply `0003`/`0004` | B5 owner/ops migrate |
| G6 | Lawyer Privacy/Terms/warranty/agent agreement | Decision 29 / 72 |

### P1 — Engineering remaining

| ID | Gap | Notes |
| --- | --- | --- |
| G7 | Authenticated staging E2E matrix | Needs staging session + migrate |
| G8 | Web Stripe Elements for saving cards | Stripe.js not in web; accept uses saved methods / terms / xero_link |
| G9 | Invite email send | API returns link; no mailer for invites yet |
| G10 | Printer register camera flow on web | List/view present; full register remains app-first |
| G11 | Discount-request list + pin delete APIs | Not in agent-v31 |
| G12 | Staff 2FA enforcement default | Flag off until staff enrol |
| G13 | Continuous price-leak scrape on staging | Local tests exist |
| G14 | Missing catalogue images / SDS | Content / ANSER |

### P2 — Content / deferred

| ID | Gap | Notes |
| --- | --- | --- |
| G15 | ABS postcode polygons for Area Map | Boundaries null by design until supplied |
| G16 | YouTube playlist live data | Key missing |
| G17 | App Store / Play real IDs | Placeholder store links on home |
| G18 | Desktop installer binaries on downloads | Not invented |

## Stage scope guardrails

- Stage 2/3 features intentionally not built
- Mobile/desktop remain separate branches; shared via api-client contracts only
- No production deploy, DNS, or live charges on this task
