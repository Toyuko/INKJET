# Master implementation tracker

**Statuses:** Not started · In progress · Awaiting integration · Testing · Blocked · Completed  
**Updated:** 4 December 2026 (PROMPT 10 central integration review)  
**Spec:** v3.1  
**Live agent status / branches / PRs:** `docs/AGENT-INTEGRATION-TRACKER.md`

Legend: Stage 1A code is **written**; runtime bootstrap proven locally. Phase 2 security fixes land in **PR #1** (Awaiting integration — merge first). v3.1 agent features (§14.7–14.13) remain **Not started** / Phase 5. All nine PRs reviewed; **do not merge without coordinator approval**.

---

## Bootstrap (blocks everyone)

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Monorepo sync to GitHub | — | 00 | Completed | — | — | — | — | — |
| Architecture / ownership / contracts docs | — | 00 | Completed | — | — | — | — | — |
| `pnpm install` + typecheck | 18 | 01 / 09 | Completed | Sync | — | — | typecheck green (8/8) | Peer warnings remain (see audit) |
| First Drizzle migration + seed | 19 | 01 | Completed | Install | `drizzle/0000_*.sql` + 67 tables | — | migrate/seed green | Commit migration files |
| Local Docker stack (Postgres/Valkey/MinIO/Mailpit) | 18 | 01 / 09 | Completed | Install | — | `/health` `{"ok":true}` | smoke | Host PG on 5432 → compose uses **5433**; MinIO image → `pgsty/silo` |

---

## Agent 01 — Backend / DB / Auth

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Better Auth (email, verify, 2FA, Expo, bearer) | 04 | 01 | Testing | SMTP | auth tables | `/api/auth/*` | auth flows | SMTP credentials |
| RBAC `loadActor` / `requireCan` | 04 | 01 | Testing | — | members/staff | all `/v1` | permission suite | Harden decline/accept paths |
| Quote accept idempotency | 05–06 | 01/04 | Awaiting integration | PR #1 (+ #4 rebase) | quotes/orders | accept + Stripe | security.test + concurrency | Atomic accept + `idempotencyKey` in #1; merge #4 carefully |
| Quote decline state + `requireCan` | 05 | 01/04 | Awaiting integration | PR #1 | quotes/vouchers | decline | permission tests | Fixed in #1 (`requireCan` + open-status guard) |
| Admin settings secret lock-down | 20 | 01/08 | Awaiting integration | PR #1 | settings | admin settings | staff-vs-admin | `requireAdmin` on secret keys in #1 |
| Xero OAuth `state` CSRF fix | 05.6 | 01/04 | Awaiting integration | PR #1 | settings | xero callback | OAuth test | State stored + verified in #1 |
| Mailing-list re-opt-in fix | 13.4 | 01/06 | Awaiting integration | PR #1 (+ #6 UX) | mailing_list | growth subscribe | Spam Act test | Re-DOI in #1; UX in #6 |
| Trusted-proxy IP for rate limits | 20 | 01 | Awaiting integration | PR #1 | — | public/growth | bypass test | Trusted-proxy IP helpers in #1 |
| Printer claim before approval | 09 | 01/05 | Awaiting integration | PR #1 (`0001`) | equipment | register/claim | squat test | Deferred `businessId` + migration `0001` |
| Enforce staff/admin 2FA | 20 | 01 | Not started | Auth | two_factor | auth gates | auth tests | Available but not required |
| Enforce or remove `staffAreas` | 15 | 01/08 | Not started | — | staff | admin middleware | area tests | Areas unused |
| OpenAPI documentation | 18 | 01 | Not started | Routes stable | — | OpenAPI | contract tests | — |
| v3.1 schema (allocations, pins, …) | 14.7–14.13, 19 | 01 | Not started | Contracts | new tables | — | migrations | — |
| Area-check service + quote gate | 14.12, 05.2 | 01/07 | Not started | Schema | area_checks | internal + staff | unit + API | — |
| Audit log / rate limits / signed downloads | 20 | 01 | In progress | Storage | audit_log | uploads/downloads | security pack | Runtime proof |

---

