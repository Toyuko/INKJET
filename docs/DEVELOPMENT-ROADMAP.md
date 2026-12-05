# Development roadmap — post Prompt 24

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00`  
**Inputs:** `PROMPT-24-MASTER-GAP-ANALYSIS.md`, `FEATURE-COMPLETION-MATRIX.md`, Prompt 21–23 reports, existing `IMPLEMENTATION-ROADMAP.md` (Phases 0–6 still valid; this file sequences **next prompts**).

**Hard rules:** Preserve Prompt 21–23 infra · AUD $0 · no AWS · no paid upgrades without approval · no production · no `main` merge · no invented business rules · no duplicate tables.

---

## 1. Current position

| Milestone | State |
| --- | --- |
| Phase 0–2 (docs, bootstrap, PR #1–#9) | Done on coordination branch |
| Phase 3 Stage 1A harden + commerce | Stage 1A + commerce **code done**; **blocked** on credentials + device tooling (PROMPT 25–26) |
| Zero-cost staging API + Neon + R2 media | Live (21–22) |
| Resend verification | Wired; Gate D awaiting owner send approval (23) |
| Phase 5 v3.1 agent block | **Not started** |
| Stage 1A pilot-ready | **No** |

---

## 2. Dependency graph (critical path)

```text
[Prompt 23 Gate D: email verify E2E]
        │
        ▼
[Staging live security + price-privacy harness]
        │
        ├──────────────────────┬─────────────────────────┐
        ▼                      ▼                         ▼
[ABR GUID + business     [Stripe test keys +       [Private R2 uploads
 approval staging]        accept/PaymentSheet]      PO / warranty photo]
        │                      │                         │
        └──────────┬───────────┴───────────┬─────────────┘
                   ▼                       ▼
            [Xero DEMO quote]      [Warranty admin approve
                   │                + document job]
                   ▼
            [Mobile EAS smoke: auth → catalogue → quote]
                   │
                   ▼
            [Orders visibility MVP] ── optional parallel after accept works
                   │
                   ▼
            [Stage 1A pilot checklist] ── then Stage 1B / Phase 5
