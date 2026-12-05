import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const line = readFileSync(join(root, ".env.neon.staging"), "utf8")
  .split(/\r?\n/)
  .find((l) => l.startsWith("DATABASE_URL="));
const sql = neon(line.slice("DATABASE_URL=".length).trim().replace(/^"|"$/g, ""));
const n = await sql`select count(*)::int as n from products where image_key like 'catalogue/%'`;
const rows = await sql`select slug, image_key from products where image_key like 'catalogue/%' order by slug limit 5`;
console.log(JSON.stringify({ count: n[0].n, sample: rows }, null, 2));
