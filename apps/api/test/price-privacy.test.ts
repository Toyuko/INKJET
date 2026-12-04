/**
 * Price-privacy suite (Agent 09).
 * Static guards always run. Live HTTP cases skip until IJP_API_BASE_URL is set.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { API_BASE_URL, apiFetch, collectPriceLeakPaths, readApiSrc } from "./helpers";

test("static: public catalogue route must not import pricing engine", () => {
  const src = readApiSrc("routes/public.ts");
  assert.match(src, /NEVER returns a price/i);
  assert.doesNotMatch(src, /from ["'].*services\/pricing["']/);
  assert.doesNotMatch(src, /rrpCents|unitCents|priceList|distributorBuyCents/);
});

test("static: sales prices endpoint is the only public price entry (POST /prices)", () => {
  const sales = readApiSrc("routes/sales.ts");
  assert.match(sales, /salesRoutes\.post\("\/prices"/);
  assert.match(sales, /priceViews/);
});

test("static: pricing service gates unapproved / public viewers before reading price tables", () => {
  const pricing = readApiSrc("services/pricing.ts");
  assert.match(pricing, /mayRead/);
  assert.match(pricing, /awaiting_approval/);
  assert.match(pricing, /priceViewFor/);
});

test("live HTTP: public catalogue list has no price fields", { skip: !API_BASE_URL }, async () => {
  const res = await apiFetch("/v1/catalogue/products");
  assert.equal(res.status, 200);
  const body = await res.json();
  const leaks = collectPriceLeakPaths(body);
  assert.deepEqual(leaks, [], `price leak paths: ${leaks.join(", ")}`);
});

test("live HTTP: public catalogue product detail has no price fields", { skip: !API_BASE_URL }, async () => {
  const list = await apiFetch("/v1/catalogue/products");
  assert.equal(list.status, 200);
  const products = (await list.json()) as Array<{ slug?: string }>;
  const slug = products[0]?.slug;
  assert.ok(slug, "seed catalogue should expose at least one product");
  const res = await apiFetch(`/v1/catalogue/products/${slug}`);
  assert.equal(res.status, 200);
  const leaks = collectPriceLeakPaths(await res.json());
  assert.deepEqual(leaks, [], `price leak paths: ${leaks.join(", ")}`);
});

test("live HTTP: anonymous POST /v1/prices returns none views (no cents)", { skip: !API_BASE_URL }, async () => {
  const list = await apiFetch("/v1/catalogue/products");
  const products = (await list.json()) as Array<{ id: string }>;
  const ids = products.slice(0, 3).map((p) => p.id);
  assert.ok(ids.length > 0);
  const res = await apiFetch("/v1/prices", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ productIds: ids }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as Array<{ view: { kind: string } }>;
  for (const row of body) assert.equal(row.view.kind, "none");
  const leaks = collectPriceLeakPaths(body);
  assert.deepEqual(leaks, [], `price leak paths: ${leaks.join(", ")}`);
});
