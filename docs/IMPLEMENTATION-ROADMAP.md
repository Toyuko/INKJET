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

## Phase 2 — Stage 1A vertical slice · Weeks 1–4 · **Merged to coordination (PROMPT 11)**

Parallel after Phase 1; integrated 4 Dec 2026 into `cursor/master-architecture-prompt-00`:

| Stream | Focus | Integration |
|---|---|---|
| 01 | Security batch: accept/decline atomicity, `requireAdmin`, Xero state, mailing re-DOI, trusted IP, claim squat + `0001` | **Merged #1** |
| 04 | Quote **review** path + Xero **demo** helpers + Stripe idempotency | **Merged #4** (conflicts resolved with #1) |
| 09 | Permission + price-privacy harness; CI skeleton | **Merged #9** — Actions still billing-locked |
| 08 | Approvals inbox, quote queue, real dashboard metrics | **Merged #8** |
| 03 | Public site without prices; SEO; embed framing | **Merged #3** |
| 06 | Care guide, support tickets, notify seed, mailing UX | **Merged #6** |
| 02 | Sign-up/ABN, shop, quotes, register, deep links | **Merged #2** |
| 07 | Agent apply + leads (v3.0); **no v3.1 tables** | **Merged #7** |
| 05 | Console read-only + protocol lab (TS) | **Merged #5 TS** — Rust/`cargo`/SPH/signing still open |

**Exit (1A pilot readiness):** still requires staging + demo Xero / test Stripe + MSVC for desktop + device builds.  

**PROMPT 12 (stabilisation):** Live API E2E green after migration `0002` (Better Auth two-factor columns). Catalogue price privacy verified over HTTP. See `docs/END-TO-END-TEST-REPORT.md`. Coordination branch remains the integration line — **do not merge to `main` yet**.

---

## Phase 3 — Stage 1A harden + commerce · Weeks 3–6 · **Infra prep in progress (PROMPT 13)**

**PROMPT 13 (4 Dec 2026) — infrastructure & integration readiness (docs + probes only):**

| Workstream | Status |
|---|---|
| Desktop MSVC / Tauri | Docs `DESKTOP-BUILD-SETUP.md`; **BLOCKED** on Visual Studio Build Tools |
| Xero DEMO | Docs `XERO-SETUP.md`; **BLOCKED** — credentials missing |
| Stripe test | Docs `STRIPE-SETUP.md`; **BLOCKED** — test keys missing |
| Vercel web | **Live** preview + friendly alias **https://inkjetprint.vercel.app** (PROMPT 15); branch URL kept; **no prod** |
| AWS Sydney staging | Plan + `infra/aws-staging/` Docker/ECS templates — **awaiting spend approval** (no paid resources) |
| Expo EAS | Docs `EXPO-EAS-SETUP.md`; Apple/Google/EAS credentials missing |
| Live E2E | Extended probes — **14 pass / 5 blocked** |

Still required for Phase 3 exit:

- Install MSVC; `cargo check` + Tauri package green  
- Supply DEMO Xero + Stripe test secrets; run live commerce E2E  
- Approve + create AWS staging (or alternate host); wire Vercel preview → staging API  
- EAS development builds + device smoke  
- Auto-quote limits, warranty PDF proof, signed library downloads, admin catalogue audit  

**Exit:** Stage 1A pilot complete; defects triaged; no public price leaks. **Not met** — Stage 1A pilot still blocked on credentials + staging.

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