## Agent 02 — Customer mobile

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Five-tab navigation + auth | 07 | 02 | Testing | Auth API | — | account | device | Dev build |
| Fix dead deep-link routes | 13 | 02 | Awaiting integration | PR #2 | — | mobile routes | link audit | Routes added in #2 — device smoke still open |
| Home / shop / product (no client prices) | 07.1–07.2 | 02 | Testing | Catalogue API | — | public/prices | UI | Assets upload |
| Quotes / RFQ / trial / trade-in | 07.3–07.6 | 02 | Testing | Sales API | — | sales | e2e | Stripe sheet |
| My Printers + register | 07.5, 09 | 02 | Testing | Printers API | equipment | printers | device | Camera |
| Printer Console mobile | 09.3–09.5 | 02/05 | Testing | printer-net | console_* | console | device | Native module + entitlements |
| Support / care guide / tickets | 10 | 02/06 | Testing | Support API | tickets/docs | support/library | UI | Offline pack 1B |
| Account / team / rewards / video | 07.7, 08, 11–12 | 02/06 | Testing | APIs | engage | various | UI | Push tokens |
| Agent portal mobile (v3.0) | 14 | 02/07 | Testing | Agents API | agent_* | agents | UI | — |
| Agent portal mobile (v3.1) | 14.7–14.11 | 02/07 | Not started | v3.1 APIs | new | new | UI | Schema |

---

## Agent 03 — Website / catalogue

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Public site pages + SEO | 02, 07 web | 03 | Testing | Catalogue | products | public | lighthouse | Content; metadataBase uses clean `WEB_URL` |
| Price privacy on web | 04.1, 05 | 03/09 | In progress | — | — | public | scrape tests | Guard on `publicGet`; scrape suite still Agent 09 |
| Customer `/account` | portal | 03 | Testing | Auth | — | account/sales | e2e | Quotes + printers + console + rewards; ordering in app |
| Agent embed `/embed/[code]` | 14.6 | 03/07 | Testing | Growth API | referral/leads | growth | embed | `frame-ancestors *`; noindex; Spam controls |
| `.well-known` AASA / assetlinks | — | 03 | Testing | — | — | static | — | Apple Team ID / SHA-256 |

---

## Agent 04 — Commerce / Xero / Stripe

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Pricing engine | 05.3 | 04 | Testing | Price tables | catalogue price_* | `/prices` | unit (shared) | Demo company |
| Quote workflow + follow-ups | 05, 05.7 | 04 | Awaiting integration | PR #4 (after #1) | quotes | sales | integration | Review route in #4; accept race fixed in #1 |
| RFQ / PO attach | 05.4–05.5 | 04 | Testing | Storage/Xero | rfqs/quotes | sales | integration | — |
| Xero contacts/quotes/invoices/webhooks | 05.6 | 04 | Awaiting integration | PR #4 | settings + ids | integrations | webhook tests | DEMO draft helpers; OAuth tokens still empty |
| Stripe saved cards / BECS / webhooks | 06 | 04 | Awaiting integration | PR #4 | payment_methods | payments | webhook tests | Idempotency helpers; `sk_test_` still empty |
| Orders list + dispatch/tracking | 15 | 04/08 | Not started | Orders | orders fields | GET orders / admin | e2e | Missing UX |
| Consumables discount block + v3.1 exceptions | 12, 14.8, 14.11 | 04 | Not started | Allocations | contract_prices | pricing | financial tests | v3.1 schema |
| Area-check before quote | 05.2, 14.12 | 04/07 | Not started | Area service | — | sales | tests | 01/07 |

---

## Agent 05 — Printer / desktop

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| `@ijp/protocol` NexGen V2.3.1 | 09 | 05 | Testing | — | — | — | byte tests + PROTOCOL-LAB.md | Real SPH (dec 39) |
| Printer Console (multi-device list) | 09.5 | 05 | Testing | API | console_printers | console | LAN status without Soft AP pw | Soft AP password (47); SPH |
| Site Gateway | 09.6 | 05 | Testing | Desktop | gateways | gateway | status-upload only verified | Always-on PC; cargo |
| Desktop app sections | 09.7 | 05 | Testing | API | — | various | TS UI progressed | cargo missing on host |
| Xonnect / NexLink / Net Commander | 09.4 | 05 | Testing | Files hosted | software_* | software | device checks | ANSER OK (41); never store keys |
| Signed installers + updater | 48 | 05/09 | Not started | Certificates | — | — | release | Certs in IJP name — do not invent |

