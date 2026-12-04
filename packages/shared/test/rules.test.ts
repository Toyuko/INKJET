import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildQuote, PricingRuleError, assertNoConsumableDiscount, quoteRoute, priceViewFor, resolveUnitPrice, freightFor,
  applyLoyalty, loyaltyProgress, canRedeemLoyalty, quarterKey, cartridgeUnits, videoRewardAllowed, videoRewardOptions,
  commissionCents, leadProtectedUntil,
  normaliseMac, ssidForMac, macFromSsid, extractMacFromText, parseArpTable, webConsoleUrl,
  nexLinkFor, checkXonnectPc, xonnectDiskGb,
  lookupU2Code, isValidAbn, cartridgeCopyIsSafe, WORDING, deriveStatus, shouldRaiseRunningLow, firmwareNewer, can, DEFAULT_SETTINGS,
} from "../src/index";

const printer = { productId: "sph", name: "ANSER SPH Smart Printhead Package", kind: "printer" as const, qty: 1, unitCents: 300000 };
const cart = { productId: "c05", name: "0.5\" cartridge", kind: "consumable" as const, qty: 4, unitCents: 9000, isCartridge: true };
const future = "2099-01-01";

test("one percentage voucher per printer, plus trade-in, plus referral credit (sign-off: Stacking)", () => {
  const q = buildQuote({
    lines: [printer],
    vouchers: [{ id: "v1", type: "loyalty_printer", percent: 0.3, expiresAt: future }],
    tradeIn: { id: "t1", allowanceCents: 50000, appliesToProductId: "sph" },
    referralCreditCents: 20000,
  });
  assert.deepEqual(q.lines.map((l) => l.amountCents), [300000, -90000, -50000, -20000]);
  assert.equal(q.gstCents, 14000);
  assert.throws(
    () => buildQuote({ lines: [printer], vouchers: [{ id: "a", type: "loyalty_printer", percent: 0.3, expiresAt: future }, { id: "b", type: "video_printer", percent: 0.25, expiresAt: future }] }),
    (e: unknown) => e instanceof PricingRuleError && e.code === "one_percent_voucher",
  );
});

test("no ink discounts except video vouchers; 30% single cartridge voucher only on quantity 1", () => {
  assert.throws(() => assertNoConsumableDiscount("consumable", "deal"), /No discounts/);
  assert.throws(() => assertNoConsumableDiscount("consumable", "promo"), /No discounts/);
  assert.doesNotThrow(() => assertNoConsumableDiscount("consumable", "video_ink"));
  const q = buildQuote({ lines: [cart], vouchers: [{ id: "v", type: "video_cartridge", percent: 0.3, expiresAt: future }] });
  assert.equal(q.lines[1]!.amountCents, -2700); // 30% of ONE cartridge, not 4
  const q2 = buildQuote({ lines: [cart], vouchers: [{ id: "v", type: "video_ink", percent: 0.15, expiresAt: future }] });
  assert.equal(q2.lines[1]!.amountCents, -5400);
  // referral credit can't be used on consumables
  const q3 = buildQuote({ lines: [cart], referralCreditCents: 20000 });
  assert.equal(q3.lines.length, 1);
});

test("expired voucher refused", () => {
  assert.throws(() => buildQuote({ lines: [printer], vouchers: [{ id: "v", type: "video_printer", percent: 0.25, expiresAt: "2020-01-01" }] }), /expired/);
});

test("automatic vs reviewed quotes", () => {
  const base = { accountApproved: true, isFirstQuote: false, lineKinds: ["consumable" as const], anyDangerousGoods: false, subtotalCents: 36000, voucherCount: 0, hasTradeIn: false, isExport: false, autoLimitCents: 500000, source: "reorder" as const };
  assert.equal(quoteRoute(base).route, "auto");
  assert.equal(quoteRoute({ ...base, isFirstQuote: true }).route, "review");
  assert.equal(quoteRoute({ ...base, lineKinds: ["machine"] }).route, "review");
  assert.equal(quoteRoute({ ...base, subtotalCents: 600000 }).route, "review");
});

