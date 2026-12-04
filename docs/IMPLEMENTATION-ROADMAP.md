# Implementation roadmap

**Spec:** v3.1 · **Method:** parallel agents under PROMPT 00 ownership  
**Rule:** No Stage 2/3 scope. Do not rebuild working modules.

Timeline weeks are relative to bootstrap day 0 (after docs landed). Commercial cost estimates for Robin are **out of band** — this roadmap is technical sequencing only.

---

## Phase 0 — Architecture lock (PROMPT 00) · Done

- Sync Drive monorepo into GitHub workspace  
- Publish audit, architecture, ownership, API standards, data contracts, tracker, decisions  
- **Gate:** Agents 01–09 start only against these docs  

---

## Phase 1 — Bootstrap · Week 0–1 · Owners 01 + 09 · **Done (PROMPT 01)**

1. `pnpm install` (Node 26.12.1, pnpm 10.18.0) — **done**  
2. `npx expo install --fix` in `apps/mobile` — **done** (SDK 58 package alignment; splash via `expo-splash-screen`)  
3. `pnpm db:up` → `db:generate` → `db:migrate` → `db:seed` — **done** (host Postgres conflict → compose port **5433**; MinIO Hub image gone → `pgsty/silo`)  
4. `pnpm typecheck` + `pnpm test` — **done** (8/8 typecheck; 35 package tests)  
5. `cargo check` in `apps/desktop/src-tauri` — **blocked** (Rust not installed on bootstrap host)  
6. Version-drift / bootstrap fixes recorded in tracker + technical audit — **done**  

**Exit (met):** API `/health` green locally; migrations applied; shared/protocol tests pass.  
**Carry to Phase 2 / Agent 01–09:** API production `tsc` emit, Rust desktop check, dependency audit upgrades (drizzle ≥0.45.2 for better-auth peer + GHSA), high-risk security batch.

---

## Phase 2 — Stage 1A vertical slice · Weeks 1–4

Parallel after Phase 1:

| Stream | Focus |
|---|---|
| 01 | Auth hardening, RBAC tests; **security batch**: quote accept/decline atomicity, admin settings `requireAdmin`, Xero OAuth state, mailing-list re-opt-in, trusted-proxy IPs, printer claim squat |
| 03 | Public site without prices; SEO basics; embed framing |
| 04 | Quote **review** path + Xero **demo** draft/SENT quotes; price-leak tests with 09 |
| 02 | Sign-up/ABN, shop browse, quote request, printer register (serial + label photo) |
| 08 | Approvals inbox, quote queue, customer approval, real dashboard metrics |
| 06 | Care guide screens, support ticket create, notification templates seed |
| 07 | Agent apply + leads (existing); no v3.1 tables yet |
| 05 | Console read-only status on device where possible; protocol lab plan |
| 09 | Permission + price-privacy automated suite; staging skeleton |

**Exit (1A pilot readiness):** 5–10 customers + 2–3 agents can sign in, browse, request reviewed quotes, register printers, staff can approve — on staging with demo Xero / test Stripe.

---

## Phase 3 — Stage 1A harden + commerce · Weeks 3–6

- Auto-quote rules remain off or limited until pricing confidence (1B)  
- Warranty certificate PDF generation proven  
- Stripe SetupIntent + accept-with-saved-card on test mode  
- Library downloads with signed URLs + watermark  
- Mailing list double opt-in  
- Admin catalogue/pricing CRUD audited  

**Exit:** Stage 1A pilot complete; defects triaged; no public price leaks.

---

## Phase 4 — Stage 1B platform · Weeks 6–9

| Stream | Focus |
|---|---|
| 04 | Automatic quotes under limit; Stripe BECS; order status/dispatch fields |
| 05 | Site Gateway production path; desktop packaging (signing may continue) |
| 02/05 | Soft AP join + start/stop with permission; offline console behaviour |
| 06 | Offline docs pack; video resumable upload; loyalty from paid invoices |
| 03 | Industry pages content; performance pass |
| 09 | E2E expansion; backup/restore drill |

---

## Phase 5 — Stage 1B v3.1 agent block · Weeks 7–10 · Owners 01 + 07 + 08 (+ 04)

Sequence (do not scramble):

1. **Schema** — allocations, discount requests, payout requests, area_pins, agent_campaigns, area_checks, postal_areas; extend `commission_entries`  
2. **Shared rules** — area-check priority module in `@ijp/shared`  
3. **API** — agent + admin endpoints; quote pipeline gate  
4. **Workers** — consumables credit on paid invoice; quiet-customer alert; pin expiry nudges  
5. **Admin UI** — allocations approvals, do-not-quote banners, Area Map, payouts  
6. **Agent UI** — mobile/web: allocations, pins, campaigns, earnings  
7. **Customer UI** — “Your INKJETPRINT agent” card when allocated (decision 60)  
8. **Tests** — attribution priority, Area Map isolation, financial credit/reversal  

**Exit:** Connected commercial system (not isolated screens); area check logged on every enquiry path.

---

## Phase 6 — Release gate · Weeks 10–11 · Owner 09

Do **not** declare production-ready until:

- Critical / security / financial tests pass  
- Migrations verified on staging → prod plan  
- Backup/recovery tested  
- Deployment docs complete (`RUNBOOK.md`)  
- Outstanding issues listed  
- Stage 1 sign-off tests from spec executed (price privacy, Xero drafts, warranty, console, gateway, cards, rewards, allocations, pins, campaigns, Area Map privacy)

Public store release aligns with Stage 1B (decision 30).

---

## Explicit deferrals (Stage 2+)

Subscriptions/Care, scheduled replenishment, NPS, application finder, CIJ/TTO calculator, partner marketplace, white-label brochure builder, distributor tools, RCTIs automation, NZ, ink-usage trends, firmware-over-Wi-Fi, assistant, U2 live status, Stream/Sendbird swap (optional if Postgres chat insufficient).

---

## Dependency diagram

```mermaid
flowchart TD
  P0[Phase0_Architecture]
  P1[Phase1_Bootstrap]
  P2[Phase2_Stage1A_Slice]
  P3[Phase3_1A_Harden]
  P4[Phase4_1B_Platform]
  P5[Phase5_v31_Agents]
  P6[Phase6_Release_Gate]

  P0 --> P1
  P1 --> P2
  P2 --> P3
  P3 --> P4
  P3 --> P5
  P4 --> P6
  P5 --> P6
```

Phase 5 may overlap late Phase 4 once schema and quote-gate land, but Area Map and payouts must not ship without Phase 5 security tests.
