# Spare-parts import plan

**Source:** `packages/db/src/seed/data/spare-parts.json` (48 records).  
**Target table:** existing `spare_parts` (already in schema + seed).  
**Do not** auto-import into `products` / public catalogue SKUs without explicit approval.

## Current state

| Item | Finding |
| --- | --- |
| Schema | `spare_parts` columns: partNumber, name, anserName, section, description, fits[], alsoCheck, ordering, imageKey, thumbKey, active |
| Seed | `seed.ts` upserts all 48 on `partNumber` — safe for staging re-seed |
| Duplicates | None in JSON |
| Pricing | `ordering: "Reviewed quote (decision 31)"` only — **no cents fields** |
| API | `GET /v1/catalogue/spare-parts` returns cards with signed image URLs, no prices |
| Web | Public downloads/products do not list 48 parts as product cards |

## Import proposal (staging)

1. **Keep** seed upsert into `spare_parts` (default path).  
2. **Upload** pack images to `s3://ijp-staging-files/catalogue/spare-parts/{partNumber}.*` and rewrite `imageKey`/`thumbKey` to those keys (batch script after approval).  
3. **Do not** create 48 new `products` rows unless product marketing asks for shop cards — avoids duplicate SKUs with kit listings.  
4. Optional later (schema change needs approval): `compatible_product_slugs text[]` mapped from `fits` after human review.  
5. UI: signed-in spare-parts browser filtered by registered printer model; public pages keep “enquire” CTA.

## Guardrails

- Skip `partNumber` already present (seed already uses upsert).  
- Never map `ordering` → public price.  
- Never expose distributor/agent spare packs on public downloads.  
- No production catalogue mutation from this plan alone.

## Approval required for

- S3 image upload job  
- Any `products` table inserts for spare SKUs  
- Schema alterations  
