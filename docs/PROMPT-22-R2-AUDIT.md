# PROMPT 22 — Phase 1 audit (R2 / media)

**Date:** 5 December 2026  
**Account:** `f5835c48a20afe16c2f916c8642ab853`  
**R2 status at audit:** Available (list succeeded; no `10042`)

## Existing implementation (reuse — do not rebuild)

| Area | Location | Notes |
| --- | --- | --- |
| S3/R2 adapter | `apps/api/src/lib/storage.ts` | Lazy S3 client; `imageUrl`, `signedGet`, `presignUpload` under `uploads/` |
| Env | `apps/api/src/env.ts` | `S3_*`, `R2_ACCOUNT_ID`, `R2_PUBLIC_BASE_URL` |
| Worker | `apps/api/wrangler.toml` + `cf-entry.ts` | R2 binding commented; KV + Queues live |
| Layout | `infra/zero-cost/r2-media-layout.json` | `catalogue/products/`, `catalogue/brand/`, private `uploads/` |
| Env example | `infra/zero-cost/env.zero-cost.example` | Bucket name was `ijp-staging-files` (superseded) |
| Sync planner | `scripts/plan-s3-media-sync.mjs` | Existing media plan helper |
| Image map | `apps/web/src/data/product-image-map.json` | **26 matched**, 25 missing |
| Local assets | `apps/web/public/catalogue/products/` (26), `.../brand/` (14) | Verified Prompt 17 files |
| Missing list | `docs/MISSING-PRODUCT-IMAGES.md` | Do not invent |

## Prompt 21 gap

API returned `imageUrl: null` for seed keys because R2 was blocked and placeholder S3 credentials were refused.

## Target for Prompt 22

- Bucket: `ijp-inkjetprint-staging-media` (new name per Prompt 22)
- Binding: `MEDIA_BUCKET`
- Public delivery: Worker `GET /media/*` limited to `catalogue/**` (no whole-bucket public write; no purchased domain)
- Private uploads remain under `uploads/` via signed URLs only
