/**
 * Dry-run: map local verified catalogue assets → staging S3 keys.
 * Does not upload. Run: node scripts/plan-s3-media-sync.mjs
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const map = JSON.parse(fs.readFileSync(path.join(root, "apps/web/src/data/product-image-map.json"), "utf8"));
const layout = JSON.parse(fs.readFileSync(path.join(root, "infra/aws-staging/s3-media-layout.json"), "utf8"));

const plan = {
  bucket: layout.bucket,
  generatedAt: new Date().toISOString(),
  productUploads: map.matched.map((m) => ({
    slug: m.slug,
    local: path.join("apps/web/public", m.publicPath.replace(/^\//, "")),
    s3Key: `catalogue/products/${path.basename(m.publicPath)}`,
  })),
  brandDir: "apps/web/public/catalogue/brand → catalogue/brand/",
  missingProducts: map.missingCount,
  note: "Upload only after AWS spend approval. Update products.image_key to S3 keys; API serves via signed imageUrl().",
};

console.log(JSON.stringify(plan, null, 2));
console.log(`\nWould upload ${plan.productUploads.length} product images (dry-run only).`);
