# PROMPT 24 — Master specification audit & gap analysis

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00` (not `main`)  
**Controlling specification:** INKJETPRINT App Plan v3.1 — Developer Specification (4 December 2026)  
**Method:** Read coordination docs that encode v3.1 + inspect live repository (schema, routes, services, apps, tests, Prompt 21–23 reports).  
**Spend / deploy rules:** AUD $0 target preserved · no AWS · no paid upgrades without approval · no production deploy · no merge to `main` · no feature rebuild in this prompt.

### Spec source note

The full App Plan v3.1 PDF is **not checked into this repository**. Requirements below are taken from the controlling in-repo artefacts that state **v3.1 wins**: `README.md`, `docs/TECHNICAL-AUDIT.md`, `docs/SHARED-DATA-CONTRACTS.md`, `docs/OUTSTANDING-DECISIONS.md` (§21 decisions), `docs/MASTER-IMPLEMENTATION-TRACKER.md`, `docs/IMPLEMENTATION-ROADMAP.md`, `docs/BUILD-STATUS.md`, `docs/API-INTEGRATION-STANDARDS.md`, plus Prompt 21–23 reports.

**Verdict:** Substantial Stage 1A **code** exists across API, web, mobile and desktop. Zero-cost **staging** (Neon + Cloudflare Worker + R2 media + Resend secret) is live. Almost no product surface is **COMPLETE** under Prompt 24 rules (implemented **and** tested end-to-end). Commerce (Xero/Stripe), ABR live lookup, device/desktop builds, and all v3.1 agent §14.7–14.13 features remain open. **Not** Stage 1A pilot-ready.

Companion deliverables:

- `docs/FEATURE-COMPLETION-MATRIX.md`
- `docs/DEVELOPMENT-ROADMAP.md`

---

## 1. Repository baseline (preserved)

| Layer | Location | Evidence |
| --- | --- | --- |
| DB schema | `packages/db/src/schema/{auth,core,catalogue,sales,equipment,engage}.ts` | **67 tables** class (auth 5 · core 7 · catalogue 10 · sales 6 · equipment 8 · engage ~31) — **no** v3.1 allocation/pin/campaign tables |
| Migrations | `packages/db/drizzle/0000_*.sql`, `0001_warranty_claim_business.sql`, `0002_better_auth_two_factor_fields.sql` | Applied on local Docker + Neon `ijp_staging` (Prompt 21) |
| API routes | `apps/api/src/routes/{public,account,sales,printers,console,library,software,team,agents,growth,admin,webhooks}.ts` | Mounted under `/v1` (+ Better Auth `/api/auth/*`) |
| API services | `apps/api/src/services/{pricing,xero,stripe,email,abn,push,documents,youtube,console}` + `services/email/*` | Real logic written; many need live credentials |
| Workers | `apps/api/src/workers` + CF Queues on Worker | BullMQ local; Cloudflare Queues on staging |
| Shared rules | `packages/shared` | Pricing, roles, warranty, commission, brand bans, **areaCheck stub** |
| Protocol | `packages/protocol` | NexGen V2.3.1 + byte tests |
| Web | `apps/web` Next.js 16 | Public + `/account` + full `/admin` + `/embed` |
| Mobile | `apps/mobile` Expo SDK 58 | Five tabs + deep routes + agent portal (v3.0) |
| Desktop | `apps/desktop` Tauri 2.12 | Console / Gateway / Software / Downloads UI + Rust — **MSVC blocked** |
| CI | `.github/workflows/ci.yml` | Typecheck + `pnpm test` only; live HTTP skipped |
| Staging | Prompt 21–23 | Worker `inkjetprint-api-staging` · Neon · R2 media · Resend secret · Vercel Preview `API_URL` |

**Do not delete** existing Stage 1A modules. **Do not duplicate** tables. Extend `commission_entries` / `linkedAgentId` per contracts — do not invent parallel systems.

---

## 2. Prompt 21–23 infrastructure status (preserve)

| Prompt | Result | Gap for Stage 1A |
| --- | --- | --- |
| **21** Zero-cost activation | Neon `inkjetprint-staging` / `ijp_staging`; Worker live; KV rate limit; Queues bound; Vercel Preview `API_URL` | Files R2 was blocked then superseded by 22; transactional email deferred to 23 |
| **22** R2 media | Bucket `ijp-inkjetprint-staging-media`; 26 product + 12 brand images; `/media/catalogue/**`; Neon `image_key` sync | **25** catalogue products still missing images; private `uploads/` not fully exercised for PO/warranty |
| **23** Email verification | Resend HTTP adapter; Worker secret; From `onboarding@resend.dev`; authorized recipient `touy_smith@hotmail.com` | Gate D inbox E2E / verify-link / protected-route proof **PENDING owner send approval** (sandbox-only recipient) |

---

## 3. Audit area details (17)

Status vocabulary: **COMPLETE** · **PARTIAL** · **UI ONLY** · **NOT STARTED** · **BLOCKED** · **DEFERRED**.

Effort bands: **S** ≤2d · **M** 3–7d · **L** 1–3w · **XL** >3w (engineering calendar, single stream).

---

### 3.1 Authentication, registration, verification, sessions

| Field | Content |
| --- | --- |
| Spec | §04 (auth/RBAC); decisions on 2FA (E12) |
| Status | **PARTIAL** (+ **BLOCKED** until Gate D inbox proof closes) |
| Implementation | `apps/api/src/auth.ts` (Better Auth email/password, verification, 2FA plugin, Expo, bearer); `requireVerifiedEmail` in `lib/context.ts`; web `sign-in`, `verify-email`, `register`; mobile `(auth)/sign-in\|sign-up` |
| DB | `user`, `session`, `account`, `verification`, `two_factor` |
| API | `/api/auth/*`; `/v1/me`; onboarding gated by verified email |
| Frontend | Web + mobile auth screens; desktop `SignIn.tsx` |
| Tests | Local E2E auth cases (Prompt 12); `email-resend.test.ts` unit; **staging** verify-link click **not** closed |
| Missing | Staff/admin **2FA enforcement**; password-reset device smoke; Gate D Resend delivery confirmation; domain From for non-sandbox recipients |
| Dependencies | Resend (free) · optional custom domain later (approval) |
| Effort | M |
| Acceptance | Sign-up → real inbox → verify → session → gated `/v1` works on staging; staff without 2FA cannot hit admin (once enforced) |

---

### 3.2 Business registration, ABN Lookup, approval

| Field | Content |
| --- | --- |
| Spec | Onboarding / business approval; ABR |
| Status | **PARTIAL** / **BLOCKED** (live ABR) |
| Implementation | `POST /v1/onboarding/business`; `GET /v1/abn/:abn` → `services/abn.ts`; admin approvals UI |
| DB | `businesses`, `members`, `block_list`, `settings` |
| API | `account.ts` onboarding; `public.ts` ABN; `admin.ts` approvals |
| Frontend | Web register / account; mobile sign-up with ABN; `admin/approvals`, `admin/customers` |
| Tests | E2E onboarding → `awaiting_approval` (local); ABR live needs GUID |
| Missing | `ABR_GUID` on Worker/local; ABR failure UX polish; staff approval → price group / methods path proven on staging |
| Dependencies | Free ABR GUID registration |
| Effort | S–M |
| Acceptance | Valid ABN returns ABR payload; invalid/blocked handled; staff can approve to `approved` with price group |

---

### 3.3 User roles, permissions, team invitations

| Field | Content |
| --- | --- |
| Spec | §04 roles/capabilities |
| Status | **PARTIAL** |
| Implementation | `@ijp/shared` roles; `loadActor` / `requireCan` / `requireApproved`; invites + member patches in `account.ts`; team routes |
| DB | `members`, `invites`, `staff`, `team_*` |
| API | `/v1/business/members`, invites, team request/chat |
| Frontend | Mobile `account/team-members`, `team/*`; web account; admin staff |
| Tests | `permissions.test.ts`, security pack (static); live HTTP often skipped |
| Missing | Enforce or remove `staffAreas` on admin routes; permission matrix device/UI proof; invite email delivery on staging |
| Dependencies | Email (23); auth sessions |
| Effort | M |
| Acceptance | Role×capability matrix green on staging; staffAreas either enforced or deleted |

---

### 3.4 Catalogue, products, compatibility, price visibility

| Field | Content |
| --- | --- |
| Spec | §02 catalogue; price privacy ground rule |
| Status | **PARTIAL** (price privacy **code + local HTTP proven**; media incomplete) |
| Implementation | Public catalogue strips prices; `POST /v1/prices` gated; seed 55 products / 51 public; R2 `/media/catalogue/**`; web products + image map |
| DB | `categories`, `products`, `product_media`, `spare_parts`, `compatibility`, `price_*` |
| API | `public.ts` catalogue; `sales.ts` `/prices`; admin catalogue/pricing |
| Frontend | Web `products/*`, `p/[slug]`; mobile shop/product; admin catalogue |
| Tests | `price-privacy.test.ts`; e2e catalogue privacy PASS; `r2-media.test.ts` |
| Missing | 25 product images; SDS (decision 22); HOLD product decisions; admin catalogue audit pass |
| Dependencies | Asset pack / ANSER; R2 (done for matched set) |
| Effort | M (content) + S (wiring) |
| Acceptance | No public price leak scrape; all Stage 1A SKUs have approved imagery or explicit “image pending” |

---

### 3.5 Quotes, Xero, PO, RFQ workflows

| Field | Content |
| --- | --- |
| Spec | §05–05.7; area-check gate §14.12 |
| Status | **PARTIAL** / **BLOCKED** (Xero DEMO) |
| Implementation | Quote create/list/accept/decline/rerequest; PO upload presign; RFQ; review path; Xero service + OAuth state fix; areaCheck **stub** always house/proceed |
| DB | `quotes`, `rfqs`, `orders` (on accept), `settings` (xero tokens) |
| API | `sales.ts`; `webhooks.ts` Xero; admin quotes/rfqs |
| Frontend | Mobile quotes/rfq; web account quotes; admin quotes |
| Tests | Security accept/decline unit; live Xero **BLOCKED** |
| Missing | Live DEMO company sync; automatic quote under limit (1B); real area-check gate; concurrency proof on staging |
| Dependencies | Xero DEMO credentials; area schema (Phase 5) for full gate |
| Effort | L (commerce proof) · XL with full area-check |
| Acceptance | Draft SENT quote + PDF in Xero DEMO; PO attach; accept/decline atomic under concurrency |

---

### 3.6 Trials, sample prints, printer requests

| Field | Content |
| --- | --- |
| Spec | Trials/samples in sales + agent flows |
| Status | **PARTIAL** |
| Implementation | `trials` table; sales trial/sample endpoints; admin trial status transitions; agent dashboard trial counts |
| DB | `trials` |
| API | `sales.ts` trial routes; `admin.ts` trial approval |
| Frontend | Mobile `trial.tsx`; admin approvals |
| Tests | No dedicated live E2E |
| Missing | Staging happy-path; sample vs trial rules confirmation; dispatch logistics UX |
| Dependencies | Approvals staff; optional Xero |
| Effort | M |
| Acceptance | Request → staff approve/dispatch → status visible to customer/agent |

---

### 3.7 Printer registration, warranty, QR tags

| Field | Content |
| --- | --- |
| Spec | §09; decision 50 warranty |
| Status | **PARTIAL** |
| Implementation | Register serial + label photo; warranty rules in `@ijp/shared/warranty.ts`; claim squat fix + `0001`; QR routes; admin equipment approvals |
| DB | `equipment`, `warranty_registrations` |
| API | `printers.ts`; admin equipment |
| Frontend | Mobile `printers/register`, `q/[code]`; web `q/[code]`; admin equipment |
| Tests | Shared warranty unit tests; claim squat covered in security batch (code) |
| Missing | Device camera smoke; warranty PDF worker on CF Queues; lawyer wording (dec 9/52); U2 years (dec 57) |
| Dependencies | Storage uploads; document worker; legal |
| Effort | M–L |
| Acceptance | Register → pending → staff approve → warranty dates; QR opens correct printer; no pre-approval claim |

---

### 3.8 Downloads, manuals, videos, support

| Field | Content |
| --- | --- |
| Spec | §10–11 |
| Status | **PARTIAL** |
| Implementation | Library access rules + download logs; support tickets; care guide ack; videos/gallery; YouTube service stubbed on keys |
| DB | `documents`, `download_logs`, `videos`, `gallery_items`, `support_tickets` |
| API | `library.ts`; support via admin/account; growth/watch paths |
| Frontend | Web downloads + account support/care-guide; mobile support/*; admin documents/videos/support |
| Tests | Access rules partially covered; no signed-URL staging proof |
| Missing | `assets:upload` to R2/files; SDS; YouTube key; Care Guide PDF copy (dec 49); offline pack (1B) |
| Dependencies | R2/files bucket or equivalent; content |
| Effort | L |
| Acceptance | Entitled download via signed URL; ticket create/reply; care-guide ack persisted |

---

### 3.9 Customer dashboard and mobile application

| Field | Content |
| --- | --- |
| Spec | §07 customer app; web portal |
| Status | **PARTIAL** |
| Implementation | Web `/account` (quotes, printers, gateways, support, rewards); mobile five tabs + deep routes (Prompt 11 #2) |
| DB | Cross-cutting |
| API | account/sales/printers/console/library |
| Frontend | `apps/web/src/app/account/**`; `apps/mobile/app/**` |
| Tests | No device E2E; web account needs staging session |
| Missing | EAS dev build; PaymentSheet; push tokens; order list UX; “Your agent” card (v3.1 dec 60) |
| Dependencies | Staging auth; EAS credentials; Stripe |
| Effort | L |
| Acceptance | Approved customer can browse shop (no client prices), request quote, see printers, open support on device + web |

---

### 3.10 Agent registration, leads, referrals (v3.0)

| Field | Content |
| --- | --- |
| Spec | §14.1–14.6 |
| Status | **PARTIAL** |
| Implementation | Apply, dashboard, leads with 90-day protection/conflicts (`agent-leads.ts`), commissions list, news, website kit + `/embed/[code]` |
| DB | `agent_profiles`, `leads`, `referral_links`, `commission_entries`, `agent_news` |
| API | `agents.ts`, `growth.ts` |
| Frontend | Mobile `agent/*`; web `agent`, `agent/apply`, `embed` |
| Tests | No financial E2E; embed framing documented |
| Missing | Staging apply→approve; commission from paid invoice; Spam Act embed controls proof |
| Dependencies | Admin approval; Xero paid events for commissions |
| Effort | M–L |
| Acceptance | Lead clash rules hold; embed has no prices; enquiry creates agent lead |

---

### 3.11 Agent v3.1 — allocations, pins, campaigns, commissions

| Field | Content |
| --- | --- |
| Spec | §14.7–14.13, §19; decisions 58–72 |
| Status | **NOT STARTED** (stub only) |
| Implementation | `packages/shared/src/areaCheck.ts` stub; call site comment in `pricing.ts`; contracts in `SHARED-DATA-CONTRACTS.md` — **no tables** |
| DB | Missing: `allocations`, `consumables_discount_requests`, `payout_requests`, `area_pins`, `agent_campaigns`, `area_checks`, `postal_areas`; commission extensions |
| API | Not present |
| Frontend | No allocation/pin/campaign/earnings UI beyond v3.0 |
| Tests | None (Area Map isolation Phase 5) |
| Missing | Entire Phase 5 sequence |
| Dependencies | Schema + open decisions (58–72); Xero for payouts |
| Effort | **XL** |
| Acceptance | Connected commercial system per roadmap Phase 5 exit; Area Map admin-only; agent privacy rules hold |

---

### 3.12 Admin dashboard and staff management

| Field | Content |
| --- | --- |
| Spec | §15 |
| Status | **PARTIAL** |
| Implementation | Broad admin pages (approvals, quotes, customers, catalogue, pricing, documents, videos, equipment, fleet, installed base, support, rewards, vouchers, commissions, campaigns, mailing list, staff, audit, integrations, reports) |
| DB | Cross-cutting + `staff`, `audit_log`, `settings` |
| API | `admin.ts` (large) |
| Frontend | `apps/web/src/app/admin/**` |
| Tests | Admin secret deny anonymous PASS; metrics claimed “live counts” in #8 — staging proof thin |
| Missing | Orders/dispatch screens; Area Map; allocation/payout approvals; staffAreas; enforce 2FA |
| Dependencies | Auth; commerce creds for integrations page |
| Effort | L |
| Acceptance | Staff can run Stage 1A approvals without demo hardcoded metrics; secrets locked to admin |

---

### 3.13 Orders, payments, returns, trade-ins

| Field | Content |
| --- | --- |
| Spec | §06 payments; §15 orders; returns/trade-ins |
| Status | **PARTIAL** / **BLOCKED** (Stripe) |
| Implementation | Orders created on quote accept; Stripe SetupIntent/methods/webhooks **code**; trade-in + returns via tickets/trade_ins; **no** customer order list API/page; **no** admin dispatch/tracking UX |
| DB | `orders`, `payment_methods`, `trade_ins`, `support_tickets`, `credit_ledger` |
| API | sales payments; accept path; webhooks |
| Frontend | Mobile payments/trade-in; admin support; **no** orders admin |
| Tests | No PAN in PG PASS; Stripe live **BLOCKED** |
| Missing | Test keys; PaymentSheet; order list + dispatch fields; returns workflow polish |
| Dependencies | Stripe test mode keys (free) |
| Effort | L |
| Acceptance | Save card in test mode; charge on accept with idempotency; order visible to customer/staff with status |

---

### 3.14 Printer Console, NexLink, Xonnect, desktop

| Field | Content |
| --- | --- |
| Spec | §09.3–09.7; decision 43–45, 48 |
| Status | **PARTIAL** / **BLOCKED** (MSVC / device / Soft AP / SPH) |
| Implementation | Console + gateway API; protocol package; mobile console + `printer-net`; desktop pages Console/Gateway/Software/Downloads; cloud cannot start/stop (authorize ticket advisory still open) |
| DB | `console_printers`, `printer_status_history`, `printer_commands`, `gateways`, `xonnect_sites`, `software_download_checks` |
| API | `console.ts`, gateway token routes, `software.ts` |
| Frontend | Mobile `console/*`, `software/*`; desktop pages; web nexlink |
| Tests | Protocol byte tests; no LAN/SPH; `cargo check` blocked |
| Missing | VS Build Tools; Soft AP password (47); Apple multicast; signing/notarisation (48); console authorize hardening |
| Dependencies | Hardware; certs; MSVC |
| Effort | XL (device reality) |
| Acceptance | List/check printers on LAN; gateway heartbeat; Xonnect check without storing licence keys; desktop builds |

---

### 3.15 Notifications and mailing list

| Field | Content |
| --- | --- |
| Spec | §13; decision 53–54 |
| Status | **PARTIAL** |
| Implementation | Templates seeded (~50); inbox API; push token registration; mailing list DOI + re-DOI fix; campaigns (marketing) |
| DB | `notification_templates`, `notifications`, `mailing_list`, `campaigns`, `push_tokens` |
| API | account inbox; growth subscribe/confirm/unsubscribe; admin mailing/campaigns |
| Frontend | Web mailing confirm/unsub; account marketing switch; mobile inbox |
| Tests | DOI cases in e2e; push device not run |
| Missing | EAS push; Resend for transactional templates beyond verify; v3.1 notification codes (N065…) |
| Dependencies | Email; EAS |
| Effort | M |
| Acceptance | DOI round-trip; unsubscribe; inbox item after staff event; push on device (when tokens exist) |

---

### 3.16 Security, privacy, audit logs, legal

| Field | Content |
| --- | --- |
| Spec | §20; ground rules; decision 29 legal |
| Status | **PARTIAL** |
| Implementation | Prompt 11 security batch (accept/decline, admin secrets, Xero state, mailing re-DOI, trusted IP, claim squat); `audit_log`; agreements tables; price privacy |
| DB | `audit_log`, `agreements`, `agreement_acceptances` |
| API | Middleware + admin audit views |
| Frontend | Admin audit; **no** dedicated public Privacy/Terms pages found under `app/` |
| Tests | security-pack / permissions (static); live suite gated |
| Missing | Legal copy pages + lawyer (29); staff 2FA; Area Map privacy tests; dependency audit (drizzle/nodemailer); OpenAPI |
| Dependencies | Legal review; Phase 5 for Area Map |
| Effort | M–L |
| Acceptance | Security pack green against staging URL; Privacy/Terms published; audit entries for sensitive admin actions |

---

### 3.17 Infrastructure, CI/CD, production separation

| Field | Content |
| --- | --- |
| Spec | §18 stack; zero-cost path Prompt 20–21 |
| Status | **PARTIAL** |
| Implementation | Vercel Preview web; CF Worker API; Neon; R2 media; Queues; CI typecheck/test; AWS pack archived; `main` untouched |
| DB | Neon staging vs local Docker |
| API | `cf-entry.ts` Worker |
| Frontend | Preview env `API_URL` |
| Tests | CI green historically; staging health via `/api/staging-status` |
| Missing | Production separation runbook drill; backups restore; custom domain; API `tsc` emit; files bucket for private uploads; no prod promote |
| Dependencies | Owner approvals for domains/paid |
| Effort | M ongoing |
| Acceptance | Staging-only deploys; secrets not in git; restore drill documented and tested; production remains dark |

---

## 4. Priority buckets

### P0 — Security, data integrity, broken core workflows

1. Close Prompt 23 Gate D (verification email → link → `emailVerified` → gated routes) on staging.  
2. Wire live security/permission suite to staging `IJP_API_BASE_URL`.  
3. Enforce staff/admin 2FA (or formally defer with risk acceptance).  
4. Enforce or remove `staffAreas`.  
5. Harden console authorize ticket (advisory → real gate).  
6. Keep quote accept/decline concurrency proof on Worker + Neon.  
7. Dependency upgrades (drizzle ≥0.45.2 peer/GHSA; nodemailer path already Resend-primary on Worker).

### P1 — Stage 1A usable pilot

1. ABR GUID on staging.  
2. Stripe **test** keys + PaymentSheet/accept path.  
3. Xero **DEMO** OAuth + draft quote.  
4. Business approve → priced quote path on staging.  
5. Private uploads (PO, warranty photo) on R2.  
6. EAS development build + mobile smoke.  
7. Remaining catalogue images (owner assets only).  
8. Warranty registration device smoke + PDF job.  
9. Mailing list + verify email operational.  
10. Admin Stage 1A approvals inbox proven with real staging data.

### P2 — Stage 1B public-release requirements

1. Auto-quote under limit; BECS; order list/dispatch/tracking.  
2. Desktop MSVC + packaging; Soft AP; SPH validation.  
3. Offline docs pack; video upload pipeline.  
4. Push on devices; marketing cadence.  
5. Legal pages + store listings.  
6. Signing / notarisation (decision 48).  
7. Content holds (SDS, YouTube, HOLD SKUs).

### P3 — Stage 2 / Stage 3 / v3.1 agent block

1. Full §14.7–14.13 schema + APIs + Area Map (Phase 5).  
2. Subscriptions / Care / calculators / marketplace / NZ / RCTIs / firmware OTA / assistant (per BUILD-STATUS “Not built”).  
3. AWS paid staging (only if zero-cost path abandoned with approval).

---

## 5. Cross-cutting risks

| Risk | Severity | Note |
| --- | --- | --- |
| Marking UI screens “done” without staging/device proof | High | Violates Prompt 24 rule |
| Area-check stub always proceeds | High for agent commercial integrity | Blocks honest “allocation-aware quoting” |
| Xero/Stripe empty env | High for pilot | Code present ≠ commerce works |
| Resend sandbox single recipient | Medium | OK for Gate D; blocks multi-user email tests until domain |
| Desktop without MSVC | Medium | Stage 1B desktop path |
| 25 missing product images | Medium | Visual completeness |
| Open decisions 42–72 | Medium–High | Do not invent rates/legal copy |

---

## 6. Explicit non-goals (this prompt)

- No large feature implementation  
- No production deploy / no `main` merge  
- No AWS / no paid upgrades  
- No invented product data, pricing, or business rules  
- No duplicate agent/commission systems  

---

## 7. Ten highest-priority development tasks (ordered)

See `docs/DEVELOPMENT-ROADMAP.md` § “Prompt 25 onward”. Summary:

1. Finish email verification E2E (Prompt 23 Gate D)  
2. Staging security + price-privacy live harness  
3. ABR GUID + business approval staging path  
4. Stripe test commerce slice  
5. Xero DEMO quote sync  
6. Private R2 uploads for PO/warranty  
7. Staff 2FA + staffAreas decision  
8. Mobile EAS smoke (auth → catalogue → quote request)  
9. Warranty register + admin approve on staging  
10. Orders visibility MVP (customer list + admin status) **or** defer explicitly to Prompt after commerce  

**Wait for owner approval before starting Prompt 25 implementation.**
