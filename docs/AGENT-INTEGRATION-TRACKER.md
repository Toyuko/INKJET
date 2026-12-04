# Agent integration tracker

**Purpose:** Central coordination for parallel Agents 01–09.  
**Base commit:** `b396fec` (Phase 1 bootstrap complete)  
**Coordination branch:** `cursor/master-architecture-prompt-00`  
**Updated:** 4 December 2026 — **PROMPT 10 central integration review**  

**Rules:** No commits to `main`. One feature branch + worktree per agent. Shared schema/auth/migrations → Agent 01 only. Update this file when status, PRs, or blockers change.  
**Merge gate:** Do **not** merge until coordinator approval. Present sequence below; resolve conflicts carefully; never force-push or delete branches.

---

## Integration matrix (PROMPT 10 review)

| Agent | PR | Impl status | Files (Δ) | Dependencies | Local tests | Outstanding | Merge ready? |
|---|---|---|---|---|---|---|---|
| **01** Backend security | [#1](https://github.com/Toyuko/INKJET/pull/1) | **Complete** for Phase 2 security batch | 17 (+362/−65) | — (foundation) | `security.test.ts` **5/5**; API `tsc` OK | Post-merge smoke; API `tsc` emit still broken (pre-existing) | **Yes — merge first** (after tracker conflict resolve) |
| **02** Customer mobile | [#2](https://github.com/Toyuko/INKJET/pull/2) | **Complete** Phase 2 mobile UX slice | 17 (+539/−76) | 01 claim squat (runtime); 05 console native | mobile typecheck **OK** | Device/dev build; Stripe PaymentSheet; native console | **Yes** after #1 (docs conflict only vs base) |
| **03** Website | [#3](https://github.com/Toyuko/INKJET/pull/3) | **Complete** price privacy / SEO / embed / account polish | 20 (+305/−20) | Public APIs; 01 auth | web typecheck **OK** | Lighthouse/content; live scrape with 09; combine account page with #6 | **Yes** — resolve `account/page.tsx` with #6 |
| **04** Commerce | [#4](https://github.com/Toyuko/INKJET/pull/4) | **Complete** review path + Xero DEMO helpers + Stripe idempotency prep | 14 (+472/−54) | **Must land after #1** (`sales.ts` / `stripe.ts` / `admin.ts`) | shared tests **25 pass** (suite) | Xero DEMO OAuth tokens; Stripe `sk_test_` + webhook; **manual merge** with #1 | **Conditional** — rebase/merge onto #1; keep 01 atomic accept |
| **05** Printer / desktop | [#5](https://github.com/Toyuko/INKJET/pull/5) | **Partial** — TS/protocol/console OK; Rust blocked | 10 (+182/−31) | 01 migration `0001` for claim squat; real SPH | protocol tests **13/13** | Install Rust/`cargo`; Soft AP (47); SPH (39); signing (48) | **Yes for TS slice** after #1; cargo still blocked locally |
| **06** Support / rewards | [#6](https://github.com/Toyuko/INKJET/pull/6) | **Complete** care/tickets/notify/mailing UX | 20 (+794/−71) | 01 mailing-list re-DOI; combine web account with #3 | shared typecheck **OK** | Decision 49 PDF; SMTP; live re-opt-in after #1 | **Yes** after #1 + resolve account page vs #3 |
| **07** Agent portal | [#7](https://github.com/Toyuko/INKJET/pull/7) | **Complete v3.0 slice only** | 16 (+840/−105) | Existing agents API | API `tsc` OK; **no `packages/db` changes** | **v3.1 allocations / pins / campaigns / area-check UX → Phase 5 — NOT implemented** | **Yes** for v3.0; do **not** mark v3.1 done |
| **08** Admin | [#8](https://github.com/Toyuko/INKJET/pull/8) | **Complete** approvals / quote queue / live metrics | 11 (+466/−97) | 01 `requireAdmin` on settings | web typecheck **OK** | Settings/secrets UI polish; Area Map Phase 5 | **Yes** after #1 (admin.ts pairwise clean with 01) |
| **09** QA / release | [#9](https://github.com/Toyuko/INKJET/pull/9) | **Complete** harness + CI skeleton | 10 (+505/−8) | Features from 01–08 for live cases | typecheck **8/8**; tests pass with **9 skips** | **GitHub Actions billing lock**; live HTTP; flip `IJP_AGENT01_SECURITY_BATCH=1` after #1 | **Hold CI green** until billing fixed; code OK to merge after #1 |

**GitHub CI:** All Actions jobs fail to start — *account locked due to a billing issue* (Toyuko). Only PR #9 defines a workflow; run https://github.com/Toyuko/INKJET/actions/runs/47371235508 attempt 2 = failure (billing). Local validation substitutes until billing cleared.

**Reviews / comments:** 0 review comments and 0 issue comments on PRs #1–#9 at review time.

---

## Worktree map

| Agent | Branch | Worktree path | Status |
|---|---|---|---|
| 01 Backend / DB / Auth | `agent/01-backend-security` | `…/inkjet-worktrees/agent-01-backend` | **PR open** — [#1](https://github.com/Toyuko/INKJET/pull/1) · **merge first** (incl. migration `0001`) |
| 02 Customer mobile | `agent/02-customer-mobile` | `…/inkjet-worktrees/agent-02-mobile` | **PR open** — [#2](https://github.com/Toyuko/INKJET/pull/2) |
| 03 Website / catalogue | `agent/03-website-catalogue` | `…/inkjet-worktrees/agent-03-web` | **PR open** — [#3](https://github.com/Toyuko/INKJET/pull/3) |
| 04 Commerce / Xero / Stripe | `agent/04-commerce-payments` | `…/inkjet-worktrees/agent-04-commerce` | **PR open** — [#4](https://github.com/Toyuko/INKJET/pull/4) · rebase after #1 |
| 05 Printer / desktop | `agent/05-printer-desktop` | `…/inkjet-worktrees/agent-05-printer` | **PR open** — [#5](https://github.com/Toyuko/INKJET/pull/5); Rust/`cargo` still missing |
| 06 Support / rewards | `agent/06-support-rewards` | `…/inkjet-worktrees/agent-06-support` | **PR open** — [#6](https://github.com/Toyuko/INKJET/pull/6) |
| 07 Agent portal | `agent/07-agent-portal` | `…/inkjet-worktrees/agent-07-agents` | **PR open** — [#7](https://github.com/Toyuko/INKJET/pull/7) · **v3.1 deferred Phase 5** |
| 08 Admin dashboard | `agent/08-admin-dashboard` | `…/inkjet-worktrees/agent-08-admin` | **PR open** — [#8](https://github.com/Toyuko/INKJET/pull/8) |
| 09 QA / release | `agent/09-qa-release` | `…/inkjet-worktrees/agent-09-qa` | **PR open** — [#9](https://github.com/Toyuko/INKJET/pull/9) · CI blocked by billing |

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

## Conflicts and overlapping files

### vs coordination branch (all PRs)

Every PR is **2 commits ahead / 10 behind** `cursor/master-architecture-prompt-00`.  
`git merge-tree` conflict vs base: **`docs/AGENT-INTEGRATION-TRACKER.md` only** (coordinator status commits after branch cut).  
Resolve by taking the **latest coordinator tracker** (this file) at merge time — do not keep stale agent-local tracker snapshots.

### Cross-PR code overlaps (pairwise merge-file)

| Files | PRs | Merge result | Resolution rule |
|---|---|---|---|
| `apps/api/src/routes/sales.ts` | 01, 04 | **CONFLICT** | Keep **01** atomic accept/decline + status guards; keep **04** review-route / quote-queue behaviour |
| `apps/api/src/services/stripe.ts` | 01, 04 | **CONFLICT** | Prefer **04** `ChargeSavedOpts` shape if present; ensure `idempotencyKey` from **01** accept path remains |
| `apps/api/src/routes/admin.ts` | 01, 04, 08 | **01↔04 CONFLICT**; 01↔08 / 04↔08 **CLEAN** | Keep **01** `requireAdmin` + Xero `state`; keep **04** DEMO/connect helpers; **08** inbox/metrics additive |
| `apps/web/src/app/account/page.tsx` | 03, 06 | **CONFLICT** | Combine **03** account polish + price gating with **06** care-guide / support / mailing links |
| `.env.example` | 01, 04 | CLEAN | Union keys |
| `apps/api/package.json` | 01, 09 | CLEAN | Union scripts/deps |
| `growth.ts` / `public.ts` | 01, 06, 07 | CLEAN | Additive |
| mobile `sign-up` / `account`; web `page` / `agent/apply`; `api-client`; `shared/index` | 02/03/06/07/04 | CLEAN | Additive / export unions |

Tracker docs (`AGENT-INTEGRATION-TRACKER.md`, `MASTER-IMPLEMENTATION-TRACKER.md`) touched by **all nine** — always resolve to coordinator canonical copy after each merge.

---

## Phase 2 assignments (Stage 1A vertical slice)

| Agent | Current focus | Completed | Outstanding | Depends on | Conflicts / notes | Tests | PR |
|---|---|---|---|---|---|---|---|
| **01** | Security batch | Atomic accept + Stripe idempotency; decline RBAC/status; settings `requireAdmin`; Xero state CSRF; mailing-list re-DOI; trusted IP; claim deferred `businessId` (`0001`) | Downstream smoke after merge | — | **Merge before #4** on `sales.ts`; migration `0001` required for 05 | typecheck + `security.test` 5/5 | [#1](https://github.com/Toyuko/INKJET/pull/1) |
| **02** | Sign-up/ABN, shop, quote, register, deep links | Phase 2 mobile UX + deep links (`chat`, `s/`, `r/`, `reset`, `software`) | Device/dev build; Stripe PaymentSheet | 01 claim squat; 05 console native; 06 care/rewards | Avoid `printer-net` unless with 05 | mobile typecheck green | [#2](https://github.com/Toyuko/INKJET/pull/2) |
| **03** | Public site no prices; SEO; embed; account | Price-privacy guard; clean WEB_URL SEO; `/embed` framing; `/account` polish | Content/lighthouse; 09 scrape suite; merge account w/ 06 | Public catalogue APIs | Never expose prices | web typecheck green | [#3](https://github.com/Toyuko/INKJET/pull/3) |
| **04** | Quote **review**; Xero **demo**; leak helpers | Review/auto routing; Xero DRAFT/SENT readiness; Stripe test helpers; leak stubs | Xero DEMO tokens; Stripe test keys; **rebase onto #1** | 01 accept/decline atomicity | Manual resolve `sales.ts`/`stripe.ts`/`admin.ts` | financial + leak tests | [#4](https://github.com/Toyuko/INKJET/pull/4) |
| **05** | Console read-only; protocol lab | Read-only console status without Soft AP password; protocol/desktop TS | Rust/`cargo`; Soft AP; SPH; signing | 01 claim squat (`0001`) | `cargo check` blocked on host | protocol tests green | [#5](https://github.com/Toyuko/INKJET/pull/5) |
| **06** | Care guide; tickets; notify; mailing UX | Care-guide ack (web+mobile); web tickets; notify N042–N050; mailing-list DOI UX | Decision 49 PDF; SMTP; account page merge w/ 03 | 01 mailing-list API fix | Coordinate subscribe with 03 | e2e later | [#6](https://github.com/Toyuko/INKJET/pull/6) |
| **07** | Agent apply + leads (v3.0); website kit | Apply/status APIs + mobile apply; dashboard/leads; website-kit attribution | **No v3.1 tables** until Phase 5 / 01 schema | Existing agents API | Keep marketing `campaigns` ≠ future `agent_campaigns`; no Area Map | e2e later | [#7](https://github.com/Toyuko/INKJET/pull/7) |
| **08** | Approvals; quote queue; live metrics | Approvals inbox; quote queue; `/approvals/business`; live dashboard counts | Settings/secrets UI deferred | 01 `requireAdmin` on settings | No demos; no Area Map yet | UI + API | [#8](https://github.com/Toyuko/INKJET/pull/8) |
| **09** | Permission + price-privacy harness; CI | Harness + CI typecheck/test + RUNBOOK gaps | Live HTTP; billing unlock; set `IJP_AGENT01_SECURITY_BATCH=1` after #1 | Features from 01–08 | No prod-ready until critical+security+financial green | baseline + harness (9 skipped live) | [#9](https://github.com/Toyuko/INKJET/pull/9) |

---

## Recommended merge sequence (awaiting approval — do not auto-merge)

| Step | PR | Preconditions | Conflict handling | Post-merge checks |
|---|---|---|---|---|
| **1** | **#1** | Billing optional for merge; local security tests green | Take coordinator tracker; keep all 01 code | `pnpm typecheck`; `security.test.ts`; apply migration `0001` |
| **2** | **#4** | #1 merged | **Manual** `sales.ts` / `stripe.ts` / `admin.ts` — 01 security wins; 04 review/Xero kept | shared + API typecheck; quote review smoke |
| **3** | **#9** | #1 merged (update env flag / security-pack assertions) | Tracker only vs base; union `package.json` | `pnpm test`; set `IJP_AGENT01_SECURITY_BATCH=1`; re-run Actions **after billing fix** |
| **4** | **#8** | #1 merged | Tracker; admin.ts should be clean vs 01 | web typecheck; admin approvals smoke |
| **5** | **#3** | — | Tracker | web typecheck/build; price-privacy unit |
| **6** | **#6** | #1 + prefer #3 first | **Manual** `apps/web/src/app/account/page.tsx` | mailing re-opt-in smoke against 01 API |
| **7** | **#2** | — | Tracker | mobile typecheck |
| **8** | **#7** | — | Tracker; confirm no db schema | agents apply/leads smoke; **leave v3.1 Not started** |
| **9** | **#5** | #1 (`0001`) | Tracker | protocol tests; skip cargo until toolchain installed |

**Do not merge** if: unresolved security regression, migration conflict, or Agent 09 “document blocker” tests still expect pre-#1 defects without the env flag flip.

---

## Agent 07 / Phase 5 deferral (mandatory)

**Not implemented (remain Not started):**

- Allocated companies (§14.7)
- Consumables credit / discount requests (§14.7–14.8)
- Earnings + payouts (§14.9)
- Enquiry pins (§14.10)
- Advertising `agent_campaigns` (§14.11) — distinct from marketing `campaigns`
- Area-check UX for agents (§14.12)
- Admin Area Map (§14.13)

PR #7 must stay documented as **v3.0 apply/dashboard/website-kit only**. Phase 5 owns schema (Agent 01) + 07/08 surfaces.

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
| 1 | Security batch (accept/decline, settings, OAuth state, mailing-list, XFF, claim) | 01 (+04/05/06/08) | **Approval to merge #1** | Reviewed — ready |
| 2 | Quote review + Xero demo (after #1 conflict resolve) | 04 | #1 merged | Reviewed — conditional |
| 3 | QA harness + CI | 09 | #1 + **GitHub billing unlock** | Code ready; CI blocked |
| 4 | Admin approvals + real metrics | 08 | #1 | Reviewed — ready |
| 5 | Public web + support account merge | 03 / 06 | Manual account page resolve | Reviewed |
| 6 | Mobile Phase 2 | 02 | — | Reviewed — ready |
| 7 | Agent apply/leads (v3.0 only) | 07 | — | Reviewed — v3.1 deferred |
| 8 | Printer console read-only | 05 | Rust optional | Reviewed — TS ready |
| 9 | v3.1 allocations/pins/campaigns | 01+07+08 | Phase 5; contracts | **Do not start** |

---

## GitHub authentication (PROMPT 10)

| Channel | Status | Needed for integration? |
|---|---|---|
| Git credential → REST API | Works (`repo`, `gist`, `workflow`); repo **admin** on Toyuko/INKJET | **Yes** — sufficient to list/merge PRs, push, manage Actions |
| `gh` CLI | **Not installed** on this host; historically lacked `read:org` when present | **Optional** — not required if REST/API or GitHub UI used |
| `read:org` scope | Not on current token | **Not required** for merging these nine PRs into this repo |

Do not expose or rotate credentials during integration. Fix **billing lock** at https://github.com/settings/billing before expecting green Actions.

---

## Merge policy

- Target PRs at `cursor/master-architecture-prompt-00` (or `main` only after that lands).  
- Do not merge if typecheck/tests fail or ownership crossed without review.  
- Agent 01 migrations must land before any PR that depends on new tables.  
- Record PR URL in the Phase 2 table when opened.  
- **No blind bulk merge. No force-push. No branch deletion.**

---

## Launch checklist (per agent)

1. `cd` into assigned worktree  
2. `pnpm install` if `node_modules` missing  
3. Confirm ownership paths in `DEVELOPMENT-OWNERSHIP.md`  
4. Work only Phase 2 row above  
5. `pnpm typecheck` / relevant tests before PR  
6. Update this tracker + `MASTER-IMPLEMENTATION-TRACKER.md`  
7. Open PR; link here  

**Coordinator gate:** PROMPT 10 review complete 4 Dec 2026. Awaiting explicit approval before executing the merge sequence.
