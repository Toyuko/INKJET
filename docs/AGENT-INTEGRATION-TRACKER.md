# Agent integration tracker

**Purpose:** Central coordination for parallel Agents 01–09.  
**Base commit:** `b396fec` (Phase 1 bootstrap complete)  
**Coordination branch:** `cursor/master-architecture-prompt-00`  
**Updated:** 4 December 2026 — **PROMPT 13 Phase 3 infra readiness**  

**Rules:** No commits to `main` until coordination lands. Shared schema/auth/migrations → Agent 01 only.  
**Merge gate:** PROMPT 11 merges completed into the coordination branch. No force-push. No branch deletion.  
**PROMPT 13:** Staging/integration docs + extended E2E; no AWS spend; no prod deploy; integrations **BLOCKED** without secrets.

---

## Integration matrix (post-PROMPT 11)

| Agent | PR | Status | Merge commit | Local tests after merge | Outstanding |
|---|---|---|---|---|---|
| **01** Backend security | [#1](https://github.com/Toyuko/INKJET/pull/1) | **Merged** | `d181be1` | `security.test` 5/5; migration `0001` applied | Post-merge smoke on staging when billing unlocks |
| **04** Commerce | [#4](https://github.com/Toyuko/INKJET/pull/4) | **Merged** | `943f59a` | shared 25; security 5/5; conflicts resolved | **BLOCKED** Xero DEMO + Stripe test env (see setup docs) |
| **09** QA | [#9](https://github.com/Toyuko/INKJET/pull/9) | **Merged** | `5e61ff8` | typecheck 8/8; live E2E **14 pass / 5 blocked** | Staging deploy; financial E2E after keys |
| **08** Admin | [#8](https://github.com/Toyuko/INKJET/pull/8) | **Merged** | `e60e6a1` | web + api typecheck | Settings UI polish; Area Map Phase 5 |
| **03** Website | [#3](https://github.com/Toyuko/INKJET/pull/3) | **Merged** | `472d10e` | web typecheck; web build OK | Lighthouse/content |
| **06** Support | [#6](https://github.com/Toyuko/INKJET/pull/6) | **Merged** | `2935c7b` | web/shared/api typecheck; account page combined | Decision 49 PDF; SMTP |
| **02** Mobile | [#2](https://github.com/Toyuko/INKJET/pull/2) | **Merged** | `dad9d7d` | mobile typecheck | Device/dev build; Stripe PaymentSheet |
| **07** Agent portal | [#7](https://github.com/Toyuko/INKJET/pull/7) | **Merged** | `027f223` | api/mobile/web typecheck; **no v3.1 schema** | **v3.1 Phase 5 only** |
| **05** Printer / desktop | [#5](https://github.com/Toyuko/INKJET/pull/5) | **Merged (TS slice)** | `b56ddd0` | protocol 13/13; desktop typecheck; mobile fix | rustc OK; **MSVC linker MISSING**; Soft AP (47), SPH (39), signing (48) — desktop **not complete** |

**GitHub CI:** Billing lock cleared during PROMPT 11 push. Coordination CI run https://github.com/Toyuko/INKJET/actions/runs/47374790047 **success** (typecheck + test).

**PROMPT 13 docs:** `DESKTOP-BUILD-SETUP.md`, `XERO-SETUP.md`, `STRIPE-SETUP.md`, `VERCEL-DEPLOYMENT.md`, `AWS-STAGING-ARCHITECTURE.md`, `EXPO-EAS-SETUP.md` + `apps/web/vercel.json`.

**Conflict resolutions recorded:**
- `#1↔#4` `sales.ts` / `stripe.ts` / `admin.ts` — kept #1 atomic accept/decline + OAuth state; kept #4 review path + readiness helpers.
- `#3↔#6` `account/page.tsx` — combined price gating/polish with care guide, support, mailing list.

---

## Worktree map

| Agent | Branch | Worktree path | Status |
|---|---|---|---|
| 01 Backend / DB / Auth | `agent/01-backend-security` | `…/inkjet-worktrees/agent-01-backend` | **Merged** into coordination |
| 02 Customer mobile | `agent/02-customer-mobile` | `…/inkjet-worktrees/agent-02-mobile` | **Merged** |
| 03 Website / catalogue | `agent/03-website-catalogue` | `…/inkjet-worktrees/agent-03-web` | **Merged** |
| 04 Commerce / Xero / Stripe | `agent/04-commerce-payments` | `…/inkjet-worktrees/agent-04-commerce` | **Merged** |
| 05 Printer / desktop | `agent/05-printer-desktop` | `…/inkjet-worktrees/agent-05-printer` | **Merged TS**; Rust incomplete |
| 06 Support / rewards | `agent/06-support-rewards` | `…/inkjet-worktrees/agent-06-support` | **Merged** |
| 07 Agent portal | `agent/07-agent-portal` | `…/inkjet-worktrees/agent-07-agents` | **Merged v3.0**; v3.1 deferred |
| 08 Admin dashboard | `agent/08-admin-dashboard` | `…/inkjet-worktrees/agent-08-admin` | **Merged** |
| 09 QA / release | `agent/09-qa-release` | `…/inkjet-worktrees/agent-09-qa` | **Merged**; CI billing blocked |

Full paths under: `C:\Users\touy_\Documents\GitHub\inkjet-worktrees\`

---

## Ownership (must not cross without coordination)

| Agent | May edit | Must not redefine |
|---|---|---|
| **01** | `packages/db`, `apps/api` (auth/context/most routes), shared roles/types with owners | Alternate auth; schema forks |
| **02** | `apps/mobile` (not `modules/printer-net` without 05) | Client-side pricing / security gates |
| **03** | `apps/web` public + `/account` + `/embed` + marketing | Price leakage |
| **04** | `pricing`/`xero`/`stripe` services, `routes/sales.ts`, `shared/pricing.ts` | Consumables exceptions outside v3.1 |
| **05** | `packages/protocol`, `apps/desktop`, `mobile/modules/printer-net`, console/gateway with 01 | Cloud start/stop; licence keys in DB |
| **06** | Support/library/video/rewards/notify; mailing list with 03 | Google review incentives; cartridge warranty periods |
| **07** | `routes/agents.ts`, agent UI; v3.1 behaviour (schema via 01) | Area Map for agents; second commission system |
| **08** | `apps/web/src/app/admin/**`, admin API with 01 | Hardcoded demo stats |
| **09** | Tests, CI/CD, EAS, `docs/RUNBOOK.md`, release gates | Declaring prod-ready without critical tests |

Hard locks (Agent 01 merge only): `packages/db/src/schema/**`, `apps/api/src/auth.ts`, `apps/api/src/lib/context.ts`, new Drizzle migrations.

---

## Agent 05 remaining (desktop NOT complete)

| Item | State |
|---|---|
| Tauri Rust backend (`apps/desktop/src-tauri`) | Present; **`cargo`/`rustc` not installed** — cannot `cargo check` / native build |
| Desktop TS/React UI + console read-only | Merged |
| Soft AP password (decision 47) | Undocumented by ANSER; open Soft AP preferred; locked Soft AP deferred |
| Real SPH lab (decision 39) | Protocol unit tests green; hardware validation pending |
| Code signing / notarisation (decision 48) | **Not started** — IJP Pty Ltd certs |

---

## Agent 07 / Phase 5 deferral (mandatory)

**Not started (Phase 5):** allocations, consumables credit/discount requests, earnings/payouts, enquiry pins, `agent_campaigns`, area-check UX, Area Map.  
PR #7 = v3.0 apply/dashboard/website-kit only. No incomplete schema introduced.

---

## Recommended next actions

1. ~~Clear Toyuko GitHub billing~~ — CI green on coordination (run 47374790047).
2. **PROMPT 12:** Migration `0002` (Better Auth two-factor) applied — without it all `/v1/*` 500.
3. Live HTTP E2E: **14 pass / 0 fail / 2 blocked** (Stripe + Xero). See `docs/END-TO-END-TEST-REPORT.md`.
4. Install **MSVC Build Tools** (`link.exe`) then `cargo check` in `apps/desktop/src-tauri`.
5. Add Stripe test + Xero DEMO secrets to local `.env`; re-run `docs/INTEGRATION-TESTING.md`.
6. Phase 5 v3.1 remains deferred. Do **not** merge to `main` / deploy production without approval.
## Merge policy

- Target PRs at `cursor/master-architecture-prompt-00` (or `main` only after that lands).  
- Agent 01 migrations must land before dependents.  
- **No force-push. No branch deletion. No prod deploy from this prompt.**



