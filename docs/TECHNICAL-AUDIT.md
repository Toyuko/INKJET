# Technical audit — INKJETPRINT platform

**Date:** 5 December 2026 (updated after PROMPT 18 staging API integration prep)  
**Controlling specification:** INKJETPRINT App Plan v3.1 (replaces v3.0 in full)  
**Codebase baseline:** v3.0 monorepo synced from `08 Codebase/inkjetprint-app`  
**Auditor role:** PROMPT 00–18 — Master Architect / Integration / DevOps  

**Verdict:** Phase 2 integrated on `cursor/master-architecture-prompt-00`. Public website live on Vercel preview (`inkjetprint.vercel.app`, noindex) with Prompt 17 catalogue visuals. PROMPT 18 expanded AWS staging pack (ECS api/worker/migrate, ALB sketch, S3 media layout) and website `API_URL` readiness (`/api/staging-status`) — **still no paid AWS resources**. Desktop **incomplete** (MSVC). Xero DEMO + Stripe test **BLOCKED**. Staging cost ballpark **~AUD 110–250/mo** (higher with NAT). **Not** Stage 1A pilot-ready; **not** merged to `main`; **no** production deploy.

---

## 1. Repository state

| Location | State |
|---|---|
| GitHub workspace (`INKJET APP`) | Now contains the synced monorepo (was empty except `.gitattributes`) |
| Drive source | `08 Codebase/inkjetprint-app` — authoritative v3.0 handover |
| Clickable demo | `09 Clickable Demo/INKJETPRINT App v3.0 - Clickable Demo.html` (UX reference only) |

Stack matches v3.1 §18: Expo SDK 58, Next.js 16, Tauri 2.12, Node 26 + Hono + BullMQ, PostgreSQL 16 + Drizzle, Better Auth, Valkey/Redis, `@ijp/protocol` NexGen V2.3.1.

Approximate scale: ~100 TSX, ~87 TS, 8 Rust, native Kotlin/Swift printer-net module.

---

## 2. Existing functionality (preserve)

### Packages

| Package | Status | Notes |
|---|---|---|
| `@ijp/shared` | Written + unit tests | Roles/permissions, pricing order, rewards/loyalty, commission, warranty (7y / 12‑month extension), MAC/IP, NexLink/Xonnect checks, brand phrase bans |
| `@ijp/protocol` | Written + byte-exact tests | ANSER NexGen V2.3.1 frames, CRC-16/MODBUS, `AnserClient` — needs real SPH validation (decision 39) |
| `@ijp/db` | Schema + seed + **first migration** | Auth, core, catalogue, sales, equipment, engage (**67 tables**). Migration: `packages/db/drizzle/0000_striped_maximus.sql` (applied + seeded on local Docker PG) |
| `@ijp/api-client` | Written | Typed client for mobile/web/desktop + gateway client |

### API (`apps/api`)

- Better Auth: email/password, verification, 2FA, Expo, bearer
- Routes: public, account, sales (prices/quotes/RFQs/trials/trade-ins), printers, console, gateway, software, library, team, agents, growth, admin, Xero/Stripe webhooks
- Services: pricing, xero, stripe, email, push, documents, youtube, abn, console
- Workers: Xero, email, push, documents (warranty PDF), rewards/loyalty/commission/referral, scheduler (gateway watch, quote follow-ups, campaigns, reminders)

### Clients

- **Mobile:** five tabs + deep routes (shop, printers, console, support, agent, rewards, team, quotes, video)
- **Web:** public pages, `/embed/[code]`, customer `/account`, full `/admin` set
- **Desktop:** Tauri UI + Rust net/wifi/sys/download/keychain/gateway

### Ground rules already encoded

1. Prices only via `POST /v1/prices` after permission checks  
2. No card/bank numbers in PostgreSQL  
3. No Xonnect/Net Commander licence keys stored  
4. No cartridge warranty period wording (`FORBIDDEN_CARTRIDGE_PHRASES`)  
5. Cloud cannot start/stop printers  
6. Team chats never visible to staff  

---

## 3. Unfinished functionality

Per `docs/BUILD-STATUS.md` (v3.0 handover, 9 Nov 2026): code was written **without network access to npm/crates**. **PROMPT 01 proved install/migrate/typecheck/test/web-build/API health** on 4 Dec 2026.

