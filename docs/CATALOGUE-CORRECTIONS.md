# Catalogue corrections and consistency notes

Scope: 51 visible seed products / 9 categories in `apps/web/src/data/catalogue-seed.json`.

## No invented content

Specs and capabilities were **not** invented for incomplete rows. Empty `keySpecs` remain empty until verified source copy is supplied.

## Findings

| Issue | Count | Action taken |
| --- | ---: | --- |
| Products with empty `keySpecs` | 21 | Documented only — mostly accessories, software and services |
| Very short descriptions | 2 (`anser-u2-pro-s-uv-curing-kit`, `remote-support-session`) | Left as seed wording |
| Missing verified product photos | 25 | Listed in `docs/MISSING-PRODUCT-IMAGES.md` |
| Matched product photos | 26 | Wired via `product-image-map.json` → `/catalogue/products/{slug}.*` |
| Price fields on public cards | 0 | Seed uses `priceDisplayMode` only; price-privacy tests still pass |
| Category / slug / enquiry links | OK | Existing slugs and `/contact?product=` enquiry preserved |

## Empty-spec SKUs (need verified copy later)

Accessories / software / services without key specs in seed:

- White ink, A1 HP IUT cartridges, wiper cloths, Z-shape bracket, I/O box, Edimax dongle, encoder/photocell kits, U2 UV curing kit, brackets and stands  
- NexLink, Xonnect, Net Commander  
- Installation, training, remote support, on-site visit, sample print, 21-day trial, line integration, FAT, request-any-machine  

## Image delivery structure (CDN-ready)

```
apps/web/public/catalogue/
  brand/          # logos, hero posters, industry stills
  products/       # {slug}.jpg|png  — verified product matches only
  # future: spare-parts/{partNumber}.jpg
```

Future S3/CDN: `s3://inkjetprint-assets/catalogue/products/{slug}.{ext}` with identical filenames.