---

## Agent 06 — Support / rewards / notifications

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Support tickets / returns | 10 | 06 | Testing | — | support_tickets | support | e2e | — |
| Care guide + ack | 10.1 | 06 | Testing | — | members.careGuideAckAt | account | UI | Guide PDF wording (49); web + mobile ack shipped |
| Downloads library access | 10.3 | 06 | Testing | S3 assets | documents | library | access tests | SDS (22); assets:upload |
| Video upload + rewards | 11–12 | 06 | Testing | Video host | videos/vouchers | videos/rewards | e2e | Hosting creds |
| Loyalty / referral credit | 12.2–12.3 | 06 | Testing | Paid invoices | loyalty_*, credit_ledger | workers | financial | Xero paid events |
| Push + inbox + email templates | 13 | 06 | Testing | EAS/SMTP | notifications | notify | device | Tokens; seed covers N001–N050 + staff ops codes |
| Mailing list double opt-in | 13.4 | 06/03 | Testing | SMTP | mailing_list | growth | e2e | UI aligned; API re-opt-in clear → Agent 01 |

---

## Agent 07 — Agent portal (v3.1)

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Apply / dashboard / leads / commissions (v3.0) | 14.1–14.5 | 07 | Awaiting integration | PR #7 | agent_* | agents | e2e | v3.0 only — no new schema |
| Website kit attribution | 14.6 | 07/03 | Awaiting integration | PR #7 | leads/links | growth/embed | e2e | — |
| Allocated companies | 14.7 | 07 | Not started | Schema (**Phase 5**) | allocations | agents/admin | e2e | Decisions 58–61, 72 — **do not mark complete** |
| Consumables credit | 14.7 | 07/04 | Not started | Paid invoices | commission_entries | workers | financial | Rate (58) |
| Consumables discount requests | 14.8 | 07/04 | Not started | Allocations | discount_requests | agents/admin | e2e | Admin-only (67) |
| Earnings + payouts | 14.9 | 07/04 | Not started | Ledger | payout_requests | agents/admin | financial | Xero bill setup (63) |
| Enquiry pins | 14.10 | 07 | Not started | postal_areas (**Phase 5**) | area_pins | agents | e2e | Caps (64, 69) — deferred |
| Advertising campaigns | 14.11 | 07 | Not started | Materials (**Phase 5**) | agent_campaigns | agents/admin | e2e | ≠ marketing campaigns — deferred |
| Area check UX for agents | 14.12 | 07 | Not started | area_checks (**Phase 5**) | — | agents | e2e | Reply SLA (68) — deferred |

---

## Agent 08 — Administration

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Admin dashboard (real metrics) | 15 | 08 | Awaiting integration | PR #8 | many | admin reports | UI | Live counts in #8 — no hardcoded demos |
| Approvals inbox | 15 | 08 | Awaiting integration | PR #8 | various | admin approvals | e2e | Allocations/pins/campaigns/payouts still Phase 5 |
| Quotes / customers / catalogue / pricing | 15 | 08 | Testing | — | — | admin | e2e | Do-not-quote banner |
| Fleet / installed base | 09.8, 15 | 08 | Testing | Share status | equipment/gateways | admin | UI | Opt-in only |
| Support / rewards / mailing list admin | 15 | 08 | Testing | — | — | admin | UI | — |
| Agent admin + Area Map | 14.13, 15 | 08 | Not started | pins/campaigns/postal | new | admin map | security | Decision 70 |
| Settings + audit views | 15, 20 | 08 | Testing | — | settings/audit_log | admin | UI | — |

---

## Agent 09 — QA / release

