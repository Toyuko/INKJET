/**
 * Permission + price-privacy matrix (Agent 09).
 * Server must mirror `can()` / `priceViewFor()` — these tests are the shared contract.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  can,
  DEFAULT_SETTINGS,
  effectivePricePermission,
  priceViewFor,
  type Actor,
  type Capability,
  type Role,
} from "../src/index";

const PRICE_CAPABILITIES = ["see_prices", "get_my_price"] as const satisfies readonly Capability[];

function actor(role: Role, overrides: Partial<Actor> = {}): Actor {
  return {
    role,
    approved: role !== "public" && role !== "awaiting_approval",
    businessId: role === "public" || role === "staff" || role === "admin" ? null : "biz",
    settings: { ...DEFAULT_SETTINGS[role] },
    ...overrides,
  };
}

test("price capabilities: unapproved / public / awaiting never see or fetch prices", () => {
  for (const role of ["public", "awaiting_approval"] as const) {
    const a = actor(role, { approved: false });
    for (const cap of PRICE_CAPABILITIES) assert.equal(can(a, cap), false, `${role}:${cap}`);
  }
});

test("price capabilities: operator needs owner-granted pricePermission (decision 24)", () => {
  const denied = actor("operator");
  assert.equal(can(denied, "see_prices"), false);
  assert.equal(can(denied, "get_my_price"), false);
  assert.equal(effectivePricePermission("operator", denied.settings), false);

  const allowed = actor("operator", { settings: { ...DEFAULT_SETTINGS.operator, pricePermission: true } });
  assert.equal(can(allowed, "see_prices"), true);
  assert.equal(can(allowed, "get_my_price"), false); // get_my_price is owner/distributor/agent/purchaser only
  assert.equal(effectivePricePermission("operator", allowed.settings), true);
});

test("price capabilities: owner, agent, distributor, staff, admin can see prices", () => {
  for (const role of ["owner", "agent", "distributor", "staff", "admin"] as const) {
    assert.equal(can(actor(role), "see_prices"), true, role);
  }
});

test("get_my_price: owner/agent/distributor yes; purchaser only with pricePermission; operator never", () => {
  assert.equal(can(actor("owner"), "get_my_price"), true);
  assert.equal(can(actor("agent"), "get_my_price"), true);
  assert.equal(can(actor("distributor"), "get_my_price"), true);
  assert.equal(can(actor("purchaser"), "get_my_price"), true);
  assert.equal(can(actor("purchaser", { settings: { ...DEFAULT_SETTINGS.purchaser, pricePermission: false } }), "get_my_price"), false);
  assert.equal(can(actor("operator", { settings: { ...DEFAULT_SETTINGS.operator, pricePermission: true } }), "get_my_price"), false);
});

test("priceViewFor never emits cents for public, awaiting, or locked operators", () => {
  const prices = { rrpCents: 9000, yourCents: 8000 };
  const locked: Array<{ role: Role; approved: boolean; pricePermission: boolean }> = [
    { role: "public", approved: false, pricePermission: false },
    { role: "awaiting_approval", approved: false, pricePermission: false },
    { role: "operator", approved: true, pricePermission: false },
  ];
  for (const viewer of locked) {
    const view = priceViewFor(viewer, "rrp_and_your_price", "consumable", prices);
    assert.equal(view.kind, "none", viewer.role);
    assert.ok(!("rrpCents" in view) && !("yourCents" in view) && !("buyCents" in view) && !("commissionCents" in view));
  }
});

test("priceViewFor: purchaser with permission gets rrp_and_yours; owner on price_on_request gets get_my_price", () => {
  const prices = { rrpCents: 9000, yourCents: 8000 };
  assert.deepEqual(
    priceViewFor({ role: "purchaser", approved: true, pricePermission: true }, "rrp_and_your_price", "consumable", prices),
    { kind: "rrp_and_yours", rrpCents: 9000, yourCents: 8000 },
  );
  assert.equal(
    priceViewFor({ role: "owner", approved: true, pricePermission: true }, "price_on_request", "printer", { rrpCents: 300000, yourCents: 280000 }).kind,
    "get_my_price",
  );
});

test("accept_and_pay: managers with canPay only; admin/staff cannot pay as customers", () => {
  assert.equal(can(actor("owner"), "accept_and_pay"), true);
  assert.equal(can(actor("purchaser"), "accept_and_pay"), true);
  assert.equal(can(actor("distributor"), "accept_and_pay"), true);
  assert.equal(can(actor("purchaser", { settings: { ...DEFAULT_SETTINGS.purchaser, canPay: false } }), "accept_and_pay"), false);
  assert.equal(can(actor("operator"), "accept_and_pay"), false);
  assert.equal(can(actor("agent"), "accept_and_pay"), false);
  assert.equal(can(actor("staff"), "accept_and_pay"), false);
  assert.equal(can(actor("admin"), "accept_and_pay"), false);
});

test("console_control requires canControlPrinters; staff whitelist excludes control", () => {
  assert.equal(can(actor("operator"), "console_control"), false);
  assert.equal(can(actor("operator", { settings: { ...DEFAULT_SETTINGS.operator, canControlPrinters: true } }), "console_control"), true);
  assert.equal(can(actor("owner"), "console_control"), true);
  assert.equal(can(actor("staff"), "console_control"), false);
  // admin early-allow in can() currently grants console_control (cloud still must not start/stop printers)
  assert.equal(can(actor("admin"), "console_control"), true);
});

test("admin_portal: staff and admin only among customer-facing roles", () => {
  assert.equal(can(actor("staff"), "admin_portal"), true);
  assert.equal(can(actor("admin"), "admin_portal"), true);
  for (const role of ["owner", "purchaser", "operator", "agent", "distributor", "public", "awaiting_approval"] as const) {
    assert.equal(can(actor(role), "admin_portal"), false, role);
  }
});
