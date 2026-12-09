# App Plan v3.3: Stage 1B implementation status

**Source:** *INKJETPRINT App v3.3 AI Agent Build Brief* (9 Dec 2026) and the *v3.3 Update* (8 Dec 2026, decisions 90–116). Where they differ from v3.2, the brief wins.
**Updated:** 9 Dec 2026
**Scope of this pass:** the Stage 1B server side, meaning business rules, database, API and tests. Stage 1C is limited to pure rules and tables. Stage 2 hasn't started, because Robin's approval of the quote is needed first.

## What works now (server side)

| Brief § | Item | Where | Status |
|---|---|---|---|
| 3 | Rewards engine: rule validation, matching, limits, stacking, choice rewards | `packages/shared/src/v33/rules.ts`, `apps/api/src/services/rewards-engine.ts` | Built and unit-tested |
| 3.4 | Points wallet: ledger only, pending → available, FIFO expiry after 24 months, clawback | `v33/ledger.ts`, `reward_ledger` | Built and unit-tested |
| 3.5 | Redemption preview: best voucher preselected, Partner Rate, maximum points | `v33/redemption.ts`, `GET /v1/v33/quotes/:id/redemption` | Built. Writing the reward line to the Xero quote or invoice is **not wired yet** |
| 3.1 | Events fired: `invoice_paid` (Xero webhook), `referral_stage`, `video_approved` (upload approval), `manual_award` | webhook, `routes/v33.ts` | Built |
| 3.1 | Events not fired yet: `account_approved`, `printer_registered`, `older_printer_registered`, `line_machine_added`, `seller_milestone`, `trade_in_or_listing`, `survey_completed` | — | Rules exist. The existing approval routes still need to call `fireRewardEvent` |
| 4 | Referrals A/B/C: form, state machine, qualification checks, type change, routing to a protected agent | `v33/referrals.ts`, `/v1/v33/referrals`, `/v1/admin/v33/referrals/*` | Built |
| 4.2.1 | A sign-up through a tracked link creates a referral row automatically | — | **Not built.** The legacy link attribution, `businesses.referredByLinkId`, still runs |
| 4.4–4.5 | Reward ladder and Partner Rate (one per account, paused after 12 months without an agent sale) | seeded rules, `partner_rates` | Built |
| 7 | Data for the Rewards screen: wallet, vouchers, choices, season and offers, ways to earn, referral link | `GET /v1/v33/rewards` | API built. **Phone, desktop and web screens are not built** |
| 9 | Upload queue: type and size checks, duplicate detection, link-opens check (SSRF-guarded), human review | `v33/uploads.ts`, `/v1/v33/uploads`, `/v1/admin/v33/uploads/*` | Built |
| 10.6 | Document tags (company, audience, doc type, status), bulk-tag CSV, logging of every search and question, questions report | `v33/documents.ts`, `/v1/admin/v33/documents/*`, `/v1/v33/search-log` | Built. The existing library search doesn't call `search-log` yet |
| 11 | Status page, CSV exports, warning when there's only one full admin | `/v1/admin/v33/status`, `/v1/admin/v33/export/:what` | Built |
| 11 | Daily backups kept 30 days, monthly restore test, "Emergency access" role | — | **Not built.** See Q17 and Q18 |
| 13 | Versioned terms, acceptance record (user, version, time, device, IP), re-acceptance when a version changes, gates on referrals and uploads, CSV export | `v33/terms.ts`, `/v1/v33/terms*`, `/v1/admin/v33/terms*` | Built. Terms text is still needed from the lawyer (decision 108) |
| 8 | Sellers, levels and EDC rules (EDC never automatic, lead offer head start, protection, takedown, demo kit, certification) | `v33/sellers.ts` + tables | Rules and tables only (Stage 1C) |
| 5, 6, 12 | My line, seasons and offers, rent-to-buy and finance | tables only | Stage 1C |
| 10, 8.9 | AI assistant, AI pre-check, job booking | — | Stage 2, waiting for approval. No `doc_chunks` or pgvector yet |

## Settings (H8)

Every amount, rate, limit, expiry and level name is stored in `settings.v33`. The defaults are `DEFAULT_V33_SETTINGS`.

- Read the settings: `GET /v1/admin/v33/settings`.
- Change them (admin only, validated): `PUT /v1/admin/v33/settings`.
- The generic `PUT /v1/admin/settings/v33` runs the same validation.
- H1 caps can be lowered but never raised above 10% / 3 cartridges.

## Hard-rule tests (brief §15)

