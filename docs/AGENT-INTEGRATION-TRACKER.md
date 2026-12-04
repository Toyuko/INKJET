# Agent integration tracker

**Purpose:** Central coordination for parallel Agents 01–09.  
**Base commit:** `b396fec` (Phase 1 bootstrap complete)  
**Coordination branch:** `cursor/master-architecture-prompt-00`  
**Updated:** 4 December 2026  

**Rules:** No commits to `main`. One feature branch + worktree per agent. Shared schema/auth/migrations → Agent 01 only. Update this file when status, PRs, or blockers change.

---

## Worktree map

| Agent | Branch | Worktree path | Status |
|---|---|---|---|
| 01 Backend / DB / Auth | `agent/01-backend-security` | `…/inkjet-worktrees/agent-01-backend` | **PR open** — [#1](https://github.com/Toyuko/INKJET/pull/1) · **merge first** (incl. migration `0001`) |
| 02 Customer mobile | `agent/02-customer-mobile` | `…/inkjet-worktrees/agent-02-mobile` | **PR open** — [#2](https://github.com/Toyuko/INKJET/pull/2) |
| 03 Website / catalogue | `agent/03-website-catalogue` | `…/inkjet-worktrees/agent-03-web` | **PR open** — [#3](https://github.com/Toyuko/INKJET/pull/3) |
| 04 Commerce / Xero / Stripe | `agent/04-commerce-payments` | `…/inkjet-worktrees/agent-04-commerce` | **PR open** — [#4](https://github.com/Toyuko/INKJET/pull/4) |
| 05 Printer / desktop | `agent/05-printer-desktop` | `…/inkjet-worktrees/agent-05-printer` | **PR open** — [#5](https://github.com/Toyuko/INKJET/pull/5); Rust/`cargo` still missing |
| 06 Support / rewards | `agent/06-support-rewards` | `…/inkjet-worktrees/agent-06-support` | **PR open** — [#6](https://github.com/Toyuko/INKJET/pull/6) |
| 07 Agent portal | `agent/07-agent-portal` | `…/inkjet-worktrees/agent-07-agents` | **PR open** — [#7](https://github.com/Toyuko/INKJET/pull/7) |
| 08 Admin dashboard | `agent/08-admin-dashboard` | `…/inkjet-worktrees/agent-08-admin` | **PR open** — [#8](https://github.com/Toyuko/INKJET/pull/8) |
| 09 QA / release | `agent/09-qa-release` | `…/inkjet-worktrees/agent-09-qa` | **PR open** — [#9](https://github.com/Toyuko/INKJET/pull/9) |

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

## Phase 2 assignments (Stage 1A vertical slice)

| Agent | Current focus | Completed | Outstanding | Depends on | Conflicts / notes | Tests | PR |
|---|---|---|---|---|---|---|---|
| **01** | Security batch: quote accept/decline idempotency; admin settings `requireAdmin`; Xero OAuth `state`; mailing-list re-opt-in; trusted-proxy IP; printer claim squat; RBAC hardening | Atomic accept + Stripe idempotency; decline RBAC/status; settings `requireAdmin`; Xero state CSRF; mailing-list re-DOI; trusted IP; claim deferred `businessId` (`0001`) | Downstream smoke after merge | — | **Merge before #4** on `sales.ts`; migration `0001` required for 05 | typecheck + targeted API tests | [#1](https://github.com/Toyuko/INKJET/pull/1) |
| **02** | Sign-up/ABN, shop browse, quote request, printer register UI; dead deep-link routes | Phase 2 mobile UX + deep links (`chat`, `s/`, `r/`, `reset`, `software`) | Device/dev build; Stripe PaymentSheet | 01 claim squat; 05 console native; 06 care/rewards | Avoid `printer-net` unless with 05 | mobile typecheck green | [#2](https://github.com/Toyuko/INKJET/pull/2) |
| **03** | Public site no prices; SEO; embed framing; account portal polish | Price-privacy guard; clean WEB_URL SEO; `/embed` framing; `/account` polish | Content/lighthouse; 09 scrape suite; iframe/account spot-checks | Public catalogue APIs; 01 auth rewrites | Never expose prices | web typecheck + build green | [#3](https://github.com/Toyuko/INKJET/pull/3) |
| **04** | Quote **review** path; Xero **demo** drafts; price-leak tests with 09 | Review/auto routing; Xero DRAFT/SENT readiness; Stripe test helpers; leak stubs for 09 | Xero DEMO OAuth tokens; Stripe `sk_test_` + webhook | 01 accept/decline atomicity | `sales.ts`: 04 only added Stripe `idempotencyKey`; 01 owns accept/decline | financial + leak tests | [#4](https://github.com/Toyuko/INKJET/pull/4) |
| **05** | Console read-only status plan; protocol lab; desktop when Rust available | Read-only console status without Soft AP password; protocol/desktop TS work | Install Rust/`cargo`; Soft AP (47); SPH (39); signing (48) | 01 claim squat; real SPH | `cargo check` blocked on host | protocol tests green | [#5](https://github.com/Toyuko/INKJET/pull/5) |
| **06** | Care guide screens; support ticket create; notification template seed | Care-guide ack (web+mobile); web tickets; notify N042–N050; mailing-list DOI UX | Decision 49 PDF wording; SMTP; 01 re-opt-in `confirmedAt` | 01 mailing-list API fix | Coordinate subscribe with 03 | e2e later | [#6](https://github.com/Toyuko/INKJET/pull/6) |
| **07** | Agent apply + leads (existing v3.0); website kit attribution | Apply/status APIs + mobile apply; dashboard/leads; website-kit attribution | **No v3.1 tables** until Phase 5 / 01 schema | Existing agents API | Keep marketing `campaigns` ≠ future `agent_campaigns`; no Area Map for agents | e2e later | [#7](https://github.com/Toyuko/INKJET/pull/7) |
| **08** | Approvals inbox; quote queue; real dashboard metrics; customer approval | Approvals inbox; quote queue; `/approvals/business`; live dashboard counts | Settings/secrets UI deferred | 01 `requireAdmin` on settings | No demos; no Area Map yet | UI + API | [#8](https://github.com/Toyuko/INKJET/pull/8) |
| **09** | Permission + price-privacy suite skeleton; CI staging skeleton | Harness + CI typecheck/test + RUNBOOK gaps | Live HTTP price-privacy; financial/E2E; staging accounts; 01 security batch | Features from 01–08 | No prod-ready until critical+security+financial green | baseline tests + new harness | [#9](https://github.com/Toyuko/INKJET/pull/9) |

---

## Shared-change protocol

1. Propose contract change in PR description + note here (table/API field).  
2. Agent 01 reviews privacy and merges schema/migrations.  
3. Update `@ijp/api-client` before UI agents consume new endpoints.  
4. No shared dependency upgrades without 01 + 09 note in this file.  
5. Report blockers here — do not invent parallel engines.

---

## Integration queue

| Order | Item | Owner | Waiting on | State |
|---|---|---|---|---|
| 1 | Security batch (accept/decline, settings, OAuth state, mailing-list, XFF, claim) | 01 (+04/05/06/08) | Merge #1 first; then 04 rebase on `sales.ts`; 05 migrate `0001`; 06 unsub→resub; 08 staff vs admin settings | **PR #1** — awaiting integration |
| 2 | Price-privacy automated suite | 09 | API up + 01/04 paths; live HTTP still open | **PR #9** (harness/CI) |
| 3 | Quote review + Xero demo | 04 | 01 accept/decline fix preferred; merge-order with #1 on `sales.ts` | **PR #4** |
| 4 | Public web no-price + mobile shop/register | 03 / 02 | Existing contracts OK | 02 **PR #2**; 03 **PR #3** |
| 5 | Admin approvals + real metrics | 08 | 01 settings fix for secrets | **PR #8** (settings UI still waits on 01) |
| 6 | Support/care/notify | 06 | 01 mailing-list fix for re-opt-in | **PR #6** |
| 7 | Agent apply/leads only | 07 | — | **PR #7** (v3.1 deferred) |
| 8 | Printer console read-only | 05 | Rust toolchain | **PR #5** (cargo still blocked locally) |
| 9 | v3.1 allocations/pins/campaigns | 01+07+08 | Phase 5; contracts | **Do not start** |

---

## Merge policy

- Target PRs at `cursor/master-architecture-prompt-00` (or `main` only after that lands).  
- Do not merge if typecheck/tests fail or ownership crossed without review.  
- Agent 01 migrations must land before any PR that depends on new tables.  
- Record PR URL in the Phase 2 table when opened.

---

## Launch checklist (per agent)

1. `cd` into assigned worktree  
2. `pnpm install` if `node_modules` missing  
3. Confirm ownership paths in `DEVELOPMENT-OWNERSHIP.md`  
4. Work only Phase 2 row above  
5. `pnpm typecheck` / relevant tests before PR  
6. Update this tracker + `MASTER-IMPLEMENTATION-TRACKER.md`  
7. Open PR; link here  

**Coordinator gate:** All Agents 01–09 launched 4 Dec 2026 for Phase 2. Update this file + open PRs when each finishes its slice.
