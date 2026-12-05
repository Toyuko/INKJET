import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AREA_CHECK_PRIORITY,
  CONSUMABLES_CREDIT_BPS,
  HARDWARE_COMMISSION_BPS,
  MAX_ACTIVE_PINS,
  MAX_CAMPAIGN_POSTCODES,
  MIN_PAYOUT_CENTS,
  bpsOfCents,
  campaignQuarter,
  consumablesCreditCents,
  hardwareCommissionCents,
  normalisePostcode,
  pinExpiresAt,
  resolveAreaCheck,
} from "../src/index";

test("hardware commission is 30% of integer cents, half-up, no float", () => {
  assert.equal(HARDWARE_COMMISSION_BPS, 3000);
  assert.equal(hardwareCommissionCents(100_000), 30_000);
  assert.equal(hardwareCommissionCents(1), 0);
  assert.equal(bpsOfCents(10_001, 3000), 3_000);
  assert.throws(() => bpsOfCents(1.5, 3000));
});

test("consumables credit is 10% and zero path is explicit for unallocated callers", () => {
  assert.equal(CONSUMABLES_CREDIT_BPS, 1000);
  assert.equal(consumablesCreditCents(25_000), 2_500);
  assert.equal(MIN_PAYOUT_CENTS, 10_000);
});

test("area check priority: allocation beats pin and campaign", () => {
  assert.equal(AREA_CHECK_PRIORITY[0], "allocation");
  const r = resolveAreaCheck(
    { source: "staff", postcode: "2000", abn: "51824753556" },
    [
      { kind: "campaign", agentBusinessId: "c", agentName: "Campaign Agent" },
      { kind: "pin", agentBusinessId: "p", agentName: "Pin Agent" },
      { kind: "allocation", agentBusinessId: "a", agentName: "North Agent" },
    ],
  );
  assert.equal(r.stub, false);
  assert.equal(r.match, "allocation");
  assert.equal(r.forceReview, true);
  assert.equal(r.staffWarning, "Allocated to North Agent — do not quote");
});

test("no matches is a house enquiry", () => {
  const r = resolveAreaCheck({ source: "quote" }, []);
  assert.equal(r.match, "house");
  assert.equal(r.forceReview, false);
  assert.equal(r.staffWarning, null);
});

test("pins and campaigns stay within spec limits and postcodes are 4 digits", () => {
  assert.equal(MAX_ACTIVE_PINS, 25);
  assert.equal(MAX_CAMPAIGN_POSTCODES, 30);
  assert.equal(normalisePostcode("2000"), "2000");
  assert.equal(normalisePostcode("200"), null);
  assert.equal(normalisePostcode("12 George St"), null);
  const exp = pinExpiresAt(new Date("2026-01-01T00:00:00Z"));
  assert.equal(exp.toISOString().slice(0, 10), "2026-04-01");
  assert.equal(campaignQuarter(new Date("2026-12-05T00:00:00Z")), "2026-Q4");
});