| Rule | Tests |
|---|---|
| H1 Consumables | `packages/shared/test/v33-hard-rules.test.ts` (7 tests) |
| H2 Prices | shared `H2` tests, plus `apps/api/test/v33-stage-1b.test.ts` (redemption is gated on `see_prices`; no price keys in the Rewards payload) |
| H3 Reviews | shared `H3`, plus API (`isRewardEvent` guard before the engine) |
| H4 IJP/EF | shared `H4` (×3), plus API (rule and terms text check; EF documents are staff-only) |
| H5 Businesses | shared `H5`, plus API |
| H6 Consent | shared `H6`, plus API |
| H7 Human control | shared `H7` (×2), plus API (no AI decision path; Stage 1B never auto-approves) |
| H8 Settings | shared `H8`, plus API (both settings routes validate) |
| H9 Ledger | shared `H9` (×2), plus API (no balance column; clawback writes rows) |
| H10 Paid first | shared `H10`, plus API (enqueued only for PAID invoices; pending rows released on payment) |

## Database

Migration `packages/db/drizzle/0005_v33_rewards_referrals.sql` is additive only. It contains 22 new tables and new nullable or defaulted columns on `documents`, `vouchers` and `agreement_acceptances`.

Migrations 0001–0004 were written by hand, without drizzle snapshots. The generated file therefore repeated their tables, and those statements were stripped out. Every stripped statement was checked against 0001–0004 first. The new `0005_snapshot.json` now matches the full schema, so later `db:generate` runs will be clean.

**Not yet applied anywhere.** The local Docker database wasn't running in this session. Run it locally before staging:

```powershell
pnpm db:up
```

```powershell
$env:DATABASE_URL="postgres://ijp:ijp@localhost:5433/ijp"; pnpm db:migrate
```

Then call `POST /v1/admin/v33/rules/seed` as an admin. **Neon staging is untouched.** A migration there needs Touy's explicit approval.

## Questions for Robin (brief §0: business rules not invented)

| # | Question | What the build does until answered |
|---|---|---|
| Q1 | **Video reward conflict.** The v3.0–v3.2 video rewards are 15% (or 20%) off a whole ink order and 30% off one cartridge. H1 says a video reward on consumables is at most 10% off up to 3 cartridges. Should the old video vouchers be retired or capped? | New engine rules enforce H1. The **legacy video voucher path is unchanged** until Robin answers |
| Q2 | **v3.2 §12.8 incentives and the welcome reward.** The v3.2 plan isn't in the repo. Which incentives, at which values, should move into the engine, and what is the referred business's welcome reward? | Not seeded |
| Q3 | **Legacy $200 referral credit.** The v3.0 `referral_check` job still gives $200 credit when a link-referred business makes its first hardware purchase. Should it stop once the v3.3 ladder is live? | Both run, but they work on different records (link attribution vs `referrals` rows). Turn the legacy one off before launch to avoid double rewards |
| Q4 | Which supplier and fabricator names must never appear on customer-facing text (H4)? | Blocks "Ernest Fleming" and "Flamingo System", plus the admin list `ef_restricted_terms` |
| Q5 | Cartridge loyalty (15 cartridges → 30% off a printer): keep it alongside points? | Kept unchanged |
| Q6 | How long do the 25%-off-a-printer voucher (converted referral) and the 10%-off-cartridges option (qualified referral) last? | 6 months, the same as the 15% option. Both are settings |
| Q7 | Can a voucher with no stacking group be combined with another voucher with no group? | No: one non-consumables voucher per order, plus one consumables reward |
| Q8 | Are points spent oldest first (FIFO) for expiry? | Yes |
| Q9 | Are points earned on the invoice total after discount lines (Xero `SubTotal`)? | Yes |
| Q10 | Partial credit note: full or proportional clawback? | Full clawback when an invoice is voided (automatic) or applied by staff (`POST /v1/admin/v33/rewards/clawback`). Proportional isn't built |
| Q11 | Should the status page show failed background jobs? | Needs queue metrics. Shows `null` for now |
| Q12 | When no season is defined, what counts as "per season"? | The calendar block of `seasonLengthMonths` (quarterly by default) |
| Q13 | Agent consumables credit rate against cartridge margin (decision 107 / v3.2 78) | 10% setting |
| Q14 | Do Diamond Distributors get automatic allocation of customers they win (8.6)? | v3.1 nomination for every seller |
| Q15 | Can unapproved prospects earn (not spend) points? | Yes, they earn |
| Q16 | Who approves rules going live: any rewards staff member, or only Robin (as for offers, decision 98)? | Staff with the `rewards` area. Offers will be Robin-only in 1C |
| Q17 | Backups: the Neon free tier has a short restore window. Daily backups kept 30 days need storage and a scheduled job, which may not be zero-cost | Not built |
| Q18 | "Emergency access" role: who, and should it expire automatically? | Not built |

