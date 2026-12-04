/** Lightweight price-privacy checks — run via `pnpm --filter @ijp/web exec tsx src/lib/price-privacy.test.ts` if needed. */
import assert from "node:assert/strict";
import { assertNoPublicPrices } from "./price-privacy";

assert.doesNotThrow(() =>
  assertNoPublicPrices({
    slug: "anser-x1",
    name: "ANSER X1",
    priceDisplayMode: "price_on_request",
    shortDescription: "Sign in for your price.",
  }),
);

assert.throws(() => assertNoPublicPrices({ rrpCents: 9000 }), /rrpCents/);
assert.throws(() => assertNoPublicPrices({ totalCents: 100 }), /totalCents/);
assert.throws(() => assertNoPublicPrices({ products: [{ unitCents: 1 }] }), /unitCents/);
assert.throws(() => assertNoPublicPrices({ yourPrice: 12.5 }), /yourPrice/);

console.log("price-privacy checks ok");
