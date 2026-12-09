# Shared data contracts

**Owners:** Agent 01 (schema merge) · feature owners propose fields  
**Packages:** `@ijp/db` (tables), `@ijp/shared` (rules/types), `@ijp/api-client` (HTTP DTOs)

Toy may adjust table names; **relationships and privacy rules matter most** (v3.1 §19).

---

## 1. Existing core domains (do not duplicate)

| Domain | Tables (representative) | Package file |
|---|---|---|
| Auth | `user`, `session`, `account`, `verification`, `two_factor` | `schema/auth.ts` |
| Business | `businesses`, `members`, `staff`, `sites`, `lines`, `invites`, `push_tokens` | `schema/core.ts` |
| Catalogue | `categories`, `products`, `product_media`, `spare_parts`, `compatibility` | `schema/catalogue.ts` |
| Pricing (admin-only) | `price_list`, `price_groups`, `contract_prices`, `quantity_breaks`, `freight_rules`, `block_list` | `schema/catalogue.ts` |
| Sales | `quotes`, `rfqs`, `orders`, `payment_methods`, `trials`, `trade_ins` | `schema/sales.ts` |
| Equipment | `equipment`, `warranty_registrations`, `console_printers`, `printer_status_history`, `printer_commands`, `gateways`, `xonnect_sites`, `software_download_checks` | `schema/equipment.ts` |
| Engage | team/chat, support, documents, videos, vouchers, loyalty, credit_ledger, agents, notifications, marketing `campaigns`, agreements, audit, mailing_list | `schema/engage.ts` |

### Precursor field

`businesses.linkedAgentId` — temporary/simple link. **v3.1 allocations supersede this** for commercial attribution. Migration plan: when an allocation is approved, set/sync linked agent display fields; do not keep a second source of truth long term.

---

## 2. Roles and capabilities

Canonical definitions: `packages/shared/src/roles.ts`.

| Role | Notes |
|---|---|
| `public` / `awaiting_approval` | No prices |
| `operator` | No prices unless `pricePermission` |
| `owner` / `purchaser` | Managers; pay limits apply |
| `agent` / `distributor` | Partner portal |
| `staff` / `admin` | Staff areas; admin for payouts/settings/Area Map |

Member switches: `pricePermission`, `canPay`, `payLimitCents`, `canApproveRequests`, `canControlPrinters`, `marketingOptIn`.

---

## 3. Price display modes

Per product/category (admin):

1. `hidden` — request quote only  
2. `price_on_request` — Get my price → server quote  
3. `rrp_only`  
4. `rrp_and_your_price`  

Never store customer-visible prices on product rows returned by public catalogue queries.

---

## 4. Agent tables today

| Table | Keep / extend |
|---|---|
| `agent_profiles` | Keep — includes `edcCode`, onboarding, status |
| `leads` | Keep — add postcode/suburb when useful for area check; preserve 90-day protection |
| `referral_links` | Keep |
| `commission_entries` | **Extend** with v3.1 fields (below) |
| `campaigns` | Keep as **marketing** push/email only |

---

## 5. New v3.1 contracts (proposed)

Names can be adjusted by Agent 01; fields below are required by §14.7–14.13 / §19.

### 5.1 `allocations`

| Field | Notes |
|---|---|
| `id` | UUID |
| `agentBusinessId` | Agent |
| `allocatedBusinessId` | Customer business (one **active** allocation per business) |
| `status` | `requested` \| `more_info` \| `approved` \| `declined` \| `ended` |
| `reasonType` | Sold/installed / previous customer / supply other equipment / referred / other |
| `note` | Short text |
| `evidenceKeys` | Upload keys |
| `productsCovered` | `hardware` \| `consumables` \| `both` |
| `consumablesCreditRate` | Numeric; seed `0.10` (decision 58) |
| `startsAt` / `reviewAt` / `endedAt` | Timestamps |
| `disclosureConfirmed` | Agent declaration |
| `decidedBy` / `decidedAt` / `endReason` | Audit |

**UI rule:** staff screens show `Allocated to [Agent] — DO NOT QUOTE`.

### 5.2 `consumables_discount_requests`

| Field | Notes |
|---|---|
| Allocation + products + requested %/price | |
| `expectedVolume`, `term`, evidence | |
| `agentFundedShare` | Optional funding from credit (decision 67) |
| `status` | pending / approved / countered / declined / accepted / expired |
| Approved %/price, min qty, start/end | Approval creates `contract_prices` rows |

Admin-only margin figures.

### 5.3 `commission_entries` extensions