## Next steps (suggested order)

1. Robin confirms this rule format (`docs/V33-REWARD-RULE-CONDITIONS.md`) and Q1–Q3.
2. Apply migration 0005 locally, seed the rules, and smoke-test the endpoints.
3. Call `fireRewardEvent` from the account approval, printer registration and trade-in approval routes.
4. Write the reward line to the Xero quote and invoice when a voucher or points are applied.
5. Build the Rewards tab (mobile, desktop, web), the "Refer a business" screen, and the admin queues (referrals, uploads, claims, rules).
6. Stage 1C items.

## Update 2026-12-09 — events wired + first screens

**Events now fired** (all queued on `rewards` with an idempotent `jobId`, so a reward problem never blocks the action):
| Event | Fired from |
|---|---|
| `account_approved` | `POST /v1/admin/approvals/business/:id` (approve) |
| `printer_registered` / `older_printer_registered` | `POST /v1/admin/approvals/registration/:id` (standard / 12-month extension) |
| `line_machine_added` | `POST /v1/v33/printers/:id/line-machine` (new, own printers only) |
| `trade_in_or_listing` | `POST /v1/admin/v33/trade-ins/:id/complete` (new; can't complete twice) |

Still not fired: `survey_completed` (no survey feature yet), `seller_milestone` (Stage 1C screens).

**Referral on link sign-up:** `POST /v1/onboarding/business` with a customer's referral code now creates a type A referral
(`signedUpViaLink: true`, `source: "link"`, never when the link belongs to the new business). Staff still qualify it.

**Screens**
- Mobile: `app/rewards.tsx` (wallet, choices, vouchers, season/offers, ways to earn; legacy loyalty/video section kept until Q1),
  `app/refer.tsx` (A/B/C, consent switch, share-link fallback, referral list), `app/line-machine.tsx` (from printer detail),
  `src/components/TermsGate.tsx` (handles 428 `terms_required`).
- Web: `/account/rewards` (wallet + refer form + terms acceptance + referral list), `/admin/referrals` (checks, stage moves,
  type change, contact hidden unless H6 allows), `/admin/uploads` (approve / reject with reason).
- api-client: `api.v33.*`, `isTermsRequired`, `WAYS_TO_EARN_LABELS`, `REFERRAL_STAGE_LABELS`.

**Not built yet:** desktop Rewards screen, admin rule builder (waits for Robin to confirm the conditions format),
admin trade-in "complete" button in the approvals UI (endpoint exists), reward line on Xero quote/invoice, search-log calls
from the library search, backups / emergency-access role, Stage 1C screens.

Note for mobile typecheck: `.expo/types/router.d.ts` is generated and gitignored; it was patched locally for `/refer` and
`/line-machine`. `expo start` regenerates it from the `app/` folder.

## Local migration + smoke test (2026-12-09)

- Local Docker DB (`localhost:5433`) had 0000–0002; `pnpm db:migrate` applied 0003, 0004 and 0005 cleanly. All 22 v3.3 tables,
  the new `vouchers` / `documents` / `agreement_acceptances` columns and the `reward_claims` unique indexes are present.
  **Neon staging is untouched.**
- Smoke test against the local API (local-only env, no `.env`, no integration keys): 45/45 checks passed — auth/staff gates,
  settings H1 cap, rule seeding (idempotent), H3 forbidden events, onboarding + approval, Rewards payload (no price keys),
  428 terms flow, H6 consent / share link, link sign-up → type A referral, referral queue + checks + H10 guard, manual award →
  wallet, uploads (SSRF guard, H7 reject-needs-reason), trade-in complete (once only), line machine (own printer only),
  status page, CSV export, search log.
- Worker run: `line_machine_added` → claim issued, 200 points in the ledger. `account_approved` and `trade_in_or_listing`
  fire but no seeded rule uses them yet (welcome reward = Q2), so nothing is issued — expected.
- Fix from the smoke test: `requireTerms` now **fails closed** when a terms set has never been published (previously a
  referral or upload went through without any acceptance until staff published the terms). Robin must publish
  "Rewards & Referrals" and "Uploads" terms before launch.
- Seen, not changed: a non-UUID `:id` in an admin path returns 500 instead of 404 (the codebase-wide pattern).
