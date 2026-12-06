# WEBSITE ROUTE INVENTORY

**Date:** 6 December 2026  
**Branch:** `cursor/website-completion-stage-1a-1b`  
**Status legend:**  
1 Complete and verified · 2 Implemented but not verified · 3 Partially implemented · 4 Missing · 5 Blocked by external dependency

Verified = automated test and/or live journey with backend behaviour proven on this branch. UI-only without API proof stays ≤2.

## Public marketing

| Route | Status | Notes |
| --- | --- | --- |
| `/` | 2 | Live preview renders; catalogue API-backed; mailing DOI needs Resend Gate D for inbox |
| `/products` | 2 | Search + category filters; price privacy asserted in code/tests |
| `/products/[slug]` | 2 | Specs/compat from catalogue; RequestQuoteButton added; images partial |
| `/p/[slug]` | 2 | Short alias |
| `/services` | 2 | Catalogue-backed services |
| `/downloads` | 3 | Titles/list; signed delivery needs auth + R2 assets |
| `/support` | 2 | Public landing |
| `/about` | 2 | Company details from BRAND |
| `/contact` | 2 | Enquiry form |
| `/agent` | 2 | Marketing updated for portal |
| `/agent/apply` | 2 | Steps + web onboarding link |
| `/nexlink` | 2 | Info page |
| `/privacy` | 2 | Interim pending lawyer (dec 29) |
| `/terms` | 2 | Interim pending lawyer (dec 29) |
| `/register` | 2 | Landing → sign-up |
| `sitemap.xml` | 2 | Static + product slugs |
| `robots.txt` | 2 | Preview noindex; prod disallow private paths |

## Auth / growth deep links

| Route | Status | Notes |
| --- | --- | --- |
| `/sign-in` | 2 | Email/password + 2FA totp; forgot link |
| `/forgot-password` | 2 | Better Auth request; needs WEB_URL trusted |
| `/reset-password` | 2 | Token reset UI |
| `/verify-email` | 3 | UX present; Gate D inbox pending |
| `/join/[token]` | 2 | Team invite accept |
| `/mailing-list/confirm/[token]` | 2 | DOI |
| `/mailing-list/unsubscribe/[token]` | 2 | Unsubscribe |
| `/embed/[code]` | 2 | Agent kit; privacy checkbox; no prices |
| `/r/[code]` | 2 | Referral resolve |
| `/s/[code]` | 2 | Share resolve |
| `/q/[code]` | 2 | Printer QR |

## Customer portal

| Route | Status | Notes |
| --- | --- | --- |
| `/account` | 2 | Dashboard + PortalShell |
| `/account/onboarding` | 2 | ABN + business; ABR soft-fail |
| `/account/quotes` | 2 | List |
| `/account/quotes/[id]` | 2 | Accept/decline UI; Stripe add-card deferred to app |
| `/account/orders` | 2 | List |
| `/account/orders/[id]` | 2 | Detail |
| `/account/team` | 2 | Members/invites (invite email not sent — share link) |
| `/account/sites` | 2 | Sites/lines |
| `/account/printers` | 2 | List; full camera register still app-first |
| `/account/downloads` | 2 | Auth library link flow |
| `/account/support` (+ new/[id]) | 2 | Existing tickets |
| `/account/care-guide` | 2 | Ack flow |
| `/account/settings` | 2 | Profile, mailing, 2FA setup, delete |

## Agent portal

| Route | Status | Notes |
| --- | --- | --- |
| `/agent/portal` | 2 | Dashboard gated |
| `/agent/portal/leads` | 2 | List + add |
| `/agent/portal/allocations` | 2 | Nominate + list |
| `/agent/portal/pins` | 2 | Postcode only; no delete API |
| `/agent/portal/campaigns` | 2 | Submit + list |
| `/agent/portal/commissions` | 2 | v3.0 entries |
| `/agent/portal/earnings` | 2 | Safe fields; payout request |
| `/agent/portal/website-kit` | 2 | iframe/link |
| `/agent/portal/news` | 2 | News list |

## Admin

| Route | Status | Notes |
| --- | --- | --- |
| `/admin` | 2 | Dashboard metrics |
| `/admin/approvals` | 2 | Business/agent/trial |
| `/admin/quotes` (+ `[id]`) | 2 | Queue; Xero sync blocked |
| `/admin/orders` | 2 | Dispatch |
| `/admin/rfqs` | 2 | RFQ inbox |
| `/admin/customers` (+ `[id]`) | 2 | Accounts |
| `/admin/catalogue` | 2 | Products |
| `/admin/pricing` | 2 | Price groups |
| `/admin/documents` | 2 | Downloads manager |
| `/admin/videos` | 3 | YouTube key missing |
| `/admin/support` | 2 | Tickets |
| `/admin/equipment` | 2 | QR/equipment |
| `/admin/installed-base` | 2 | Reporting |
| `/admin/fleet` | 2 | Console fleet |
| `/admin/rewards` | 2 | Loyalty |
| `/admin/commissions` | 2 | Agent commission |
| `/admin/allocations` | 2 | Allocations + Area Map postcodes |
| `/admin/campaigns` | 2 | Marketing + agent news |
| `/admin/mailing-list` | 2 | DOI list |
| `/admin/reports` | 2 | Reports |
| `/admin/staff` | 2 | Staff; 2FA flag default off |
| `/admin/integrations` | 5 | Xero/Stripe config UI; live blocked |

## API / meta

| Route | Status | Notes |
| --- | --- | --- |
| `/api/staging-status` | 2 | Connectivity probe |
