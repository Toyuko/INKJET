/** Catalogue image map + price privacy — `pnpm --filter @ijp/web exec tsx src/lib/catalogue-images.test.ts` */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertNoPublicPrices } from "./price-privacy";

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "../..");
const imageMap = JSON.parse(fs.readFileSync(path.join(webRoot, "src/data/product-image-map.json"), "utf8")) as {
  matchedCount: number;
  missingCount: number;
  matched: { slug: string; publicPath: string }[];
};
const seed = JSON.parse(fs.readFileSync(path.join(webRoot, "src/data/catalogue-seed.json"), "utf8")) as {
  products: { slug: string; name: string; shortDescription: string; priceDisplayMode: string }[];
  categories: unknown[];
};
const publicProducts = path.join(webRoot, "public/catalogue/products");

assert.equal(seed.products.length, 51, "expected 51 visible catalogue products");
assert.equal(seed.categories.length, 9, "expected 9 categories");
assert.ok(imageMap.matchedCount >= 20, "expected verified image matches");

const slugs = new Set(seed.products.map((p) => p.slug));
for (const m of imageMap.matched) {
  assert.ok(slugs.has(m.slug), `matched slug missing from seed: ${m.slug}`);
  const file = path.join(webRoot, "public", m.publicPath.replace(/^\//, "").replaceAll("/", path.sep));
  assert.ok(fs.existsSync(file), `missing public file for ${m.slug}: ${file}`);
  assertNoPublicPrices(m);
}

for (const name of fs.readdirSync(publicProducts)) {
  const slug = name.replace(/\.(jpe?g|png|webp)$/i, "");
  assert.ok(slugs.has(slug), `orphan product image not in seed: ${name}`);
}

for (const p of seed.products) {
  assertNoPublicPrices({
    slug: p.slug,
    name: p.name,
    shortDescription: p.shortDescription,
    priceDisplayMode: p.priceDisplayMode,
  });
}

console.log(
  `catalogue-images ok — matched ${imageMap.matchedCount}, missing ${imageMap.missingCount}, products ${seed.products.length}`,
);
