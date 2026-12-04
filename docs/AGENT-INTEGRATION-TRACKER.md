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
| 01 Backend / DB / Auth | `agent/01-backend-security` | `…/inkjet-worktrees/agent-01-backend` | Ready — **start first** |
| 02 Customer mobile | `agent/02-customer-mobile` | `…/inkjet-worktrees/agent-02-mobile` | Ready |
| 03 Website / catalogue | `agent/03-website-catalogue` | `…/inkjet-worktrees/agent-03-web` | Ready |
| 04 Commerce / Xero / Stripe | `agent/04-commerce-payments` | `…/inkjet-worktrees/agent-04-commerce` | Ready — coordinate with 01 |
| 05 Printer / desktop | `agent/05-printer-desktop` | `…/inkjet-worktrees/agent-05-printer` | Ready — needs Rust |
| 06 Support / rewards | `agent/06-support-rewards` | `…/inkjet-worktrees/agent-06-support` | Ready |
| 07 Agent portal | `agent/07-agent-portal` | `…/inkjet-worktrees/agent-07-agents` | Ready — no v3.1 schema yet |
| 08 Admin dashboard | `agent/08-admin-dashboard` | `…/inkjet-worktrees/agent-08-admin` | Phase 2 PR #8 — approvals/quotes/customers UX + real dashboard counts |
| 09 QA / release | `agent/09-qa-release` | `…/inkjet-worktrees/agent-09-qa` | Ready — continuous tests |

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
| **01** | Security batch: quote accept/decline idempotency; admin settings `requireAdmin`; Xero OAuth `state`; mailing-list re-opt-in; trusted-proxy IP; printer claim squat; RBAC hardening | — | All listed Blocked rows in master tracker | — | Touches sales/growth/printers — coordinate 04/05/06/08 | typecheck + targeted API tests | — |
| **02** | Sign-up/ABN, shop browse, quote request, printer register UI; dead deep-link routes | — | Device/dev build; Stripe sheet later | 01 APIs; 05 console native; 06 content | Avoid `printer-net` unless with 05 | `pnpm --filter @ijp/mobile typecheck` | — |
| **03** | Public site no prices; SEO; embed framing; account portal polish | — | Content; lighthouse | Public catalogue APIs; 01 auth rewrites | Never expose prices | web typecheck + scrape checks with 09 | — |
| **04** | Quote **review** path; Xero **demo** drafts; price-leak tests with 09 | — | Demo Xero credentials; Stripe test keys | 01 for accept/decline atomicity | Shared `sales.ts` / pricing — sync with 01 | financial + leak tests | — |
| **05** | Console read-only status plan; protocol lab; desktop when Rust available | — | Install Rust; Soft AP / SPH | 01 claim fix; real SPH (dec 39) | `cargo check` blocked on host | protocol tests already green | — |
| **06** | Care guide screens; support ticket create; notification template seed | — | Guide PDF wording (49); SMTP | 01 mailing-list fix for Spam Act | Coordinate subscribe with 03 | e2e later | — |
| **07** | Agent apply + leads (existing v3.0); website kit attribution | — | **No v3.1 tables** until 01 schema | Existing agents API | Do not invent `agent_campaigns` yet | e2e later | — |
| **08** | Approvals inbox; quote queue; real dashboard metrics; customer approval | Approvals tab UX + business approve panel; quote queue search/age/counts; customer access filter + approve via `/approvals/business`; dashboard live counts (`approvalsInbox`, quote status counts); no hardcoded demos | Area Map (needs v3.1); settings UI after 01 secrets lockdown | 01 admin settings `requireAdmin` on GET | Did not touch settings GET; kept secrets admin-only; no Area Map | `pnpm --filter @ijp/web typecheck` green | https://github.com/Toyuko/INKJET/pull/8 |
| **09** | Permission + price-privacy suite skeleton; CI staging skeleton | — | Bootstrap proven; expand coverage | Features from 01–08 | Gate merges on critical tests | `pnpm test` baseline 35/35 | — |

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
| 1 | Security batch (accept/decline, settings, OAuth state, mailing-list, XFF, claim) | 01 (+04/05/06) | Launch approval | Queued |
| 2 | Price-privacy automated suite | 09 | API up + 01/04 paths | Queued |
| 3 | Quote review + Xero demo | 04 | 01 accept/decline fix preferred | Queued |
| 4 | Public web no-price + mobile shop/register | 03 / 02 | Existing contracts OK | Can parallel |
| 5 | Admin approvals + real metrics | 08 | 01 settings fix for secrets (settings UI only) | In progress — dashboard/approvals/quotes/customers shipped; settings secrets still wait on 01 |
| 6 | Support/care/notify | 06 | 01 mailing-list fix for re-opt-in | Soft parallel |
| 7 | Agent apply/leads only | 07 | — | Can parallel |
| 8 | Printer console read-only | 05 | Rust toolchain | Blocked locally |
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

**Coordinator gate:** Agents are **not** auto-started until launch is approved. Recommended first wave: **01** (security) + **09** (test harness) + **03/02/07** (client work on existing contracts).
