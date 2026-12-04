/** Public route module presence — `pnpm --filter @ijp/web exec tsx src/lib/public-routes.test.ts` */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), "../app");
const required = [
  "page.tsx",
  "products/page.tsx",
  "products/[slug]/page.tsx",
  "services/page.tsx",
  "about/page.tsx",
  "contact/page.tsx",
  "support/page.tsx",
  "downloads/page.tsx",
  "agent/page.tsx",
  "sign-in/page.tsx",
  "register/page.tsx",
  "robots.ts",
];

for (const rel of required) {
  assert.ok(fs.existsSync(path.join(app, rel)), `missing route module ${rel}`);
}

const robots = fs.readFileSync(path.join(app, "robots.ts"), "utf8");
assert.match(robots, /VERCEL_ENV/);
assert.match(robots, /disallow: "\/"/);

const layout = fs.readFileSync(path.join(app, "layout.tsx"), "utf8");
assert.match(layout, /index: false/);

console.log(`public-routes ok — ${required.length} pages present, preview noindex retained`);
