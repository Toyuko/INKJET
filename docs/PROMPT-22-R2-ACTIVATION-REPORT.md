# PROMPT 22 — Cloudflare R2 activation, product image upload & storage verification

**Date:** 5 December 2026  
**Branch:** `cursor/master-architecture-prompt-00`  
**Spend:** AUD $0  
**Result:** R2 staging media bucket live; 26 product + 12 brand images uploaded; Worker `/media` public catalogue delivery verified; private prefixes refused.

Audit notes: `docs/PROMPT-22-R2-AUDIT.md`

---

## Phase 1 — Audit summary

| Item | Finding |
| --- | --- |
| Storage adapter | Reused `apps/api/src/lib/storage.ts` (`imageUrl`, `signedGet`, `presignUpload`) |
| Layout | `infra/zero-cost/r2-media-layout.json` |
| Verified assets | 26 product files + brand under `apps/web/public/catalogue/` |
| Map | `apps/web/src/data/product-image-map.json` (26 matched / 25 missing) |
| Prior blocker | Prompt 21 R2 `10042` — **cleared** this session |

---

## Phase 2 — R2 activation & bucket

| Check | Status |
| --- | --- |
| `wrangler r2 bucket list` | PASS (no `10042`) |
| Bucket | `ijp-inkjetprint-staging-media` **created** |
| Paid plan | None |

---

## Phase 3 — Worker binding

| Binding | Bucket | Worker |
| --- | --- | --- |
| `MEDIA_BUCKET` | `ijp-inkjetprint-staging-media` | `inkjetprint-api-staging` |

Public delivery: `GET /media/catalogue/**` only (path traversal blocked).  
Private `uploads/` is **not** served publicly (403).  
Presign uploads: MIME allow-list, no executables, `uploads/{purpose}/{ownerId}/…` keys, max **25 MB** advertised.

---

## Phase 4 — Upload

| Metric | Value |
| --- | --- |
| Product images uploaded | **26** (all matched map entries) |
| Brand images uploaded | **12** (excludes product duplicates under `brand/`) |
| Missing products | **25** — not invented / not uploaded |
| Manifest | `infra/zero-cost/r2-upload-manifest.json` |
| Script | `scripts/upload-catalogue-r2.mjs` (re-runnable) |
| Neon `image_key` sync | **26** rows → `catalogue/products/<file>` |

---

## Phase 5 — Image delivery

| URL | Result |
| --- | --- |
| `/media` | `200` `{ ok: true, publicPrefix: "catalogue/" }` |
| `/media/catalogue/products/anser-x1.png` | `200` `image/png` |
| `/media/catalogue/brand/logo-light.png` | `200` |
| `/media/uploads/probe/...` | `403` |
| `/media/catalogue/../uploads/...` | `403` |

`R2_PUBLIC_BASE_URL=https://inkjetprint-api-staging.ijp-touy.workers.dev/media`

Catalogue API: **51** products, **26** with absolute R2 media `imageUrl`, price fields still only `priceDisplayMode`.  
Web keeps local `/catalogue/products/…` fallback via `resolveImageUrl`.

---

## Phase 6 — Vercel Preview

| Item | Status |
| --- | --- |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Preview Config only (non-secret public base) |
| Preview deploy | https://web-jkxqzxs4v-toyukos-projects.vercel.app |
| Production env / alias | **Not modified** |

---

## Phase 7 — Tests

| Suite | Result |
| --- | --- |
| `@ijp/api` (incl. new `r2-media` tests) | **30 pass / 0 fail** |
| `catalogue-images.test.ts` | PASS — matched 26, missing 25, products 51 |
| Live catalogue / media probes | PASS |

---

## Cost control

- No paid Cloudflare R2 plan.
- No custom domain purchase.
- No AWS.
- Email verification still reserved for Prompt 23.

---

## URLs

| Surface | URL |
| --- | --- |
| API | https://inkjetprint-api-staging.ijp-touy.workers.dev |
| Public media root | https://inkjetprint-api-staging.ijp-touy.workers.dev/media |
| Web Preview | https://web-jkxqzxs4v-toyukos-projects.vercel.app |

---

## Follow-ups (optional)

1. Create R2 S3 API tokens if private signed uploads/downloads are needed beyond Worker binding.  
2. Prompt 23: free HTTP email provider for verification.  
3. Remaining 25 product images when real assets exist (`docs/MISSING-PRODUCT-IMAGES.md`).
