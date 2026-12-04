import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const seed = JSON.parse(fs.readFileSync(path.join(root, "apps/web/src/data/catalogue-seed.json"), "utf8"));
const dir = path.join(root, "apps/web/public/catalogue/products");
const files = fs.readdirSync(dir);
const bySlug = {};
for (const f of files) {
  const slug = f.replace(/\.(jpe?g|png|webp)$/i, "");
  bySlug[slug] = `/catalogue/products/${f}`;
}

const matched = [];
const missing = [];
for (const p of seed.products) {
  if (bySlug[p.slug]) {
    matched.push({
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      category: p.category,
      publicPath: bySlug[p.slug],
    });
  } else {
    missing.push({
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      category: p.category,
      kind: p.kind,
      reason: "no verified local image",
    });
  }
}

const map = {
  generatedAt: new Date().toISOString(),
  matchedCount: matched.length,
  missingCount: missing.length,
  publicRoot: "/catalogue/products",
  futureCdnHint: "s3://inkjetprint-assets/catalogue/products/{slug}.{ext}",
  matched,
  missing,
};

fs.writeFileSync(path.join(root, "apps/web/src/data/product-image-map.json"), JSON.stringify(map, null, 2));

const md = [
  "# Missing product images",
  "",
  `Verified matches from ANSER New Application 2026 pack: **${matched.length}** / ${seed.products.length}`,
  "",
  "## Matched",
  ...matched.map((m) => `- \`${m.slug}\` → ${m.publicPath}`),
  "",
  "## Still missing (need photography)",
  ...missing.map((m) => `- **${m.name}** (\`${m.slug}\`) — ${m.category} / ${m.kind}`),
  "",
  "## Notes",
  "- Only verified filename/slug matches were used; no unrelated printer photos assigned.",
  "- Type-H / HI-Pro / F-Pro share one verified print-head pack image.",
  "- Local preview paths under `apps/web/public/catalogue/products` for Vercel; later migrate to S3/CDN with same slug filenames.",
  "",
].join("\n");

fs.mkdirSync(path.join(root, "docs"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/MISSING-PRODUCT-IMAGES.md"), md);
console.log(`matched ${matched.length} missing ${missing.length}`);
