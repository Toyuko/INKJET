# PROMPT 28 — Agent v3.1 and admin report

**Date:** 5 December 2026  
**Branch:** `cursor/autonomous-prompts-27-29`  
**Spend:** AUD $0 · no live payouts · no fabricated ABS boundaries · no customer PII on pins

### Verdict

v3.0 agents (leads, 30% hardware commission helper, referral links) already existed. This phase adds **additive** v3.1 tables and APIs. It does not duplicate `commission_entries` or marketing `campaigns`.

Live Xero bills, Area Map polygons, and reward vouchers are **not** issued.

---

## Database (`0004_agent_v31.sql`)

| Table | Purpose |
| --- | --- |
| `agent_allocations` | Nominate / admin approve / end with reason |
| `consumable_discount_requests` | Agent request, admin decision, basis points, effective date |
| `enquiry_pins` | Postcode, source, 90-day expiry. **No** name, street, phone, email columns |
| `agent_ad_campaigns` | Up to 30 postcodes, quarter uniqueness, tracked code, reward `withheld` |
| `area_checks` | Logged staff search, match, override reason |
| `payout_requests` | Min $100, admin status, optional Xero reference. **No bank details** |
| `map_access_log` | Staff view and export |

Migration is in-repo. It was **not applied** to Neon in this run, so staging will not see these tables until an owner runs it.

## Attribution

`resolveAreaCheck` priority:

1. Approved allocation  
2. Protected lead (ABN)  
3. Existing customer (ABN)  
4. Active enquiry pin (postcode)  
5. Approved ad campaign postcode (reviewed within 30 days)  
6. House enquiry  

Allocation forces quote review and the staff string `Allocated to [agent] — do not quote`. Staff who continue must send `overrideReason` or the area-check endpoint returns **409**.

Quote pricing now calls `runAreaCheck` (database). With **no rows**, the result is still house / proceed, so current catalogues are unchanged until data exists.

## Money (integer cents, basis points)

| Rule | Implementation |
| --- | --- |
| Hardware commission 30% ex GST after discount | `hardwareCommissionCents` = half-up `bpsOfCents(..., 3000)` |
| Allocated consumables credit 10% | `consumablesCreditCents` only when `allocated: true` on the preview endpoint |
| Unallocated consumables | **0** |
| Minimum payout | `10000` cents. Over-balance requests rejected |
| Payout execution | Status only. Response includes `moneySent: false` |
| Campaign cartridge | Approval sets `rewardStatus=withheld`. **No voucher row** until a qualifying paid machine sale exists |

Agents cannot approve their own discount (`400` if `agentBusinessId` equals the caller business).

## Area Map

`GET /v1/admin/area-map` is staff-only (`agents` area). Payload is postcodes, sources, agent **business** names, and `boundaries: null`.

No MapLibre tiles and no OpenStreetMap. ABS polygons are not in the repo and were not drawn. CSV export is admin-only and logs `map_access_log`.

Admin UI: `/admin/allocations` (nominations + postcode table).

## Pins and campaigns

- Max **25** active pins per agent.  
- Expiry **90** days.  
- Max **30** postcodes per campaign.  
- Same postcode once per agent per quarter (`YYYY-Qn`).  
- Agents list **only their own** pins.

## Tests

`packages/shared/test/agent-v31.test.ts` and API static guards. Shared **39/39**, API **64/64**.

## Still open

- Migration not applied on Neon.  
- No MapLibre until a non-public tile adapter and real ABS files exist.  
- Registered-state campaign restriction needs a state↔postcode table (not invented).  
- Qualifying machine-sale → voucher issuance is intentionally unwired.  
- Xero RCTI/bill reference is a text field only.
