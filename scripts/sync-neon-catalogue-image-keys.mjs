/**
 * Point matched product rows at R2 catalogue keys (Prompt 22).
 * Does not invent images for missing slugs.
 */
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.neon.staging");
const raw = readFileSync(envPath, "utf8");
const line = raw.split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
if (!line) throw new Error("DATABASE_URL missing");
const url = line.slice("DATABASE_URL=".length).trim().replace(/^"|"$/g, "");
const sql = neon(url);
const map = JSON.parse(readFileSync(join(root, "apps/web/src/data/product-image-map.json"), "utf8"));

let updated = 0;
for (const m of map.matched) {
  const key = `catalogue/products/${basename(String(m.publicPath))}`;
  const rows = await sql`update products set image_key = ${key} where slug = ${m.slug} returning slug`;
  if (rows.length) updated += 1;
}
console.log(JSON.stringify({ matched: map.matchedCount, updated }, null, 2));
