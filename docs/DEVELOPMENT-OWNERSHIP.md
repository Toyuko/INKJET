# Development ownership — Agents 01–09

**Purpose:** Parallel AI-assisted development without conflicting implementations.  
**Rule:** Inspect existing code before changing it. Reuse working modules. Propose shared contract changes before coding against them. Agent 01 owns schema merges.

---

## Ownership matrix

| Workstream | Owner | Primary paths | Must not redefine |
|---|---|---|---|
| Backend, database, authentication | **Agent 01** | `packages/db`, `apps/api` (auth, context, most routes/services/workers), `packages/shared` (roles, types, shared rules with owning agents) | Alternate auth; ad-hoc schema forks |
| Customer mobile | **Agent 02** | `apps/mobile` | Local pricing; client-only permission gates as security |
| Website and catalogue | **Agent 03** | `apps/web` public + `/account` + `/embed` + marketing pages; `proxy.ts` coordination with 01 | Price exposure on public pages/APIs |
| Commerce, pricing, Xero, payments | **Agent 04** | `apps/api/src/services/{pricing,xero,stripe}.ts`, `routes/sales.ts`, `packages/shared/src/pricing.ts`, quote/payment workers | Consumables discount exceptions outside v3.1 rules |
| Printer and desktop | **Agent 05** | `packages/protocol`, `apps/desktop`, `apps/mobile/modules/printer-net`, console/gateway routes with 01 | Cloud start/stop; storing Xonnect licence keys |
| Support, video, rewards, notifications | **Agent 06** | Support/library/video/rewards/notify paths; mobile support/rewards; mailing list with 03 | Google review incentives; cartridge warranty periods |
| Agent portal (incl. v3.1) | **Agent 07** | `apps/api/src/routes/agents.ts`, agent mobile/web UI, v3.1 allocation/pin/campaign/payout flows (schema with 01; admin UI with 08) | Area Map for agents; second commission system |
| Administration | **Agent 08** | `apps/web/src/app/admin/**`, admin API surfaces with 01 | Hardcoded demo stats; exposing Area Map beyond staff |
| Testing and deployment | **Agent 09** | Test suites across packages/apps, CI/CD, EAS, signing, `docs/RUNBOOK.md`, release gates | Declaring production-ready without critical tests |

---

## Path boundaries (detail)

### Agent 01 — Backend / DB / Auth

**Owns:** Drizzle schema & migrations, seed, Better Auth, `loadActor` / RBAC helpers, OpenAPI, queue wiring, storage helpers, security middleware (rate limits), audit log writes.

**Coordinates:** Accepts contract PRs from 04/06/07 for new tables and endpoints; merges migrations.

**Do not touch without 01:** `packages/db/src/schema/**`, `apps/api/src/auth.ts`, `apps/api/src/lib/context.ts`.

### Agent 02 — Customer mobile

**Owns:** Expo Router screens, navigation, camera/QR, offline caching UX, push token registration, mobile forms validation, mobile tests.

**Depends on:** `@ijp/api-client`, Agent 01 APIs, Agent 05 for console/native networking, Agent 06 for care guide/rewards content.

### Agent 03 — Website / catalogue

**Owns:** Public marketing/SEO pages, product pages (no prices), app download page, legal pages, customer web portal pages that mirror mobile account capabilities, embeddable agent showcase styling/UX.

**Depends on:** Public catalogue APIs; Agent 07 for embed attribution behaviour; Agent 01 for auth cookies via rewrites.

### Agent 04 — Commerce

**Owns:** Pricing engine correctness, quote workflow, PO/RFQ attach, Xero sync, Stripe Setup/PaymentIntents, freight/GST/voucher application, quote follow-up jobs, financial auditability, order/dispatch fields when added.

**Must enforce:** No public price leakage; consumables discount blocklist; area-check gate before quote create (call into Agent 07/01 service).

### Agent 05 — Printer / desktop

**Owns:** Protocol package, desktop Rust networking, Site Gateway timer, Xonnect/NexLink/Net Commander flows, Printer Console UX on mobile/desktop, command logging.

**Hard rule:** Nothing in the cloud starts or stops a printer.

### Agent 06 — Support / rewards / notifications

**Owns:** Support tickets/returns, care guide acknowledgement, document library access rules, video upload/approval rewards, loyalty counters, referral credit issuance, `notify()` templates, mailing-list consent behaviour, marketing cap.

### Agent 07 — Agent / partner (v3.1)

**Owns:** Agent onboarding UX, dashboard, leads/referral links, **allocations**, **consumables credits**, **discount requests**, **earnings/payouts**, **enquiry pins**, **advertising campaigns**, area-check business rules, agent-facing protected-area views.

**Does not own:** Area Map UI (Agent 08) or schema merge (Agent 01) — but owns the product behaviour and API design for those features.

### Agent 08 — Administration

**Owns:** Admin dashboard metrics (real DB data), approvals inbox, quote queue UX, customer/catalogue/pricing admin screens, fleet/installed base, support ops, rewards admin, agent admin including Area Map, settings/audit views.

### Agent 09 — QA / release

**Owns:** Unit/integration/e2e/permission/financial/protocol tests, security test pack, performance budgets, staging/prod pipelines, backup verification, Stage 1 acceptance checklist, release-readiness report.

**Gate:** No production-ready declaration without critical + security + financial tests green.

---

## Shared assets (all agents)

| Asset | Location | Rule |
|---|---|---|
| Design / brand | Existing web/mobile styles; green `#78BE20` | Use genuine product images; no invented photography |
| Types | `@ijp/shared`, `@ijp/api-client` | No duplicate DTO definitions in apps |
| Permissions | `packages/shared/src/roles.ts` | Extend carefully; server must match |
| Spec comments | `// plan …`, `// v3 decision …` | Keep section references when adding code |

---

## Conflict protocol

1. Spec v3.1  
2. `PROJECT-ARCHITECTURE.md` + this file  
3. `SHARED-DATA-CONTRACTS.md` / `API-INTEGRATION-STANDARDS.md`  
4. Existing working code  
5. Escalate open questions to `OUTSTANDING-DECISIONS.md` — do not silently assume

---

## Parallel work safety checklist

Before starting a feature:

1. Read tracker row + owning agent  
2. Confirm DB/API contract exists or file a contract change with Agent 01  
3. Search for existing implementation  
4. Add/adjust automated tests  
5. Update `MASTER-IMPLEMENTATION-TRACKER.md` status
