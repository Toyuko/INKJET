# PROMPT 25 — Stage 1A completion report

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00` (not `main`)  
**Spend:** AUD $0 · no AWS · no production deploy  
**Inputs:** `PROMPT-24-MASTER-GAP-ANALYSIS.md`, `FEATURE-COMPLETION-MATRIX.md`  
**Spec note:** Full App Plan v3.1 PDF is not in-repo; Stage 1A scope taken from Prompt 25 + controlling v3.1 docs.

### Verdict

Stage 1A **code paths largely already existed**. This prompt hardened gates, closed customer request-status gaps, improved ABR failure modes, enforced staffAreas on key admin routes, added optional staff 2FA enforcement, expanded web/mobile request UX, and added a Stage 1A test suite (**27/27 pass** including live staging cases where `IJP_API_BASE_URL` is set).

**Stage 1A is not fully PASS overall.** Several items remain **PARTIAL** or **BLOCKED** on owner credentials, assets, legal copy, or device builds. No fabricated catalogue/pricing/legal data.

Preserve Prompt 21–23 infra (Workers, Neon, R2, KV, Queues, Resend).

---

## Requirement scorecard

Statuses: **PASS** · **PARTIAL** · **BLOCKED** · **NOT STARTED**

### A. Customer registration and business approval

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Registration + verified email | **PARTIAL** | Better Auth + Resend wired; `requireVerifiedEmail` on onboarding/quotes/trials/rfqs/agent apply; `/me` exposes `emailVerified`. Prompt 23 Gate D inbox click still needs owner send approval. |
| Business details + ABN Lookup | **PARTIAL** / **BLOCKED** live ABR | Checksum validation works; onboarding continues if ABR fails. Public ABN returns **503 `abr_not_configured`** when `ABR_GUID` unset (no 500). **Owner must supply free ABR GUID** for live Lookup. |
| Admin approval workflow | **PARTIAL** | Admin approvals API + UI exist; area-gated `approvals`; staging approve→prices path not newly proven here. |
| Business access levels | **PARTIAL** | `awaiting_approval` / `approved` / `declined` encoded; role becomes awaiting until approved. |
| User roles and permissions | **PARTIAL** | Shared `can()` + `requireCan`; Stage 1A tests cover matrix samples. Device E2E thin. |
| Team invitations + role management | **PARTIAL** | Invites + member patch APIs exist; invite email depends on email provider/domain. |

### B. Catalogue

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Products + categories | **PARTIAL** | Seeded catalogue; public APIs; 51 active products. |
| Images / specs / compatibility | **PARTIAL** | Specs + compatibility APIs; R2 media for 26 images (Prompt 22); **25 images missing** (owner assets). |
| Spare parts | **PARTIAL** | API + mobile screen; customer spare-parts policy (dec 31) open. |
| Brochures + videos | **PARTIAL** | Product detail links brochure/docs + everyone videos; YouTube Watch needs `YOUTUBE_*` (**BLOCKED** keys). |
| Price modes (hidden / on request / RRP / RRP+yours) | **PARTIAL** | Enum + `priceViewFor` + server `POST /v1/prices` only. |
| No public price leakage | **PARTIAL**→stronger | Static + live catalogue/prices tests **PASS** against staging when URL set. Continuous scrape still recommended. |

### C. Customer requests

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Request quote | **PARTIAL** | Create/list/detail; verified-email gate; Xero enqueue **BLOCKED** without DEMO. |
| Request printer / trial / sample | **PARTIAL** | Unified `/v1/trials` create; **new GET `/v1/trials`** status list; web account + mobile list UX. |
| Free 21-day trial workflow | **PARTIAL** | Dispatch sets `dueOn = +21 days`; audit + customer notify on status change. |
| PO / RFQ uploads | **PARTIAL** | Presign + RFQ fileKeys ownership check; private R2 upload E2E still thin. |
| Request status + staff responses | **PARTIAL** | Customer quote/RFQ/trial status surfaces; staff trial status notify added. |

### D. Printer registration and warranty

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Serial + label photo | **PARTIAL** | Register API requires both; device camera smoke open. |
| Ownership / business association | **PARTIAL** | Claim squat fix + bind on approve (`0001`). |
| Warranty certificate | **PARTIAL** | Enqueue `warranty_certificate` on approve; CF Queue/PDF proof thin on staging. |
| 7-year ANSER / 12-month extension | **PARTIAL** | `warrantyFor` rules + admin approve kinds; tests assert no invented “other” years. |
| Admin review + audit | **PARTIAL** | Approvals + `audit_log` on decide; registration area gate. |

### E. Support and resources

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Cartridge Care Guide | **PARTIAL** | Web + mobile ack; copy fix (dec 49) still open. |
| Error code lookup | **PARTIAL** | U2 + SPH public endpoints. |
| Downloads library / manuals | **PARTIAL** | Library access rules; assets/`SDS` incomplete. |
| YouTube Watch / gallery | **BLOCKED** / **PARTIAL** | Code present; needs YouTube keys / content. |
| Google review link | **PASS** (link only) | Shared `CONTACT.googleReviewUrl`; mobile + **web account** card; no review rewards. |
| Secure file downloads | **PARTIAL** | Signed GET; staging private-upload proof incomplete. |

### F. Agent Stage 1A

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Registration / onboarding / approval | **PARTIAL** | Apply + status + admin approve; verified-email on apply. |
| Resource library | **PARTIAL** | Shared library with audience rules. |
| Referral links | **PARTIAL** | Created on business create; `/r/:code`, embed. |
| Lead registration + attribution | **PARTIAL** | Leads + clash protection; staging proof thin. |
| Agent status + admin approval | **PARTIAL** | Status API + admin decision + audit. |

### G. Admin

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Customer / agent approval | **PARTIAL** | Approvals inbox + area enforcement. |
| Product / category management | **PARTIAL** | Admin catalogue pages + API. |
| User / role management | **PARTIAL** | Staff page; member roles via account APIs. |
| Quote queue / request management | **PARTIAL** | Quote queue area-gated; RFQ/trial/trade-in approvals. |
| Basic reporting | **PARTIAL** | Dashboard live counts API. |
| Staff 2FA | **PARTIAL** | `REQUIRE_STAFF_2FA` env (default **false**); enable for pilot. |

---

## Code changes in this prompt (non-exhaustive)

| Area | Change |
| --- | --- |
| ABN | Soft 503 when GUID missing; `AbrNotConfiguredError` |
| Auth context | `emailVerified` + `twoFactorEnabled` on actor/`Me`; staff 2FA gate flag |
| Staff areas | Enforced on approvals, trials, quote queue when areas list non-empty |
| Sales | `GET /v1/trials`; verified email on trials/RFQs; media key ownership; trial audit |
| Admin trials | Audit + customer notify; 21-day dueOn retained |
| Agents | Verified email on apply |
| Web account | Verify banner; trials/RFQs tables; Google review; error states |
| Mobile trial | Existing request status list |
| CSS | 360px account/auth usability |
| Tests | `apps/api/test/stage-1a.test.ts` |
| Env examples | `ABR_GUID`, `REQUIRE_STAFF_2FA`, YouTube placeholders |

No new Drizzle tables (not required). No AWS. No production. No `main` merge.

---

## Tests

```text
pnpm --filter @ijp/api exec node --import tsx --test test/stage-1a.test.ts test/price-privacy.test.ts test/permissions.test.ts
→ 27 pass / 0 fail (live cases ran when IJP_API_BASE_URL pointed at staging)
```

Covered: registration gates, verified/unverified implications, ABN soft-fail, roles, public vs priced access, price leakage static/live, quote/trial/RFQ gates, warranty eligibility, agent apply static, admin area static.

**Not claimed:** full authenticated staging E2E for approve→pay, device camera, EAS build, 390/360 visual QA by human (CSS breakpoints added).

---

## Owner input required (stop points)

1. **Approve Prompt 23 send** — verify email E2E to `touy_smith@hotmail.com`.  
2. **`ABR_GUID`** — free ABR registration; set Worker secret / env.  
3. **Stripe test keys** — accept/pay path (commerce).  
4. **Xero DEMO** — quote sync.  
5. **`YOUTUBE_API_KEY` + `YOUTUBE_CHANNEL_ID`** — Watch tab.  
6. **25 missing product images** — owner assets only.  
7. **Enable `REQUIRE_STAFF_2FA=true`** after staff enrol 2FA.  
8. **Legal / Care Guide copy** (dec 29, 49) — do not invent.  
9. **EAS / device** — mobile smoke.  
10. **MSVC** — desktop (Stage 1B adjacent).

---

## Matrix update

See `docs/FEATURE-COMPLETION-MATRIX.md` (Prompt 25 revisions).

---

## Follow-up from frontend audit

Findings from [Frontend audit](2c478234-379e-4844-91c1-f2cf8730d1d7) applied in the same Prompt 25 window:

| Finding | Fix |
| --- | --- |
| Mobile sign-up called `onboarding.business` before email verify (would 403) | Sign-up stashes payload; `/(auth)/verify-email` completes after verify |
| No path to add business after verify | `account/add-business` + Account tab CTAs |
| Mobile lacked verify/resend UI | New verify-email screen + sign-in redirect when unverified |
| Desktop CSP blocked Workers staging host | `connect-src` includes `inkjetprint-api-staging.ijp-touy.workers.dev` |
| EAS / preview env pointed at non-existent `staging-api.inkjetprint.com.au` | `eas.json` + `.env.preview.example` → Workers URL |
| Web `/agent` static; web downloads titles-only; contact mailto | Documented as PARTIAL — not rebuilt this prompt |
| Legal Privacy/Terms pages missing | Still NOT STARTED (lawyer copy) |

---

## Waiting for approval

Reply **`approved — Prompt 25 accepted`** to lock this report, or list changes.  
Next recommended: Prompt 26 (staging security live suite) or finish Gate D + ABR GUID wiring once credentials arrive.
