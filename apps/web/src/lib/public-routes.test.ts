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
  "sitemap.ts",
  "privacy/page.tsx",
  "terms/page.tsx",
  "agent/apply/page.tsx",
  "nexlink/page.tsx",
  "account/onboarding/page.tsx",
  "forgot-password/page.tsx",
  "reset-password/page.tsx",
  "account/quotes/[id]/page.tsx",
  "account/settings/page.tsx",
  "agent/portal/page.tsx",
  "agent/portal/earnings/page.tsx",
];

for (const rel of required) {
  assert.ok(fs.existsSync(path.join(app, rel)), `missing route module ${rel}`);
}

const robots = fs.readFileSync(path.join(app, "robots.ts"), "utf8");
assert.match(robots, /VERCEL_ENV/);
assert.match(robots, /disallow: "\/"/);

const sitemap = fs.readFileSync(path.join(app, "sitemap.ts"), "utf8");
for (const route of ["/", "/products", "/services", "/downloads", "/support", "/about", "/contact", "/agent", "/agent/apply", "/nexlink", "/privacy", "/terms", "/sign-in", "/register"]) {
  assert.ok(sitemap.includes(`path: "${route}"`), `sitemap missing ${route}`);
}
assert.match(sitemap, /SITE_URL/);
assert.doesNotMatch(sitemap, /price/i, "sitemap must not carry prices");
assert.match(robots, /sitemap/);

for (const rel of ["privacy/page.tsx", "terms/page.tsx"]) {
  const src = fs.readFileSync(path.join(app, rel), "utf8");
  assert.match(src, /Interim summary/, `${rel} must be labelled interim`);
  assert.match(src, /lawyer/, `${rel} must note pending legal review`);
}

const footer = fs.readFileSync(path.join(app, "../components/site.tsx"), "utf8");
assert.match(footer, /href="\/privacy"/);
assert.match(footer, /href="\/terms"/);

const register = fs.readFileSync(path.join(app, "register/page.tsx"), "utf8");
assert.doesNotMatch(register, /redirect\(/, "register should be a real landing page");
assert.match(register, /sign-in\?mode=up/);

const agentPage = fs.readFileSync(path.join(app, "agent/page.tsx"), "utf8");
assert.doesNotMatch(agentPage, /planned for a later release/);

const layout = fs.readFileSync(path.join(app, "layout.tsx"), "utf8");
assert.match(layout, /index: false/);

console.log(`public-routes ok — ${required.length} pages present, preview noindex retained`);
