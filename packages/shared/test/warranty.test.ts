import { test } from "node:test";
import assert from "node:assert/strict";
import { warrantyFamily, warrantyFor } from "../src/warranty";

const d = (s: string) => new Date(`${s}T00:00:00`);

test("families", () => {
  assert.equal(warrantyFamily("SPH"), "nexgen");
  assert.equal(warrantyFamily("X1_LITE"), "nexgen");
  assert.equal(warrantyFamily("A1"), "nexgen");
  assert.equal(warrantyFamily("U2_PROS"), "legacy");
  assert.equal(warrantyFamily(null, "ANSER U2 Smart"), "legacy");
  assert.equal(warrantyFamily(null, "IJP-MTI VD-300 Vacuum Pouch Denester"), "other");
});

test("NexGen gets 7 years from the start date", () => {
  const o = warrantyFor({ family: "nexgen", standardYears: null, startDate: d("2026-11-01"), asOf: d("2026-11-09"), extensionAlreadyGiven: false });
  assert.equal(o.kind, "standard");
  if (o.kind === "standard") {
    assert.equal(o.years, 7);
    assert.equal(o.endDate.getFullYear(), 2033);
  }
});

test("out-of-warranty U2 gets 12 months from approval, once", () => {
  const o = warrantyFor({ family: "legacy", standardYears: 2, startDate: d("2019-03-10"), asOf: d("2026-11-09"), extensionAlreadyGiven: false });
  assert.equal(o.kind, "app_extension");
  if (o.kind === "app_extension") {
    assert.equal(o.endDate.toDateString(), d("2027-11-09").toDateString());
    assert.equal(o.standardEndedOn?.getFullYear(), 2021);
  }
  const again = warrantyFor({ family: "legacy", standardYears: 2, startDate: d("2019-03-10"), asOf: d("2028-01-01"), extensionAlreadyGiven: true });
  assert.equal(again.kind, "expired");
});

test("U2 still in its standard warranty keeps it (no extension yet)", () => {
  const o = warrantyFor({ family: "legacy", standardYears: 2, startDate: d("2026-01-15"), asOf: d("2026-11-09"), extensionAlreadyGiven: false });
  assert.equal(o.kind, "standard");
});

test("U2 with no standard years set goes to staff to decide", () => {
  assert.equal(warrantyFor({ family: "legacy", standardYears: null, startDate: d("2018-01-01"), asOf: d("2026-11-09"), extensionAlreadyGiven: false }).kind, "needs_review");
});

test("machines with no warranty set go to staff, never the printer extension", () => {
  assert.equal(warrantyFor({ family: "other", standardYears: null, startDate: d("2026-01-01"), asOf: d("2026-11-09"), extensionAlreadyGiven: false }).kind, "needs_review");
  assert.equal(warrantyFor({ family: "other", standardYears: 1, startDate: d("2020-01-01"), asOf: d("2026-11-09"), extensionAlreadyGiven: false }).kind, "needs_review");
});

test("month-end dates don't roll over", () => {
  const o = warrantyFor({ family: "legacy", standardYears: 1, startDate: d("2020-01-31"), asOf: d("2027-01-31"), extensionAlreadyGiven: false });
  assert.equal(o.kind, "app_extension");
  if (o.kind === "app_extension") assert.equal(o.endDate.toDateString(), d("2028-01-31").toDateString());
});
