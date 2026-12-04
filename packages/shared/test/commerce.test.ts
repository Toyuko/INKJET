/**
 * Agent 04 commerce helpers — quote routing, area-check stub, price-leak scanners for Agent 09.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  areaCheckStub,
  AREA_CHECK_PRIORITY,
  assertNoPriceLeak,
  findPriceLeaks,
  priceViewExposesMoney,
  quoteRoute,
  redactMoneyFields,
  resolveQuoteRoute,
} from "../src/index";

test("auto quotes stay limited; team_request and over-limit always review", () => {
  const base = {
    accountApproved: true,
    isFirstQuote: false,
    lineKinds: ["consumable" as const],
    anyDangerousGoods: false,
    subtotalCents: 36_000,
    voucherCount: 0,
    hasTradeIn: false,
    isExport: false,
    autoLimitCents: 500_000,
    source: "reorder" as const,
  };
  assert.equal(quoteRoute(base).route, "auto");
  assert.equal(quoteRoute({ ...base, source: "team_request" }).route, "review");
  assert.equal(quoteRoute({ ...base, source: "catalogue", subtotalCents: 500_001 }).route, "review");
  assert.equal(quoteRoute({ ...base, flagged: true }).route, "review");
  const merged = resolveQuoteRoute(quoteRoute(base), ["Freight to be quoted"]);
  assert.equal(merged.route, "review");
  assert.ok(merged.reasons.includes("Freight to be quoted"));
  assert.equal(resolveQuoteRoute(quoteRoute(base), []).route, "auto");
});

test("area-check stub is house/proceed until Agents 01/07 ship schema", () => {
  assert.deepEqual(AREA_CHECK_PRIORITY[0], "allocation");
  assert.deepEqual(AREA_CHECK_PRIORITY.at(-1), "house");
  const r = areaCheckStub({ source: "quote", businessId: "b1", postcode: "2066", lineKinds: ["printer"] });
  assert.equal(r.stub, true);
  assert.equal(r.match, "house");
  assert.equal(r.proceed, true);
  assert.equal(r.forceReview, false);
});

test("price-leak helpers catch money keys for Agent 09 public suites", () => {
  assert.deepEqual(findPriceLeaks({ id: "p1", name: "Ink" }), []);
  assertNoPriceLeak({ id: "p1", priceDisplayMode: "rrp_only", gallery: [] }, "catalogue");
  const hits = findPriceLeaks({ product: { rrpCents: 9000, nested: { yourCents: 8000 } } });
  assert.equal(hits.length, 2);
  assert.throws(() => assertNoPriceLeak({ totalCents: 100 }, "public"), /Price leak/);
  assert.equal(priceViewExposesMoney({ kind: "none" }), false);
  assert.equal(priceViewExposesMoney({ kind: "rrp" }), true);
  const redacted = redactMoneyFields({ id: "q1", totalCents: 1100, lines: [{ unitCents: 1000, description: "Ink" }] });
  assert.equal(redacted.totalCents, null);
  assert.equal(redacted.lines[0]!.unitCents, null);
  assert.equal(redacted.lines[0]!.description, "Ink");
});