| Feature | Spec | Owner | Status | Dependencies | Database | API | Testing | Blockers |
|---|---|---|---|---|---|---|---|---|
| Shared + protocol unit tests | — | 09 | Completed | Install | — | — | `pnpm test` 35/35 | — |
| Permission + price-leak suite | 20, Stage 1 | 09 | Awaiting integration | PR #9 | — | public/prices | harness (live HTTP skipped) | Needs `IJP_API_BASE_URL` for live cases |
| Financial tests (GST, vouchers, commission, credits) | 05, 12, 14 | 09 | Not started | Demo Xero | — | sales | automated | Keys |
| Security pack (tenancy, Area Map, downloads, cloud control) | 20 | 09 | Awaiting integration | PR #9 (+ #1) | — | — | static + skipped live | Flip `IJP_AGENT01_SECURITY_BATCH=1` after #1; Area Map still Phase 5 |
| E2E mobile/web/desktop smoke | Stage 1 | 09 | Not started | Builds | — | — | e2e | Devices |
| CI/CD + staging/prod + backups | 18, 20 | 09 | Blocked | PR #9 workflow | — | — | Actions | **GitHub billing lock** — jobs never start |
| Stage 1 acceptance / release readiness | 17, 22 | 09 | Not started | All critical | — | — | checklist | Do not declare ready early |

---

## Status roll-up

| Bucket | Count (approx.) |
|---|---|
| Completed | PROMPT 00 docs/sync + **PROMPT 01 Phase 1 bootstrap** (install, migrate, seed, typecheck, package tests, web build, `/health`) |
| Awaiting integration | **PRs #1–#9** (PROMPT 10 reviewed; merge sequence approved pending) |
| Testing (code written, runtime partially proven) | Majority of Stage 1A/3.0 feature surfaces on agent branches |
| Blocked | **GitHub Actions billing lock**; Xero DEMO / Stripe test credentials empty; Rust/`cargo` absent; API production `tsc` emit |
| Not started | All v3.1 §14.7–14.13 (Phase 5); orders admin UX; OpenAPI; signing; financial E2E; Stage 1 acceptance |

### PROMPT 10 integration review log (4 Dec 2026)

| Check | Result |
|---|---|
| PRs #1–#9 open, targeting `cursor/master-architecture-prompt-00` | Yes — each 2 commits ahead / 10 behind |
| Merge conflicts vs base | **Tracker doc only** (`AGENT-INTEGRATION-TRACKER.md`) |
| Hard code conflicts across PRs | `#1↔#4` sales/stripe/admin; `#3↔#6` web account page |
| Local typecheck/tests (worktrees) | 01 security 5/5; 02/03/06/07/08 typecheck OK; 04 shared 25; 05 protocol 13/13; 09 typecheck 8/8 + harness (9 skips) |
| GitHub Actions | Billing lock — jobs not started |
| Agent 07 v3.1 | Correctly **Not started** / Phase 5; no db schema in #7 |
| Auto-merge | **Deferred** — awaiting explicit approval |

### Phase 1 validation log (4 Dec 2026)

| Check | Result |
|---|---|
| Node / pnpm | Node **26.12.1**, pnpm **10.18.0** |
| `pnpm install` | OK (lockfile generated); peer warnings: better-auth↔drizzle-orm, desktop react 19.2 vs 19.3 |
| Docker stack | Postgres 16, Valkey, Mailpit, MinIO-compatible (`pgsty/silo`) up |
| `db:generate` / `db:migrate` / `db:seed` | OK — 67 tables; seed 9 categories / 55 products / 48 spare parts / 140 docs / 98 videos / 50 templates |
| `pnpm typecheck` | OK — 8/8 packages |
| `pnpm test` | OK — shared 22 + protocol 13 |
| Lint | No workspace lint scripts defined |
| `pnpm --filter @ijp/web build` | OK |
| `pnpm --filter @ijp/api build` | **Fail** — `tsconfig.build.json` NodeNext requires `.js` extensions; packages export raw `.ts` (Agent 01) |
| API `/health` | OK — `{"ok":true,"version":"3.0.0"}` via `tsx` |
| `cargo check` | **Not run** — Rust toolchain absent on this host (Agent 05/09) |
| Secrets in git | None committed; `.env` / `.env.local` gitignored |
| `pnpm audit --prod` | 25 vulns (5 high) — drizzle-orm &lt;0.45.2, nodemailer, etc. → Agent 01/09 |

Agents must update this file when starting/finishing work or hitting blockers.
