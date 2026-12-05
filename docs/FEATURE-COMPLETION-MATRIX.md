# Feature completion matrix — App Plan v3.1

**Date:** 5 December 2026 (updated Prompt 26)  
**Branch:** `cursor/master-architecture-prompt-00`  
**Rule:** COMPLETE only if implemented **and** tested. UI presence alone is never COMPLETE.

Status: **COMPLETE** · **PARTIAL** · **UI ONLY** · **NOT STARTED** · **BLOCKED** · **DEFERRED**  
Priority: **P0** · **P1** · **P2** · **P3**

Full narrative: `docs/PROMPT-24-MASTER-GAP-ANALYSIS.md` · Stage 1A: `docs/PROMPT-25-STAGE-1A-COMPLETION-REPORT.md` · Commerce: `docs/PROMPT-26-COMMERCE-INTEGRATION-REPORT.md`.

---

## Matrix

| ID | Feature | Spec | Status | Prio | Code locations | DB | API | UI | Tests | Missing / blocker | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | Email/password auth + sessions | §04 | PARTIAL | P0 | `apps/api/src/auth.ts` | user, session, account | `/api/auth/*` | web/mobile/desktop sign-in | Local E2E auth PASS | Staging session cookie/bearer matrix | M |
| A2 | Email verification (Resend) | §04 | PARTIAL | P0 | `services/email/*`, `verify-email` | verification | Better Auth send/verify | web verify-email + account banner | Unit + Worker send log; inbox click PENDING | Gate D owner approval | S |
| A3 | Staff/admin 2FA enforcement | §20 / E12 | PARTIAL | P0 | `REQUIRE_STAFF_2FA` + actor.twoFactorEnabled | two_factor | requireStaff/Admin | Better Auth UI | stage-1a static | Default off until staff enrol; owner enables flag | S |
| A4 | Expo / bearer mobile auth | §04 | PARTIAL | P1 | auth plugins | session | bearer | mobile auth | Not device-proven | EAS build | M |
| B1 | ABN checksum validation | onboard | PARTIAL | P1 | `@ijp/shared` + onboarding | businesses | `/v1/onboarding/business` | register/sign-up | Local onboarding PASS | — | S |
| B2 | ABR live Lookup | onboard | BLOCKED | P1 | `services/abn.ts` soft-fail | — | `GET /v1/abn/:abn` → 503 code | register | Soft-fail tested | `ABR_GUID` Worker secret | S |
| B3 | Business awaiting_approval → approved | §15 | PARTIAL | P1 | account + admin | businesses, members | onboarding + admin approvals | admin/approvals | Local awaiting_approval; area gate | Staging approve + price group | M |
| C1 | RBAC requireCan / loadActor | §04 | PARTIAL | P0 | `lib/context.ts`, shared roles | members, staff | all `/v1` | — | permissions + stage-1a | Authenticated staging suite | M |
| C2 | Team invites + member roles | §08 | PARTIAL | P1 | account + team routes | invites, members, team_* | `/business/invites`, team | mobile team; join token | Thin | Invite email + UI proof | M |
| C3 | staffAreas enforcement | §15 | PARTIAL | P0 | requireStaff(area) on approvals/quotes/trials | staff | admin | admin staff | stage-1a static | Empty areas = unscoped; assign areas for least privilege | S |
| D1 | Public catalogue no prices | §02 / §04.1 | PARTIAL | P1 | public.ts, web products | products, categories | catalogue GETs | web/mobile shop | price-privacy + stage-1a live PASS | 25 images; continuous scrape | M |
| D2 | Server pricing / get-my-price | §05.3 | PARTIAL | P1 | pricing.ts, sales | price_* | `/prices`, get-my-price | mobile product | Shared unit tests | Approved biz + staging | M |
| D3 | Compatibility + spare parts | catalogue | PARTIAL | P2 | schema + seed | compatibility, spare_parts | public/admin | mobile spare-parts | Seed present | Customer spare-parts policy (dec 31) | M |
| D4 | R2 catalogue media | infra | PARTIAL | P1 | r2-media, storage | products.image_key | `/media/catalogue/**` | web image map | r2-media.test; Prompt 22 | 25 missing assets | M |
| E1 | Quote create / list / detail | §05 | PARTIAL | P1 | sales.ts | quotes | `/quotes*` | mobile/web/admin | Gated without approval e2e | Staging full path | M |
| E2 | Quote accept + PO + Stripe idempotency | §05–06 | PARTIAL | P0/P1 | sales accept path | quotes, orders | accept | mobile quotes | Code fixed #1/#4 | Stripe keys; concurrency on Worker | L |
| E3 | Quote decline / rerequest | §05 | PARTIAL | P1 | sales.ts | quotes, vouchers | decline, rerequest | mobile | Code guards | Staging | S |
| E4 | RFQ workflow | §05.4 | PARTIAL | P1 | sales + admin rfqs | rfqs | `/rfqs` | mobile rfq; admin | Thin | Staging | M |
| E5 | Xero contacts/quotes/invoices/webhooks | §05.6 | BLOCKED | P1 | services/xero.ts | settings | webhooks + admin integrations | admin integrations | BLOCKED e2e | DEMO credentials | L |
| E6 | Area-check before quote | §14.12 / §05.2 | NOT STARTED | P3 | areaCheck stub | — | call site only | — | Stub always house | Phase 5 schema | XL |
| F1 | Trials / samples | sales | PARTIAL | P1 | sales + admin; GET list; 21-day dueOn | trials | `/trials` GET/POST | mobile trial + web account | stage-1a static; notify on status | Staging dispatch E2E | M |
| G1 | Printer register + warranty rules | §09 / dec 50 | PARTIAL | P1 | printers + warranty.ts | equipment, warranty_registrations | printers register | mobile register; admin | Shared warranty tests; claim fix | Device camera; PDF | L |
| G2 | QR tags | §09 | PARTIAL | P2 | printers + web/mobile q | equipment | QR resolve | `q/[code]` | Thin | Device scan | S |
| H1 | Downloads library access | §10.3 | PARTIAL | P2 | library.ts | documents, download_logs | library | web/mobile downloads | Access logic unproven staging | assets on R2; SDS | L |
| H2 | Support tickets | §10 | PARTIAL | P1 | support in admin/account | support_tickets | admin/account support | web account support; mobile | Thin | Staging reply loop | M |
| H3 | Care guide ack | §10.1 | PARTIAL | P1 | account care-guide | members | care-guide-ack | web/mobile | Merged #6 | Copy fix dec 49 | S |
| H4 | Videos / watch / upload | §11 | PARTIAL | P2 | library/growth | videos, gallery | videos | mobile watch/upload; admin | YouTube key missing | Hosting + rewards e2e | L |
| I1 | Customer web `/account` | portal | PARTIAL | P1 | account pages | many | account/sales | web account | Thin | Staging session | M |
| I2 | Customer mobile Stage 1A | §07 | PARTIAL | P1 | apps/mobile | many | api-client | five tabs + routes | No device E2E | EAS + smoke | L |
| J1 | Agent apply / dashboard / leads | §14.1–14.5 | PARTIAL | P2 | agents.ts, agent-leads | agent_profiles, leads | agents | mobile agent; web apply | Thin | Staging approve agent | L |
| J2 | Referral links + website kit embed | §14.6 | PARTIAL | P2 | growth + embed | referral_links, leads | growth | `/embed/[code]` | Framing docs | Spam Act proof | M |
| J3 | Commission entries (v3.0) | §14 | PARTIAL | P2 | agents + workers | commission_entries | agents/admin | admin commissions | No paid-invoice proof | Xero paid webhook | L |
| K1 | Allocations | §14.7 | NOT STARTED | P3 | contracts only | — | — | — | — | Schema + decisions 58–61 | XL |
| K2 | Consumables discount requests | §14.8 | NOT STARTED | P3 | — | — | — | — | — | Admin-only (67) | L |
| K3 | Payouts | §14.9 | NOT STARTED | P3 | — | — | — | — | — | Xero bill (63) | L |
| K4 | Area pins | §14.10 | NOT STARTED | P3 | — | — | — | — | — | Caps 64/69 | L |
| K5 | Agent campaigns | §14.11 | NOT STARTED | P3 | ≠ marketing campaigns | — | — | — | — | Materials + Spam Act | L |
| K6 | Area Map admin | §14.13 | NOT STARTED | P3 | — | postal_areas… | — | — | — | Decision 70 | L |
| L1 | Admin dashboard metrics | §15 | PARTIAL | P1 | admin page | many | admin reports | `/admin` | Merged #8 claims live | Staging proof | M |
| L2 | Approvals inbox | §15 | PARTIAL | P1 | admin/approvals | various | admin approvals | approvals | Thin | Staging multi-type | M |
| L3 | Admin catalogue/pricing/customers | §15 | PARTIAL | P1 | admin pages | catalogue/sales | admin | admin/* | Thin | Content + pricing audit | M |
| L4 | Fleet / installed base | §09.8 | PARTIAL | P2 | admin fleet | equipment, gateways | admin | fleet pages | Opt-in share only | Device share proof | M |
| L5 | Staff management | §15 | PARTIAL | P2 | admin/staff | staff | admin | staff page | — | 2FA + areas | M |
| M1 | Stripe saved methods / charge | §06 | BLOCKED | P1 | stripe.ts + accept idempotency + refund test gate | payment_methods | payments + webhooks | mobile payments | BLOCKED live | Test keys (`sk_test_`) | L |
| M2 | Orders list / dispatch / tracking | §15 | PARTIAL | P2 | accept→order; GET list/detail; admin patch/refund | orders | GET/PATCH admin + customer | admin `/orders` + account Orders | Static commerce PASS | Live E2E + mobile screen | L |
| M3 | Trade-ins | sales | PARTIAL | P2 | sales trade-in | trade_ins | sales | mobile trade-in | Thin | Staging | M |
| M4 | Returns | §10 | PARTIAL | P2 | support tickets | support_tickets | support | support UI | Thin | Returns taxonomy | M |
| N1 | Printer Console API + mobile | §09.5 | PARTIAL | P2 | console.ts, printer-net | console_* | console | mobile console | Protocol unit only | Device + Soft AP | XL |
| N2 | Site Gateway | §09.6 | PARTIAL | P2 | gateway routes + desktop | gateways | gateway token | desktop Gateway | Heartbeat unproven | Always-on PC | L |
| N3 | NexLink / Xonnect / Net Commander | §09.4 | PARTIAL | P2 | software.ts + desktop | software_download_checks | software | mobile/desktop software | Never store keys OK | ANSER files hosting (41) | L |
| N4 | Desktop app build | §09.7 | BLOCKED | P2 | apps/desktop | — | — | desktop pages | cargo MSVC missing | VS Build Tools; signing later | L |
| O1 | In-app inbox + templates | §13 | PARTIAL | P1 | notifications | notifications, templates | inbox | mobile inbox | Seed templates | Trigger coverage | M |
| O2 | Push notifications | §13 | PARTIAL | P2 | push service | push_tokens | push-token | mobile/desktop | None device | EAS token | L |
| O3 | Mailing list DOI | §13.4 | PARTIAL | P1 | growth.ts | mailing_list | subscribe/confirm/unsub | web mailing | e2e DOI PASS local | Staging + Resend | S |
| O4 | Marketing campaigns (staff) | §13 | PARTIAL | P2 | workers + admin | campaigns | admin campaigns | admin | — | ≠ agent_campaigns | M |
| P1 | Audit log | §20 | PARTIAL | P1 | audit_log writes | audit_log | admin audit | admin | Thin | Coverage audit | M |
| P2 | Price privacy ground rule | ground #1 | PARTIAL | P0 | public + pricing | — | catalogue/prices | all public | Local PASS | Continuous staging scrape | S |
| P3 | Legal Privacy/Terms pages | dec 29 | NOT STARTED | P2 | — | agreements tables exist | — | **no public pages found** | — | Lawyer copy | M |
| P4 | Agreements acceptances | legal | PARTIAL | P2 | schema | agreements* | partial | thin | — | Wire to onboarding | M |
| Q1 | Zero-cost staging (Neon/Worker/KV/Queues) | §18 | PARTIAL | P0 | cf-entry, wrangler, neon | Neon | Worker URL | Vercel Preview | Prompt 21 report | Files R2 private path | M |
| Q2 | CI typecheck/test | §18 | PARTIAL | P1 | `.github/workflows/ci.yml` | — | — | — | CI historically green | Enable live URL when stable | S |
| Q3 | Production deploy / main merge | release | DEFERRED | P3 | — | — | — | — | Forbidden now | Owner gate | — |
| Q4 | AWS staging | archive | DEFERRED | P3 | infra/aws-staging | — | — | — | Spend not approved | Keep archive only | — |
| R1 | Shared unit tests (pricing/warranty/roles) | — | COMPLETE | — | packages/shared | — | — | — | 22 tests | Maintain | — |
| R2 | Protocol byte-exact tests | §09 | COMPLETE | — | packages/protocol | — | — | — | 13 tests | Real SPH later | — |
| R3 | Stage 2+ (Care, calculators, NZ, marketplace…) | BUILD-STATUS | DEFERRED | P3 | — | — | — | — | — | After Stage 1 | XL |

---

## Roll-up counts (approx.)

| Status | Count |
| --- | --- |
| COMPLETE | 2 (shared + protocol unit suites only) |
| PARTIAL | Majority of Stage 1A surfaces |
| BLOCKED | ABR live, Xero DEMO, Stripe test, desktop MSVC, (email Gate D until approved) |
| NOT STARTED | v3.1 agent block, orders UX, staff 2FA enforce, staffAreas, legal pages, area-check real |
| DEFERRED | Production, AWS, Stage 2/3 |
| UI ONLY | None labelled purely UI-only after inspection — screens generally call APIs; **runtime unproven** → PARTIAL |

---

## How to update

When a feature moves status: update this matrix **and** `docs/MASTER-IMPLEMENTATION-TRACKER.md` in the same PR. Never mark COMPLETE without naming the test evidence (CI run, e2e-http case, or staging checklist item).
