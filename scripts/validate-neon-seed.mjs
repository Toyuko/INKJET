import fs from "node:fs";
import pg from "pg";

const envPath = new URL("../.env.neon.staging", import.meta.url);
for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  if (!line || line.startsWith("#") || !line.includes("=")) continue;
  const i = line.indexOf("=");
  process.env[line.slice(0, i)] ??= line.slice(i + 1);
}

const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await c.connect();
const q = async (sql) => (await c.query(sql)).rows[0].n;
const counts = {
  categories: await q("select count(*)::int as n from categories"),
  products: await q("select count(*)::int as n from products"),
  spare_parts: await q("select count(*)::int as n from spare_parts"),
  businesses: await q("select count(*)::int as n from businesses"),
  quotes: await q("select count(*)::int as n from quotes"),
  support_tickets: await q("select count(*)::int as n from support_tickets"),
  agent_profiles: await q("select count(*)::int as n from agent_profiles"),
  commission_entries: await q("select count(*)::int as n from commission_entries"),
  users: await q('select count(*)::int as n from "user"'),
  members: await q("select count(*)::int as n from members"),
};
console.log(JSON.stringify(counts, null, 2));
await c.end();