```

**Blocked off critical path until owner supplies:** Stripe test keys, Xero DEMO app, ABR GUID, MSVC Build Tools, EAS/Apple/Google tokens, legal copy, ANSER assets/SDS.

---

## 3. Parallel workstreams (safe concurrent)

| Stream | Can run in parallel with | Must wait for |
| --- | --- | --- |
| **S0** Email Gate D + Resend ops | Docs only until send approved | Owner approval to send |
| **S1** Security harness vs staging URL | S0 partial (auth) | Worker health; test users |
| **S2** ABR + onboarding UX | S1 | ABR_GUID |
| **S3** Stripe test commerce | S1 (auth + approved biz) | Stripe test secrets |
| **S4** Xero DEMO | S1 | Xero DEMO secrets; prefer after quote create stable |
| **S5** Private R2 uploads | S1 | MEDIA/files bucket policy |
| **S6** Catalogue missing images | Anything (content) | Owner image files only |
| **S7** Staff 2FA + staffAreas | S1 | Product decision enforce vs remove areas |
| **S8** Mobile EAS smoke | S0–S2 | EAS credentials + API_URL |
| **S9** Desktop MSVC | Independent | VS Build Tools on build machine |
| **S10** Legal Privacy/Terms pages | Independent | Lawyer/approved copy (dec 29) |
| **S11** v3.1 schema design spikes | Docs/contracts only | Do **not** migrate until Phase 5 kickoff + decisions |

**Do not parallelise:** inventing allocation tables while commerce Stage 1A unfinished; production DNS; paid Cloudflare/AWS.

---

## 4. Task order by priority

### P0 (immediate)

| # | Task | Owner hint | Depends | Parallel? |
| --- | --- | --- | --- | --- |
| 1 | Complete Prompt 23 Gate D (inbox → verify → gated route) | 01 / 09 | Owner send approval | No (gate) |
| 2 | Point `IJP_API_BASE_URL` at staging; green security + price-privacy live cases | 09 / 01 | 1 | After 1 |
| 3 | Staff/admin 2FA enforcement design + implement | 01 | Auth | With 2 |
| 4 | Enforce or delete `staffAreas` | 01 / 08 | Decision | With 2 |
| 5 | Console authorize hardening spike | 05 / 01 | — | Yes |
| 6 | Quote accept concurrency proof on Worker | 01 / 04 | Staging | With 2 |

### P1 (Stage 1A pilot)

| # | Task | Owner hint | Depends | Parallel? |
| --- | --- | --- | --- | --- |
| 7 | Set `ABR_GUID`; fix ABR failure modes | 01 | Free ABR account | Yes after 2 |
| 8 | Staging business approve → price group → `/prices` | 08 / 04 | 7, 1 | After 7 |
| 9 | Stripe test SetupIntent + accept charge | 04 | Test keys, 8 | After keys |
| 10 | Xero DEMO OAuth + draft quote | 04 | DEMO app, 8 | Parallel with 9 once 8 done |
| 11 | Private upload path (PO, label photo) on R2 | 01 / 09 | Bucket | Parallel with 8 |
| 12 | Warranty register → admin approve on staging | 02 / 05 / 08 | 11 | After 11 |
| 13 | EAS dev build + mobile smoke | 02 / 09 | 1, 8 | After API stable |
| 14 | Catalogue image gap fill (25) | 03 | Owner assets | Anytime |
| 15 | Mailing list DOI via Resend on staging | 06 | 1 | With 8 |

### P2 (Stage 1B)

| # | Task | Notes |
| --- | --- | --- |
| 16 | Orders list + admin dispatch/tracking MVP | **Done in Prompt 26** (API + admin + web account; mobile screen still open; live E2E needs keys) |
| 17 | Auto-quote under limit | After Xero stable |
| 18 | BECS / PaymentSheet polish | Stripe |
| 19 | Desktop MSVC + Tauri package | Toolchain |
| 20 | Soft AP / SPH lab | Hardware + dec 47/39 |
| 21 | Push via EAS | Tokens |
| 22 | Offline docs + video pipeline | Assets |
| 23 | Legal pages + store listing copy | dec 29/1/56 |
| 24 | Signing / notarisation | dec 48 — paid certs need approval |

### P3 (Phase 5 / Stage 2+)

| # | Task | Notes |
| --- | --- | --- |
| 25 | v3.1 schema migration (allocations…postal_areas) | After Stage 1A pilot bar |
| 26 | Area-check real implementation + quote gate | Replaces stub |
| 27 | Agent UI allocations/pins/campaigns/payouts | With admin Area Map |
| 28 | Stage 2+ product bets | Per BUILD-STATUS — stay deferred |

---

## 5. Recommended Prompt 25 onward (exact order)

Await **owner approval** before executing. Each prompt should stay staging-only unless stated.

| Prompt | Title | Goal | Exit criteria | Parallel prompts |
| --- | --- | --- | --- | --- |
| **25** | Email verification Gate D close-out | Finish Prompt 23: one Hotmail verify, link, protected route, update report PASS/FAIL | Staging user `emailVerified=true`; report complete | None (short) |
| **26** | Staging security & privacy live suite | Run API security-pack + price-privacy against Worker; fix regressions only | CI or documented run green with `IJP_API_BASE_URL` | After 25 |
| **27** | ABR + business approval staging path | `ABR_GUID` secret; onboarding + admin approve on Neon | Approved business can call `/v1/prices` | Can draft docs during 26 |
| **28** | Private R2 uploads (PO / warranty / ticket) | Presign → put → signed get; path isolation | Upload E2E without public leak | **Parallel with 27** |
| **29** | Stripe test commerce slice | SetupIntent, save method, accept with idempotency | Test-mode payment proof; no PAN in DB | Needs 27; **parallel prep** with 28 |
| **30** | Xero DEMO quote sync | OAuth state path + draft SENT quote | Quote id in Xero DEMO | Needs 27; **parallel with 29** if two owners |
| **31** | Warranty registration staging E2E | Mobile/web register + admin approve + PDF job if feasible | Warranty row + dates; no pre-approve claim | Needs 28 |
| **32** | Mobile EAS development smoke | Dev client: sign-in, catalogue, quote request | Device checklist signed | Needs 25+27 |
| **33** | Staff 2FA + staffAreas resolution | Enforce 2FA for staff/admin; areas on or gone | Tests + admin login path | **Parallel with 31–32** |
| **34** | Orders visibility MVP | Customer order list + admin status fields | Accept creates visible order | After 29 |
| **35** | Stage 1A pilot readiness review | Checklist vs spec §17/22 subset; update BUILD-STATUS + tracker | Go/no-go for Stage 1B | After 29–34 |
| **36+** | Stage 1B platform (auto-quote, desktop MSVC, push, legal pages) | Per Phase 4 | Separate prompt pack | After 35 go |
| **40+** | Phase 5 v3.1 agent block | Schema → rules → API → UI → tests | Connected commercial system | After Stage 1A go; decisions 58–72 |

### Prompt numbering notes

- Keep **single coordination branch**; no merge to `main` until Stage 1 acceptance.  
- If Stripe/Xero credentials are delayed, run **28 → 31 → 33 → 32** and park **29–30**.  
- Do **not** start Phase 5 schema prompts before Prompt 35 go/no-go.  
- Catalogue images (14) may be a thin **Prompt 27B** content prompt anytime owner provides files.

---

## 6. Ten highest-priority tasks (execution queue)

1. **Close email verification E2E** on staging (Hotmail sandbox) — update Prompt 23 report.  
2. **Run live security + price-privacy suite** against the Worker.  
3. **Configure ABR_GUID** and prove business onboarding + admin approval.  
4. **Enable Stripe test** end-to-end accept path.  
5. **Enable Xero DEMO** draft quote sync.  
6. **Private R2 uploads** for PO and warranty photos.  
7. **Enforce staff 2FA** and resolve **staffAreas**.  
8. **EAS mobile smoke** (auth → catalogue → quote request).  
9. **Warranty register → approve** on staging (needs documents queue consumer + private uploads).  
10. **Stage 1A residual gaps** (join/invite harden, admin field bugs, RFQ/trade-in notify, remaining queue consumers) — inventory from post–Prompt 26 audit; do **not** double-count Prompt 26 orders UX.

---

## 7. Waiting for approval

Prompts **25–26** (Stage 1A harden + commerce code) are done on the coordination branch. Live commerce / ABR / Gate D still need owner secrets or send approval.

No large new feature pack until the owner approves the next prompt (suggested: Gate D close-out, ABR, private R2, or Stripe/Xero DEMO — see §5, renumber against actual 25–26).

Suggested approval reply: **`approved — proceed with <prompt>`** (e.g. Gate D, ABR, or Stripe test keys).
