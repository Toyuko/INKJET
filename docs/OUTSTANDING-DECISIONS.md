# Outstanding decisions

**Source:** App Plan v3.1 §21 (and open build items)  
**Rule:** Do not silently assume. Record chosen defaults here when Robin confirms.  
**Proposed defaults** below are from the specification unless marked *Toy recommendation*.

Status: **Open** · **Accepted** · **Changed** · **Done**

---

## A. Decisions 42–57 (still relevant; several open)

| # | Decision | Proposed default | Needed by | Status | Notes |
|---|---|---|---|---|---|
| 42 | Tech stack | Expo 58 / Next 16 / Tauri 2.12 / Node 26 / Hono / BullMQ / PG 16 / Better Auth | Week 1 | Accepted | Codebase matches |
| 43 | Desktop app in 1B | Console, Gateway, Xonnect, Net Commander, NexLink QR, downloads, notifications | Week 2 | Accepted | |
| 44 | Site Gateway | Status only; offline alert 5 min; visit printer Wi-Fi off by default | Week 2 | Accepted | Encoded |
| 45 | Share printer status | Off by default; Admin → Fleet when on | Week 2 | Accepted | Encoded |
| 46 | Wi-Fi dongle name | Confirm D-Link DWA-131 vs Edimax EW-7822ULC | Week 1 | Open | Catalogue vs Quick Start disagree |
| 47 | SPH Soft AP password | Ask ANSER; store per printer if set | Week 2 | Open | |
| 48 | Desktop release signing | EV Windows + Apple Developer ID notarisation; multicast entitlement early | Week 3 | Open | IJP Pty Ltd name |
| 49 | Cartridge Care Guide page 7 | Remove “5-star” ask; fix reward wording; remove landline; use 0402 028 140 | Week 1 | Open | Must fix before app ship |
| 50 | Warranty on registration | Serial + label photo; 7y SPH/NexGen; 12-month extension once for older OOW | — | Done | In `warranty.ts` |
| 51 | Warranty start date | Invoice date else install date | Week 2 | Open | Confirm with Robin |
| 52 | Extension conditions + lawyer | Test print; staff approve; wording with decision 9 | Week 3 | Open | Legal |
| 53 | Push on every device | Phones + desktop; marketing opt-in; max 2/week | Week 2 | Accepted | |
| 54 | Mailing list | App/desktop switch; double opt-in web/agent; CSV admin only | Week 3 | Accepted | |
| 55 | Agent website kit | No prices; enquiries → agent leads | Week 3 | Accepted | `/embed` exists |
| 56 | Install / share / review | Store listing reasons; Share app; Rate us on Google no reward/gating | Week 4 | Open | Copy |
| 57 | U2 PRO-S warranty wording | Documents say 7y; decision 50 is SPH/NexGen — confirm U2 years (see #10) | Week 1 | Open | |

---

## B. Decisions 1–41 (selected open items that still block content)

| # | Topic | Proposed / issue | Status |
|---|---|---|---|
| 1 | App store name | INKJETPRINT – ANSER Coding & More Than Ink | Open |
| 2 | Web address | app.inkjetprint.com.au | Open |
| 4 | YouTube channel | Robin to send handle | Open |
| 5 | Unbranded agent videos | Robin checks 04/02 before release | Open |
| 8 | Auto quote limit | $5,000 ex GST; first quote always reviewed | Open (seeded) |
| 9 | Registration activates extended years within 30 days | Lawyer check | Open |
| 10 | U2 series warranty years | Seeded 5 vs marketing 7 | Open |
| 14 | Loyalty margin check | Confirm 15 / 30% | Open |
| 22 | SDS | None in pack — request from ANSER before launch | Open |
| 28 | Items on HOLD | Robin approve/remove 07/04 | Open |
| 29 | Legal review | Terms, warranty, trial, agent, video, privacy | Open |
| 30 | Store release | TestFlight/internal with 1A; public with 1B | Accepted |
| 31 | Spare parts to end customers | Reviewed quote until ANSER confirms | Open |
| 32 | NexLink 32-bit | Ask ANSER for V2 32-bit; else label V1 | Open |
| 33–37 | HOLD products / confidential / CAD / footage | Robin/ANSER | Open |
| 38 | Printer Wi-Fi client mode | Ask ANSER | Open |
| 39 | Console printers Stage 1 | SPH first; test X1/A1; U2 status Stage 2 | Open |
| 40 | Who can start/stop | Owners/managers default; operators if Control printers | Accepted |
| 41 | Host NexLink/Xonnect files | ANSER written OK | Open |

---

## C. New in v3.1 — decisions 58–72

| # | Decision | Proposed default | Needed by | Status |
|---|---|---|---|---|
| 58 | Consumables credit rate on allocated companies | Seed **10%** ex GST after discount; Robin sets real rate after margin check | Week 3 | Open (seed for build) |
| 59 | Allocation duration | Ongoing while ordering; admin review after 12 months no paid order; agent told 30 days prior | Week 3 | Open |
| 60 | Show agent to allocated customer | Yes — “Your INKJETPRINT agent” card on Home/Account | Week 3 | Open |
| 61 | What agent sees on each credit | Date, invoice no., category, qty, credit — **not** sell price or invoice total | Week 3 | Open |
| 62 | Payout minimum and timing | $100 payable min; admin approves; pay within 10 business days via Xero | Week 3 | Open |
| 63 | Use balance on agent’s own order | On; settle against agent’s Xero invoice; bookkeeper confirms setup | Week 3 | Open |
| 64 | Enquiry pin protection | 90 days; reset by quote/trial/sample in postcode; max 25 active; registered states | Week 3 | Open |
| 65 | Campaign area protection | 30 days from send; ≤30 postcodes; same postcode once/quarter/agent; registered states | Week 3 | Open |
| 66 | Campaign reward | One free standard cartridge (not XL) per approved campaign, ≤1/quarter; second when enquiry → paid printer/machine | Week 3 | Open |
| 67 | Consumables discount approvals | Admin (Robin) only; ≤12 months; agent may fund from credit | Week 3 | Open |
| 68 | Agent reply time on area check | 1 business day; then staff may continue with logged reason | Week 3 | Open |
| 69 | Existing INKJETPRINT customers | Never taken by pin/campaign; only approved allocation moves them | Week 3 | Open |
| 70 | Who sees Area Map | Robin + admin; other staff only if switched on | Week 3 | Open |
| 71 | Two agents one postcode | Both pins kept; show first pin date; admin decides per enquiry | Week 3 | Open |
| 72 | Agent terms update | Allocation, do-not-quote, pins, campaigns, credits, payouts in agreement; lawyer with #29 | Week 4 | Open |

---

## D. Engineering decisions (Toy recommendations — confirm)

| ID | Topic | Recommendation | Status |
|---|---|---|---|
| E1 | Working repo | GitHub workspace as root (Drive is source archive) | Accepted in PROMPT 00 |
| E2 | Agent advertising table name | `agent_campaigns` (keep marketing `campaigns` separate) | Proposed |
| E3 | Allocation vs `linkedAgentId` | New `allocations` table; sync display link on approve | Proposed |
| E4 | Chat provider | Keep Postgres chat for Stage 1; revisit Stream/Sendbird Stage 2 | Proposed |
| E5 | OpenAPI | Generate/maintain from Hono in Phase 1–2 | Proposed |
| E6 | Quote accept | Atomic status update + Stripe idempotency keys before pilot | Required fix |
| E7 | Printer claim | Do not bind `businessId` on preloaded equipment until staff approval | Required fix |
| E8 | Admin settings | `GET/PUT /v1/admin/settings/:key` must `requireAdmin` for secrets (`xero_tokens`, etc.) | Required fix |
| E9 | Xero OAuth | Persist and verify OAuth `state`; reject mismatch | Required fix |
| E10 | Mailing list | Re-subscribe of previously confirmed address must clear confirmation and re-send double opt-in | Required fix |
| E11 | Trusted proxy | Strip/overwrite `X-Forwarded-For` at edge; rate limits use platform IP only | Required fix |
| E12 | Staff 2FA | Enforce `twoFactorEnabled` for staff/admin (and ideally agents) before sensitive actions | Proposed |
| E13 | `staffAreas` | Enforce area checks on admin routes or remove unused field | Proposed |
| E14 | Mobile deep links | Add missing Expo routes or stop emitting dead `inkjetprint://` targets | Proposed |

---

## E. Infrastructure decisions (PROMPT 13 — Open)

| # | Decision | Proposed default | Status | Notes |
|---|---|---|---|---|
| I1 | AWS staging account | Deferred — initial staging is **zero-cost** (CF/Neon/R2), not AWS | Changed | PROMPT 20; AWS pack archived as optional later |
| I2 | Staging API hostname | `staging-api.inkjetprint.com.au` + ACM in `ap-southeast-2` | Open | Tied to decision 2 |
| I3 | Staging SMTP | Amazon SES Sydney vs existing Mailgun/SMTP | Open | Needed before staging invite emails |
| I4 | Vercel project link | Link `apps/web` to existing GitHub repo; preview on PRs; staging alias; **no prod domain yet** | Accepted | Project `web` linked; friendly alias **https://inkjetprint.vercel.app** (preview); prod branch `main` |
| I5 | NAT vs VPC endpoints | Prefer VPC endpoints / public ALB pattern to avoid NAT cost spike | Open | Cost driver |
| I6 | EAS Apple Team ID / Play service account | Robin / IJP Pty Ltd credentials | Open | Placeholders in `eas.json` |

---

## G. App Plan v3.3 (decisions 90–116 + build questions)

Decisions 90–116 are built with the proposed values, all stored as admin settings (`settings.v33`). The open build questions Q1–Q18 are listed in `docs/V33-STAGE-1B-IMPLEMENTATION.md`. Q1 (video reward vs H1), Q2 (v3.2 §12.8 incentives and welcome reward) and Q3 (legacy $200 referral credit) need answers before launch. The reward rule format for Robin to confirm is in `docs/V33-REWARD-RULE-CONDITIONS.md`.

---

## F. How to resolve

1. Robin replies yes/change against this list (especially 46–49, 57–58, 63, 72, I1–I6, and content holds).  
2. Toy updates Status column and tracker blockers.  
3. Agents implement **Accepted** defaults only; leave **Open** behind feature flags or admin settings where the spec already allows configurability.
