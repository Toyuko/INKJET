# Spare parts catalogue integration proposal

Source workbook equivalent in repo: `packages/db/src/seed/data/spare-parts.json` (48 parts).

## Verified fields

| Field | Present | Notes |
| --- | --- | --- |
| SKU / part number | Yes (`partNumber`) | Unique across all 48 rows; no duplicates found |
| Part name | Yes (`name`) | English display name |
| ANSER name | Yes (`anserName`) | Manufacturer wording (includes known typo “Botton”) |
| Compatible printer | Yes (`fits[]`) | e.g. X1 controller, Type H / HI-Pro, SPH |
| Description | Yes | Short kit description |
| Category / section | Yes (`section`) | A–G workbook sections |
| Product reference | Indirect | Via `fits` + section; no FK to catalogue product slug yet |
| Image | Yes (`imageKey`, `thumbKey`) | Pack-relative paths; not yet copied into `apps/web/public` |
| Pricing | No public price | `ordering: "Reviewed quote (decision 31)"` only — keep price privacy |

## Proposed integration (approval required before schema change)

1. **Public web (optional phase)**  
   - Add `/products?category=spare-parts` depth using existing catalogue products already seeded as spare-related SKUs, **or** a signed-in spare-parts browser.  
   - Do **not** auto-import all 48 parts as new `products` rows without SKU review — several may already overlap kit listings.

2. **Data model**  
   - Keep `spare_parts` table as-is.  
   - Optional later: `compatible_product_slugs text[]` mapped from `fits` after human review.  
   - Optional later: resolve `thumbKey` → CDN URL using the same slug/SKU filename pattern as products (`/catalogue/spare-parts/{partNumber}.jpg`).

3. **Import guardrails**  
   - Skip any `partNumber` already present.  
   - Never copy `ordering` into a public price field.  
   - Do not expose distributor-only spare packs on the public downloads page.

4. **UI sketch**  
   - Signed-in: filter by section + fits printer model registered on the account.  
   - Public: “Enquire about spare parts” CTA on printer detail pages only until import is approved.

## Status

Proposal only. **No production schema change and no automatic SKU import in Prompt 17.**