| Field | Notes |
|---|---|
| `source` | `hardware` \| `consumables_credit` \| `campaign_reward` \| `adjustment` |
| `allocationId` | Nullable |
| `productCategory` / `quantity` | Agent-visible |
| `agentFundedDiscountCents` | Reduces credit |
| Agent API must omit | Sell price, invoice total (decision 61) |

### 5.4 `payout_requests`

| Field | Notes |
|---|---|
| `agentBusinessId`, `amountCents` | Min payable $100 (decision 62) |
| `method` | `bank_transfer` \| `use_on_invoice` |
| `entryIds` | Included earnings |
| `status` | requested / approved / in_xero / paid / rejected |
| Xero bill / invoice ids | No bank account numbers in app |

### 5.5 `area_pins`

| Field | Notes |
|---|---|
| Agent, postcode, suburb, state | Centre point from `postal_areas` |
| `type` | enquiry / quote / trial / sample / rfq / lead / website_enquiry |
| `productType`, `industry` | Optional |
| Linked lead/quote/rfq ids | Optional |
| `protectedUntil`, `status` | active / matched / handed_over / expired / removed |
| **Forbidden columns** | Customer name, phone, email, street address |

Defaults: 90 days (decision 64); max 25 active; registered states only.

### 5.6 `agent_campaigns` (+ `agent_campaign_postcodes`)

Distinct from marketing `campaigns`.

| Field | Notes |
|---|---|
| Template/material, campaign code (tracked link) | |
| Postcodes (≤30), send date, audience size | Decisions 65 |
| Proof files, Spam Act declarations | |
| Status, `protectedUntil` (30 days) | |
| Reward voucher id, enquiry/lead/sale counts | Decision 66 |

### 5.7 `area_checks`

Staff/system log: source, postcode, ABN, matches, agent asked/answer, decision (`handed_over` / `not_a_match` / `house` / `override`), reason, linked quote/lead. **Admin only.**

### 5.8 `postal_areas`

ABS reference: postcode, state, centre point, boundary, suburbs. Used by pins, campaigns, Area Map.

---

## 6. Area check priority (shared rule module)

Implement once in `@ijp/shared` (e.g. `areaCheck.ts`) and call from API quote pipeline:

1. Approved allocation  
2. Registered lead  
3. Existing customer  
4. Active pin  
5. Active campaign area  
6. House  

---

## 7. Notification codes (v3.1 additions)

Seed templates as needed (examples from spec): N065 pin expiry hint, N067 payout paid, N069 quiet allocated customer, N071 pin removed, plus area-check / allocation approval messages. Keep workbook Notifications tab as source of copy.

---

## 7a. v3.3 rewards, referrals, terms, uploads (Stage 1B)

The business rules are in `packages/shared/src/v33/*`, exported from `@ijp/shared`. The routes are in `apps/api/src/routes/v33.ts`. The rule JSON format is in `docs/V33-REWARD-RULE-CONDITIONS.md`.

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/v1/v33/rewards` | business member | Wallet (computed from the ledger), vouchers, choices, season and offers, ways to earn. No price fields |
| POST | `/v1/v33/rewards/claims/:id/choose` | owner or purchaser | `{ index }`. Issues the chosen option |
| GET | `/v1/v33/quotes/:id/redemption` | `see_prices` | Redemption plan built from the server-side quote snapshot |
| GET, POST | `/v1/v33/referrals` | business member | POST needs `rewards_referrals` terms (428 `terms_required`) |
| GET, POST | `/v1/v33/uploads` | signed in | POST needs `uploads` terms. Automatic checks run; a person always reviews |
| GET | `/v1/v33/terms`, `/v1/v33/terms/outstanding` | anyone, or signed in | |
| POST | `/v1/v33/terms/accept` | signed in | `{ set, version, name, position?, device? }` |
| POST | `/v1/v33/search-log` | anyone | Rate-limited. Feeds the questions report |
| * | `/v1/admin/v33/*` | staff (admin for settings, terms, exports, seed) | Settings, rules, manual award and correction, clawback, claims, wallets, referral queue, upload review, terms publish and export, document tags and bulk tags, questions, status, exports |

New queue job kinds on `rewards`: `v33_invoice_paid`, `v33_invoice_credited`, `v33_event`. They are processed on Node (BullMQ) **and** by the Cloudflare consumer. `packages/api-client` has no typed methods for these routes yet.

## 8. Change process

1. Feature owner drafts fields in a PR against this doc + schema.  
2. Agent 01 reviews privacy (admin-only columns) and merges migration.  
3. `@ijp/api-client` updated before UI agents consume new endpoints.  
4. Tracker row moves from **Not started** → **In progress**.