test("price privacy: no numbers for public, awaiting approval or operators without permission", () => {
  const prices = { rrpCents: 9000, yourCents: 8000 };
  for (const role of ["public", "awaiting_approval"] as const) assert.equal(priceViewFor({ role, approved: false, pricePermission: false }, "rrp_and_your_price", "consumable", prices).kind, "none");
  assert.equal(priceViewFor({ role: "operator", approved: true, pricePermission: false }, "rrp_and_your_price", "consumable", prices).kind, "none");
  assert.deepEqual(priceViewFor({ role: "purchaser", approved: true, pricePermission: true }, "rrp_and_your_price", "consumable", prices), { kind: "rrp_and_yours", rrpCents: 9000, yourCents: 8000 });
  assert.equal(priceViewFor({ role: "owner", approved: true, pricePermission: true }, "price_on_request", "printer", { rrpCents: 300000, yourCents: 280000 }).kind, "get_my_price");
  const agent = priceViewFor({ role: "agent", approved: true, pricePermission: true }, "price_on_request", "printer", { rrpCents: 300000, yourCents: null });
  assert.equal(agent.kind === "rrp_and_commission" && agent.commissionCents, 90000);
});

test("unit price: contract beats break beats group beats RRP", () => {
  const base = { productId: "c05", qty: 10, rrpCents: 9000, today: "2026-11-09" };
  assert.equal(resolveUnitPrice(base).unitCents, 9000);
  assert.equal(resolveUnitPrice({ ...base, group: { percentOff: 0.1 } }).unitCents, 8100);
  assert.equal(resolveUnitPrice({ ...base, group: { percentOff: 0.1 }, breaks: [{ productId: "c05", minQty: 10, unitCents: 7800 }] }).unitCents, 7800);
  assert.equal(resolveUnitPrice({ ...base, contracts: [{ productId: "c05", unitCents: 7000, startsOn: "2026-01-01", endsOn: "2026-12-31" }] }).basis, "contract");
  assert.equal(freightFor([{ zone: "SYD_METRO", sizeClass: "parcel", rateCents: 1500, freeOverCents: 50000 }], "2066", "parcel", 60000), 0);
});

test("cartridge loyalty: 15th cartridge (XL = 4) issues a voucher; one redemption per quarter", () => {
  let s = { units: 0, vouchersIssued: 0 };
  let r = applyLoyalty(s, cartridgeUnits({ isCartridge: true, isXl: false, qty: 11 }));
  assert.equal(r.newVouchers, 0);
  r = applyLoyalty(r.state, cartridgeUnits({ isCartridge: true, isXl: true, qty: 1 }));
  assert.equal(r.newVouchers, 1);
  assert.equal(loyaltyProgress(r.state).label, "0 of 15 — 15 more cartridges to unlock 30% off a printer");
  r = applyLoyalty(r.state, -4); // credit note
  assert.equal(r.reversedVouchers, 1);
  const now = new Date("2026-11-09T00:00:00Z");
  assert.equal(canRedeemLoyalty(quarterKey(now), now), false);
  assert.equal(canRedeemLoyalty("2026-Q3", now), true);
  s = { units: 9, vouchersIssued: 0 };
  assert.equal(loyaltyProgress(s).label, "9 of 15 — 6 more cartridges to unlock 30% off a printer");
});

test("video reward limits and options", () => {
  const now = new Date("2026-11-09T00:00:00Z");
  assert.equal(videoRewardAllowed([{ printerId: "p1", rewardedAt: new Date("2026-10-02T00:00:00Z") }], "p1", now).ok, false);
  assert.equal(videoRewardAllowed([{ printerId: "p1", rewardedAt: new Date("2026-09-02T00:00:00Z") }], "p1", now).ok, true);
  assert.deepEqual(videoRewardOptions(true).map((o) => o.percent), [0.2, 0.3, 0.25]);
});

test("agent commission on hardware after discounts, none on consumables", () => {
  const lines = [
    { kind: "printer" as const, amountCents: 300000, productId: "sph" },
    { kind: "voucher" as const, amountCents: -75000, appliesTo: "sph" },
    { kind: "consumable" as const, amountCents: 36000, productId: "c05" },
    { kind: "freight" as const, amountCents: 2500 },
  ];
  assert.equal(commissionCents(lines, 0.3), 67500);
  const until = leadProtectedUntil(new Date("2026-11-01T00:00:00Z"), null);
  assert.equal(until.toISOString().slice(0, 10), "2027-01-30");
});

test("MAC helpers for the Printer Console", () => {
  assert.equal(normaliseMac("3c-33-32-00-17-2e"), "3C:33:32:00:17:2E");
  assert.equal(normaliseMac("NEX-3C:33:32:00:17:2E"), "3C:33:32:00:17:2E");
  assert.equal(normaliseMac("12345"), null);
  assert.equal(ssidForMac("3c3332 00172e"), "NEX-3C:33:32:00:17:2E");
  assert.equal(macFromSsid("NEX-3C:33:32:00:17:2E"), "3C:33:32:00:17:2E");
  assert.equal(extractMacFromText("D-Link DWA-131\nMAC: 3C3332-00172E\nS/N 123"), "3C:33:32:00:17:2E");
  const arp = parseArpTable("  192.168.1.40          3c-33-32-00-17-2e     dynamic\n? (192.168.1.41) at 3c:33:32:0:17:2f on en0");
  assert.deepEqual(arp.map((a) => a.mac), ["3C:33:32:00:17:2E", "3C:33:32:00:17:2F"]);
  assert.equal(webConsoleUrl({ mac: "x", connectionType: "printer_wifi" }), "http://192.168.83.1/");
  assert.equal(webConsoleUrl({ mac: "x", connectionType: "site_wifi", ipAddress: "8.8.8.8" }), null);
});

