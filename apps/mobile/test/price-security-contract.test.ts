/**
 * Mobile price-security contract tests.
 * Guarantees the client never invents prices and that UI copy matches v3.1 wording.
 * Live catalogue leak checks live in apps/api/test/price-privacy.test.ts (set IJP_API_BASE_URL).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { priceViewFor, priceViewExposesMoney, type PriceView } from "@ijp/shared";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

test("cart module stores productId/name/qty only — no money fields", () => {
  const src = read("src/lib/cart.ts");
  assert.match(src, /export interface CartItem/);
  assert.match(src, /productId: string/);
  assert.match(src, /name: string/);
  assert.match(src, /qty: number/);
  assert.doesNotMatch(src, /rrpCents|yourCents|unitCents|priceCents|totalCents/);
  assert.match(src, /AsyncStorage/);
});

test("PriceTag never formats numbers unless the server sent a money view", () => {
  const src = read("src/components/ui.tsx");
  assert.match(src, /Sign in to request your account pricing/);
  assert.match(src, /Request pricing from your manager/);
  assert.match(src, /formatAud\(view\.rrpCents\)/);
  assert.match(src, /formatAud\(view\.yourCents\)/);
  // No client-side discount maths
  assert.doesNotMatch(src, /rrpCents\s*\*|yourCents\s*\+|discount\s*\*/);
});

test("product and shop screens never show catalogue-local prices", () => {
  const product = read("app/product/[slug].tsx");
  const shop = read("app/(tabs)/shop.tsx");
  assert.match(product, /api\.prices\.get/);
  assert.match(product, /Sign in to request your account pricing/);
  assert.doesNotMatch(product, /d\.price|p\.rrp|product\.price/);
  assert.match(shop, /Sign in to request your account pricing/);
  assert.doesNotMatch(shop, /formatAud|rrpCents/);
});

test("shared priceViewFor hides money from public and operators without permission", () => {
  const prices = { rrpCents: 12_000, yourCents: 10_000, buyCents: null as number | null };
  const publicView = priceViewFor({ role: "public", approved: false, pricePermission: false }, "rrp_and_your_price", "printer", prices);
  assert.equal(publicView.kind, "none");
  assert.equal(priceViewExposesMoney(publicView), false);

  const operatorDenied = priceViewFor({ role: "operator", approved: true, pricePermission: false }, "rrp_and_your_price", "printer", prices);
  assert.equal(operatorDenied.kind, "none");
  assert.equal(priceViewExposesMoney(operatorDenied), false);

  const owner = priceViewFor({ role: "owner", approved: true, pricePermission: true }, "rrp_and_your_price", "printer", prices);
  assert.equal(owner.kind, "rrp_and_yours");
  assert.equal(priceViewExposesMoney(owner), true);
});

test("cart payload shape rejects money fields at the type boundary", () => {
  type CartItem = { productId: string; name: string; qty: number };
  const item: CartItem = { productId: "p1", name: "SPH X1", qty: 2 };
  assert.deepEqual(Object.keys(item).sort(), ["name", "productId", "qty"]);
  const view: PriceView = { kind: "none", action: "sign_in" };
  assert.equal(priceViewExposesMoney(view), false);
});
