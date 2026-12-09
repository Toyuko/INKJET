# Reward rule format (v3.3 brief §17.5)

**For:** Robin to confirm before the admin rule screens are built.
**Status:** Proposed, version 1. The API already validates rules in this format (`packages/shared/src/v33/rules.ts`).

Every reward is a rule: **WHEN** an event happens, **IF** the conditions match, **GIVE** a reward, **WITHIN** the limits. A rule is stored in `reward_rules` as five parts:

| Part | Column | What it holds |
|---|---|---|
| WHEN | `event` | One event key from the list below |
| IF | `conditions` | Who it's for, when it runs, and filters for that event |
| GIVE | `reward` | One reward, or a choice of rewards for the customer to pick from |
| WITHIN | `limits` | Per-account-per-season limit, total claims, total $ budget, first time only, once per printer or referral |
| Stacking | `stacking_group` | A customer can use at most one reward from each group on an order |

Rules also have a `status` (`draft`, `scheduled`, `live`, `paused`, `ended`) and optional start and end dates.

## WHEN: event keys

`account_approved`, `printer_registered`, `older_printer_registered`, `line_machine_added`, `invoice_paid`, `video_approved`, `referral_stage`, `seller_milestone`, `trade_in_or_listing`, `survey_completed`, `manual_award`.

There is no review or rating event. Any key containing "review", "rating" or "stars" is refused (hard rule H3).

## IF: `conditions`

```json
{
  "version": 1,
  "who": {
    "audience": ["prospect", "approved_customer", "seller"],
    "accountIds": ["…business uuid…"],
    "printerModels": ["SPH", "X1", "A1", "U2_PROS"],
    "states": ["NSW", "VIC"],
    "postcodes": ["2000-2999", "3000"]
  },
  "when": { "mode": "always" },
  "event": {
    "referralStage": "qualified",
    "referralTypes": ["A", "B"],
    "agentSale": { "mode": "every", "withinMonths": 24 },
    "sellerMilestoneStep": 2,
    "minAmountExGstCents": 50000
  }
}
```

- Every part is optional except `version`. If a part is left out, the rule doesn't filter on it.
- `when.mode` is `always`, or `{ "mode": "season", "seasonId": "…" }`, or `{ "mode": "offer", "offerId": "…" }`.
- `event.agentSale` is either `{ "mode": "first" }` (the agent's first paid sale only) or `{ "mode": "every", "withinMonths": 24 }`.
- Postcodes are four digits, or a range written as `2000-2999`.

## GIVE: `reward`

A single reward:

```json
{ "give": { "type": "points", "points": 500 } }
```

A choice for the referrer (they pick one in the app):

```json
{ "choice": [
  { "type": "voucher", "scopes": ["printers", "machines", "spares_accessories", "service_training"], "percent": 0.15, "maxDiscountCents": 50000, "validMonths": 6, "singleUse": true, "label": "Off your next non-consumables order" },
  { "type": "voucher", "scopes": ["consumables"], "percent": 0.10, "maxCartridges": 3, "validMonths": 6, "singleUse": true, "label": "Off up to 3 cartridges on your next order" }
] }
```

| Type | Fields |
|---|---|
| `points` | `points` (a fixed number), **or** `perDollar` (points per $1 ex GST), **or** `percentOfAmount` (a share of the amount, converted at the point value), plus optional `maxValueCents` |
| `voucher` | `scopes` (one or more of `printers`, `machines`, `spares_accessories`, `service_training`, `consumables`); `percent` **or** `amountCents`; `maxDiscountCents`, `minOrderCents`, `validMonths` (required), `maxItems` (for example, one printer), `maxCartridges` (consumables only), `singleUse: true` |
| `credit` | `amountCents`, optional `validMonths` |
| `free_item` | `item` (a description), optional `productId`. Staff fulfil it from the claims queue |
| `partner_rate` | `percent`. Only for a type C referral's first agent paid sale. Must use the `consumables` stacking group |
| `commission_bonus` | `rate`, `whileCondition: "website_live"`. Only for seller milestones |

## WITHIN: `limits`

```json
{ "perAccountPerSeason": 5, "totalClaims": 200, "totalBudgetCents": 1000000, "firstTimeOnly": false, "oncePer": "referral" }
```

`oncePer` can be `account`, `printer` or `referral`.

## Rules the system enforces when a rule is saved

These are hard rules, so the admin screen can't override them:

- **H1:** A consumables voucher is allowed only on `video_approved`, or on `referral_stage` at `qualified`. It can be at most 10% off, on at most 3 cartridges. It must be % off, and it must be in the `consumables` stacking group. A consumables voucher can't include other scopes. Points can never be spent on consumables.
- **H3:** No review or rating events.
- **H4:** A rule's name and reward text can't mention Ernest Fleming, or any name on the `ef_restricted_terms` list.
- **Choice rewards:** Each option is checked separately.
- **Before a rule goes live:** It's checked again against the current settings.

## Starting rules (seeded from settings)

`POST /v1/admin/v33/rules/seed` adds the following rules. It never overwrites a rule that staff have edited.

| Key | Event | Reward |
|---|---|---|
| `points_paid_invoice` | invoice_paid | 1 point per $1 ex GST |
| `points_printer_registered` | printer_registered | 500 points, once per printer |
| `points_older_printer_registered` | older_printer_registered | 500 points, once per printer |
| `points_line_machine` | line_machine_added | 200 points, once per printer |
| `referral_qualified` | referral_stage = qualified | Choice of 15% off the next non-consumables order (max $500 off, 6 months) or 10% off up to 3 cartridges. Max 5 per season |
| `referral_first_paid_order` | referral_stage = first_paid_order (A, B) | Choice of 25% off one printer, or points worth 5% of the order (max $1,000 worth) |
| `referral_agent_first_sale` | referral_stage = agent_paid_sale (C, first sale) | Partner Rate of 10% |
| `referral_agent_sale_points` | referral_stage = agent_paid_sale (C, every sale within 24 months) | Points worth 2% of the hardware sale, no cap |
| `seller_website` | seller_milestone step 1 | +2% hardware commission while the website stays live |
| `seller_facebook` | seller_milestone step 2 | 2,500 points |
| `seller_tiktok` | seller_milestone step 3 | Free cartridge |

The v3.2 §12.8 incentives and the referred-business welcome reward aren't seeded yet. See question Q2 in `docs/V33-STAGE-1B-IMPLEMENTATION.md`.
