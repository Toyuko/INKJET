/**
 * Staging-only helper: mark the latest staging-e2e user as emailVerified.
 * Email SMTP is unavailable on Workers free tier — verification emails are BLOCKED.
 * Does not print DATABASE_URL or full emails.
 */
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = resolve(root, ".env.neon.staging");
const raw = readFileSync(envPath, "utf8");
const line = raw.split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
if (!line) throw new Error("DATABASE_URL missing");
const url = line.slice("DATABASE_URL=".length).trim().replace(/^"|"$/g, "");
const sql = neon(url);

const rows = await sql`
  select id, email from "user"
  where email like 'staging-e2e-%'
  order by created_at desc
  limit 1
`;
if (!rows[0]) {
  console.log("NO_USER");
  process.exit(1);
}
await sql`update "user" set email_verified = true where id = ${rows[0].id}`;
console.log("VERIFIED_OK");
console.log("EMAIL_PREFIX=" + String(rows[0].email).split("@")[0]);