| Area | Gap |
|---|---|
| Tooling | `pnpm` / typecheck / test / web build **proven**. Rustc/cargo installed; **`cargo check` blocked** — no MSVC `link.exe` / VS Build Tools. API `tsc` production emit still broken (NodeNext + `.ts` workspace exports) |
| Database | Migrations `0000`+`0001`+`0002` + seed **proven** (67 tables; host port **5433**) |
| Local Docker | MinIO → `pgsty/silo`; host PG occupied 5432 |
| Integrations | Xero DEMO / Stripe test **BLOCKED** (missing env); SMTP, ABR, YouTube, EAS push still need credentials |
| Mobile native | EAS docs ready; Apple/Google/EAS tokens missing; device testing **not claimed** |
| Desktop release | Docs `DESKTOP-BUILD-SETUP.md`; signing/notarisation (48) not started; MSVC required first |
| Hosting | Vercel preview live at **https://inkjetprint.vercel.app** (+ branch preview URL); AWS Sydney pack expanded (PROMPT 18) — **no paid AWS resources created**; Vercel `API_URL` unset until approval |
| Stripe UI | PaymentSheet wiring unfinished on mobile |
| Orders UX | Orders created on quote accept; no customer order list API/page; no admin orders/dispatch/tracking screens (§15) |
| Dependency audit | `pnpm audit --prod`: 5 high (drizzle-orm SQL identifier GHSA; nodemailer). better-auth peer wants drizzle-orm `^0.45.2` — Agent 01 to upgrade carefully |

---

## 4. Broken / high-risk (must harden before pilot)

Deep audit (4 Dec 2026). **PROMPT 11 status** on coordination branch:

| Risk | Owner | Severity | Status after PROMPT 11 |
|---|---|---|---|
| Quote accept race / no Stripe idempotency key | 01 / 04 | High | **Fixed in code** (atomic accept + `idempotencyKey`) — needs staging concurrency proof |
| Quote decline: no status check, weak auth, voucher reuse | 01 / 04 | High | **Fixed in code** (`requireCan` + open-status + atomic decline) |
| `GET /v1/admin/settings/:key` without `requireAdmin` | 01 / 08 | High | **Fixed in code** (`isAdminSecretSetting` + `requireAdmin`) |
| Xero OAuth callback: no `state` verification | 01 / 04 | High | **Fixed in code** (persist + verify `xero_oauth_state`) |
| Mailing-list re-subscribe skips double opt-in | 01 / 06 | High | **Fixed in code** (clear `confirmedAt` + re-DOI) + UX |
| Preloaded printer claim before approval | 01 / 05 | High | **Fixed in code** + migration `0001` (`warranty_registrations.business_id`) |
| Rate limits trust client `X-Forwarded-For` | 01 | Medium | **Fixed in code** (`clientIpFromHeaders` / `TRUST_PROXY`) |
| No DB migrations | 01 | Mitigated | `0000` + `0001` on coordination; Agent 01 sole migration owner |
| Price-leak / permission tests not executed | 09 | High → Medium | Harness merged; static cases green; **live HTTP skipped** until `IJP_API_BASE_URL` |
| 2FA available but never enforced for staff/admin | 01 | Medium | **Still open** |
| `staffAreas` recorded but not enforced on admin routes | 01 / 08 | Medium | **Still open** |
| Console authorize ticket advisory only | 05 | Medium | **Still open** |
| Dead mobile deep links (`chat`, `s/`, `r/`, `reset`, `software`) | 02 | Medium | **Routes added** in #2 — device smoke still open |
| Public ABR failure modes | 01 | Low | **Still open** |
| GitHub Actions billing lock | 09 | Ops | **Cleared** — coordination CI green (run 47374790047) |
| Desktop Rust / Soft AP / SPH / signing | 05 / 09 | Release | rustup OK; **MSVC linker missing**; Soft AP/SPH/signing still open |
| Better Auth `two_factor` schema drift | 01 | High → fixed | Migration `0002` (PROMPT 12); regenerate after better-auth upgrades |
| Stripe / Xero sandbox credentials | 04 / 09 | Ops | **Empty locally** — live payment/OAuth tests blocked |

---

## 5. Duplicated / conflicting implementations — avoid

