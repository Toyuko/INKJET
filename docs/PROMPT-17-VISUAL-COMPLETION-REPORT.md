# PROMPT 17 — Visual completion and catalogue enhancement

Date: 2026-12-05  
Branch: current feature branch (not merged to main)  
Deploy: no production deploy; no paid infrastructure created

## 1. Images discovered

Source pack: `ANSER New Application 2026` (WeTransfer brand/images galleries under Downloads).

Organized under CDN-shaped local paths:

- `apps/web/public/catalogue/products/` — verified product photos (26)
- `apps/web/public/catalogue/brand/` — logos, hero posters, industry stills
- Future hint: `s3://inkjetprint-assets/catalogue/products/{slug}.{ext}`

Also present in repo seed: document index (124), spare-part image keys (48), video index (not copied to public web).

## 2. Product images successfully matched

**26 / 51** verified slug→file matches (see `apps/web/src/data/product-image-map.json`).

Wired into `catalogue.ts` seed + API enrichment so ProductCard and product detail pages show local preview images when the staging API has no media URL.

Notable shared verified asset: Type-H / HI-Pro / F-Pro use the same official print-head pack image (matches seed `imageKey` practice).

## 3. Products still missing images

**25** products — full list in `docs/MISSING-PRODUCT-IMAGES.md`.

Groups:

- Consumables without pack square (TIJ/food-grade/white/A1 IUT/wiper cloths)
- Accessories / software screenshots not uniquely matched
- Two machines without verified pack stills (VD-300, MTI-2500S)
- All service / request-any-machine SKUs (intentionally no product photo)

No unrelated printer photos were assigned.

## 4. Catalogue corrections

Documented in `docs/CATALOGUE-CORRECTIONS.md`.

- 51 products / 9 categories unchanged as catalogue identity
- 21 empty `keySpecs` left empty (no invented specs)
- 2 very short descriptions left as seed wording
- Price privacy intact (`priceDisplayMode` only on public cards)
- Enquiry links preserved (`/contact?product=…`)

## 5. Spare-parts workbook findings

Workbook equivalent: `packages/db/src/seed/data/spare-parts.json` (**48** parts, **0** duplicate SKUs).

Fields: `partNumber`, `name`, `anserName`, `section` (A–G), `description`, `fits[]`, `alsoCheck`, `ordering` (“Reviewed quote”), `imageKey`, `thumbKey`.

**No public pricing fields.** Proposal only: `docs/SPARE-PARTS-CATALOGUE-PROPOSAL.md` — no schema change, no auto-import.

## 6. Downloads page improvements

`/downloads` now groups verified seed titles into:

- Product guides
- Brochures
- User manuals
- Technical documents
- Firmware
- Software

Rules enforced:

- Titles only — **no invented download URLs**
- Private packs filtered (distributor, agent onboarding, unbranded, confidential, sales manual, RMA, etc.)
- Public-marked docs listed with access rule; file delivery remains sign-in / signed storage

## 7. Responsive testing results

CSS breakpoints added/verified for **1366 / 900 / 820 / 560 / 390** (covers 1920→desktop CSS, 1366 laptop, 768 tablet via 820/900, 390/360 mobile).

Homepage: full-bleed hero with verified photography + gradient overlay; category cards; industry photo tiles; ghost CTAs on dark hero; official logo in header/footer.

Automated: `responsive-css.test.ts` PASS.  
Manual browser: homepage hero + catalogue at 390/360 mobile and default desktop on local production build; downloads buckets render without invented file URLs.

## 8. SEO improvements

- Stronger page/Open Graph titles and descriptions on home, products, product detail, downloads
- Product JSON-LD (`schema.org/Product`) **without price amounts**
- Canonical URLs retained
- Preview **noindex** retained (`layout` robots + `robots.ts` + `X-Robots-Tag` on non-production)

## 9. Build and test results

| Check | Result |
| --- | --- |
| `pnpm --filter @ijp/web typecheck` | PASS |
| `pnpm --filter @ijp/web build` | PASS (39 routes) |
| `price-privacy.test.ts` (web) | PASS |
| `catalogue-images.test.ts` | PASS (26 matched files exist) |
| `responsive-css.test.ts` | PASS |
| `public-routes.test.ts` | PASS (12 public modules + noindex) |
| `pnpm --filter @ijp/api test` (includes price-privacy + live HTTP) | PASS (23/23) |

Auth / portal / admin routes unchanged in behaviour.

## 10. Remaining backend dependencies

- Staging `API_URL` / live catalogue media + stock
- Signed document storage for real download bytes
- Spare-parts import approval + optional schema mapping
- Photography for 25 unmatched products
- Xero / Stripe credentials (prior blockers)
- AWS staging spend approval
- MSVC / desktop native build (prior blocker)
- Production index/robots flip only after launch approval

## Key files touched

- `apps/web/src/lib/catalogue.ts`
- `apps/web/src/data/product-image-map.json`
- `apps/web/public/catalogue/**`
- `apps/web/src/app/page.tsx`, `downloads/page.tsx`, `products/**`, `layout.tsx`, `globals.css`
- `apps/web/src/components/site.tsx`, `ProductCard.tsx`
- `docs/MISSING-PRODUCT-IMAGES.md`, `CATALOGUE-CORRECTIONS.md`, `SPARE-PARTS-CATALOGUE-PROPOSAL.md`, this report