test("Get NexLink fail-safe (sign-off: Get NexLink)", () => {
  assert.equal(nexLinkFor({ platform: "android", sdkInt: 34, abis: ["arm64-v8a", "armeabi-v7a"] }).offer, "v2");
  const a12 = nexLinkFor({ platform: "android", sdkInt: 32, abis: ["arm64-v8a", "armeabi-v7a"] });
  assert.equal(a12.offer === "none" && a12.reason, "android_11_12_64bit");
  assert.equal(nexLinkFor({ platform: "android", sdkInt: 30, abis: ["armeabi-v7a"] }).offer, "v1");
  assert.equal(nexLinkFor({ platform: "android", sdkInt: 29, abis: ["armeabi-v7a"] }).offer, "none");
  assert.equal(nexLinkFor({ platform: "ios" }).offer, "none");
});

test("Get Xonnect PC check (sign-off: Get Xonnect)", () => {
  const weak = checkXonnectPc({ os: "windows", osVersion: "10.0.22631", is64Bit: true, ramGb: 4, freeDiskGb: 200, logicalCpus: 8 }, 1, "lite");
  assert.equal(weak.passed, false);
  assert.match(weak.problems[0]!, /8 GB memory/);
  const ok = checkXonnectPc({ os: "windows", osVersion: "10.0.22631", is64Bit: true, ramGb: 7.8, freeDiskGb: 40, logicalCpus: 8 }, 10, "plus");
  assert.equal(ok.passed, true);
  assert.equal(xonnectDiskGb(10, "plus"), 15);
  assert.equal(xonnectDiskGb(99, "pro", 5), 1655);
  assert.equal(checkXonnectPc({ os: "android", is64Bit: true, ramGb: 8, freeDiskGb: 100, deviceType: "android_tablet" }, 1, "lite").passed, false);
});

test("error code lookup: 0x12B2 returns the 0x**B2 entry", () => {
  assert.equal(lookupU2Code("0x12B2")?.code, "0x**B2");
  assert.equal(lookupU2Code("40b2")?.code, "0x40B2");
  assert.equal(lookupU2Code("0x1282")?.code, "0x**82");
  assert.equal(lookupU2Code("0x1285")?.code, "0x**8*");
});

test("ABN checksum, cartridge wording and console status", () => {
  assert.equal(isValidAbn("70 604 909 711"), true);
  assert.equal(isValidAbn("70 604 909 712"), false);
  assert.equal(cartridgeCopyIsSafe(WORDING.cartridgeWarranty), true);
  assert.equal(cartridgeCopyIsSafe("Cartridges carry a 12 month warranty"), false);
  assert.equal(deriveStatus({ reachable: true, checkedAt: "", inkAlarms: [6, 0], source: "phone" }), "alarm");
  assert.equal(deriveStatus({ reachable: true, checkedAt: "", inkAlarms: [1, 0], printingStations: 1, source: "phone" }), "printing");
  assert.equal(shouldRaiseRunningLow(null, { reachable: true, checkedAt: "", inkAlarms: [1, 0], source: "gateway" }), true);
  assert.equal(firmwareNewer("01.003.00.077", "01.002.00.050"), true);
  assert.equal(firmwareNewer("01.003.00.077", "01.003.00.077"), false);
});

test("permissions: operators can't start/stop by default; staff see status only with the customer's OK", () => {
  const op = { role: "operator" as const, approved: true, businessId: "b", settings: DEFAULT_SETTINGS.operator };
  assert.equal(can(op, "console_view"), true);
  assert.equal(can(op, "console_control"), false);
  assert.equal(can({ ...op, settings: { ...op.settings, canControlPrinters: true } }, "console_control"), true);
  assert.equal(can(op, "see_prices"), false);
  const staff = { role: "staff" as const, approved: true, businessId: null, settings: DEFAULT_SETTINGS.staff };
  assert.equal(can(staff, "console_view"), false);
  assert.equal(can({ ...staff, businessSharesPrinterStatus: true }, "console_view"), true);
});