| Risk | Rule |
|---|---|
| Second pricing engine | Only `packages/shared/src/pricing.ts` + `apps/api/src/services/pricing.ts` |
| Second auth system | Only Better Auth in `apps/api/src/auth.ts` |
| Marketing vs agent campaigns | Existing `campaigns` = staff push/email. v3.1 agent advertising = **new** table (e.g. `agent_campaigns`) |
| Allocation vs `linkedAgentId` | `businesses.linkedAgentId` is a precursor — extend into full Allocation workflow; do not invent a parallel link |
| Commission vs payouts | Extend `commission_entries` with v3.1 source types; add `payout_requests` rather than a second commission system |

---

## 6. Security themes

Every protected endpoint must verify: authentication → business membership → role → capability → resource ownership → approval status.

Critical privacy rules (v3.1):

- Public/catalogue/share/embed never return prices  
- Area Map and area-check logs: INKJETPRINT only (decision 70)  
- Agents never see other agents’ pins/campaigns/allocations  
- Agent consumables credit views: date, invoice no., category, qty, credit — **not** sell price or invoice total (decision 61)  
- Signed download URLs; upload keys owned by uploader  
- Printer commands local-network only  

---

## 7. Missing database models and APIs (v3.1)

### Exists (extend, do not replace)

`agent_profiles`, `leads`, `referral_links`, `commission_entries`, `agent_news`, marketing `campaigns`

### Missing (v3.1 §14.7–14.13 / §19)

| Record | Purpose |
|---|---|
| `allocations` | Allocated companies, rate, products covered, status, evidence, disclosure |
| `consumables_discount_requests` | Agent request → admin approval → contract price rows |
| `payout_requests` | Agent payout or apply balance to own order |
| `area_pins` | Postcode/suburb only — no customer PII |
| `agent_campaigns` (+ postcodes) | Advertising campaign workflow + protection |
| `area_checks` | Pre-quote postcode/ABN match log |
| `postal_areas` | ABS postcode reference (centre/boundary) |
| Commission entry extensions | `source`, allocation link, category/qty visibility fields |

APIs required: allocation CRUD/approve, discount request/approve, earnings/payout, pin create/list, agent campaign submit/approve, `POST /v1/area-check` (staff) + automatic check inside quote pipeline, Area Map read/export (admin).

---

## 8. Clickable demonstration

`09 Clickable Demo` is a static HTML walkthrough of phone, desktop, admin and agent screens with fictional sample data and **no real prices**. Use for UX orientation only — not as evidence of backend readiness.

---

## 9. Gap matrix (summary)

| Domain | Code written | Runtime proven | v3.1 complete |
|---|---|---|---|
| Auth / RBAC | Yes | No | Partial (needs hardening) |
| Catalogue (no prices) | Yes | No | Yes (Stage 1A) |
| Pricing / quotes / Xero | Yes | No | Partial (needs demo test + area check hook) |
| Stripe | Yes | No | Partial |
| Printers / warranty / console | Yes | No | Partial (device + SPH) |
| Site Gateway / desktop | Yes | No | Partial (signing later) |
| Support / rewards / notifications | Yes | No | Partial |
| Agent core (apply/leads/commission) | Yes | No | Partial |
| Allocations / pins / agent campaigns / Area Map | **No** | — | **No** |
| QA / CI / deployment | Minimal | No | No |

---

## 10. Recommended next actions

1. Keep this audit and the coordination docs as the single source for parallel agents.  
2. ~~Bootstrap the monorepo (install → migrate → seed → typecheck → test).~~ **Done (PROMPT 01).**  
3. Agents 01/04/09: fix high-risk API issues before pilot traffic.  
4. Agent 01: upgrade drizzle-orm (≥0.45.2) + nodemailer for audit/peer alignment; fix API production build strategy (bundler or NodeNext-compatible emit).  
5. Agent 05/09: install Rust and run `cargo check` for desktop.  
6. Agents 01/07/08: implement v3.1 agent block as Stage 1B after contracts land.  
7. Do not expand into Stage 2/3 features.

See also: `PROJECT-ARCHITECTURE.md`, `DEVELOPMENT-OWNERSHIP.md`, `MASTER-IMPLEMENTATION-TRACKER.md`, `IMPLEMENTATION-ROADMAP.md`, `OUTSTANDING-DECISIONS.md`.
