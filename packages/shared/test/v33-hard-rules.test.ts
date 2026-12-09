/**
 * App Plan v3.3 — brief section 15: one test (or more) per hard rule H1–H10, plus the engine behaviour they rely on.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allowedDocTags,
  assertConsumablesRule,
  assertNoPriceLeak,
  autoCheckUpload,
  canMoveReferral,
  canReadDoc,
  canSeeLeadOffer,
  checkQualification,
  clawbackEntries,
  commissionAvailable,
  CONDITIONS_VERSION,
  DEFAULT_V33_SETTINGS as S,
  defaultV33Rules,
  demoKitState,
  effectivePartnerRate,
  expiryEntries,
  hardwareCommissionRate,
  initialLedgerStatus,
  isForbiddenEvent,
  isIndexable,
  isRewardEvent,
  maxSpendablePoints,
  mayContactReferred,
  mentionsRestrictedCompany,
  parseBulkTagCsv,
  partnerRateStatus,
  planRedemption,
  pointsForPaidInvoice,
  pointsFromSpec,
  pointsSpendableOn,
  promisesIncome,
  protectionEvidenceValid,
  protectionState,
  REWARD_EVENTS,
  resolveV33Settings,
  rewardRecipient,
  routeUpload,
  ruleMatches,
  sellerLevel,
  stageAfterTypeChange,
  takedownOverdue,
  termsOutstanding,
  validateRule,
  validateUploadDecision,
  validateV33Settings,
  voucherDiscount,
  walletBalance,
  withinLimits,
  type LedgerEntry,
  type RedeemLine,
  type RewardRule,
  type WalletVoucher,
} from "../src/index";

const NOW = new Date("2026-12-09T00:00:00Z");
const FUTURE = "2027-06-01T00:00:00Z";
const cart = (unitCents: number, qty = 1): RedeemLine => ({ productId: `c${unitCents}`, name: "Cartridge", kind: "consumable", unitCents, qty, isCartridge: true });
const printer = (unitCents: number): RedeemLine => ({ productId: `p${unitCents}`, name: "SPH printer", kind: "printer", unitCents, qty: 1 });
const v = (o: Partial<WalletVoucher>): WalletVoucher => ({ id: "v1", code: "R-1042", source: "referral", scopes: ["printers"], expiresAt: FUTURE, ...o });

// ---------------------------------------------------------------------------
// H1 Consumables
// ---------------------------------------------------------------------------

test("H1: a consumables voucher on any event other than video or referral is rejected", () => {
  const errs = validateRule(
    { name: "Ink deal", event: "invoice_paid", conditions: { version: CONDITIONS_VERSION }, reward: { give: { type: "voucher", scopes: ["consumables"], percent: 0.1, maxCartridges: 3, singleUse: true } }, limits: {}, stackingGroup: "consumables" },
    S,
  );
  assert.ok(errs.some((e) => /H1/.test(e)));
});

test("H1: consumables voucher above 10% or above 3 cartridges, or outside the consumables group, is rejected", () => {
  const base = { name: "Video", event: "video_approved" as const, conditions: { version: CONDITIONS_VERSION }, limits: {} };
  assert.ok(validateRule({ ...base, reward: { give: { type: "voucher", scopes: ["consumables"], percent: 0.15, maxCartridges: 3, singleUse: true } }, stackingGroup: "consumables" }, S).some((e) => /10%/.test(e)));
  assert.ok(validateRule({ ...base, reward: { give: { type: "voucher", scopes: ["consumables"], percent: 0.1, maxCartridges: 5, singleUse: true } }, stackingGroup: "consumables" }, S).some((e) => /3 cartridges/.test(e)));
  assert.ok(validateRule({ ...base, reward: { give: { type: "voucher", scopes: ["consumables"], percent: 0.1, maxCartridges: 3, singleUse: true } }, stackingGroup: null }, S).some((e) => /stacking group/.test(e)));
  assert.ok(validateRule({ ...base, reward: { give: { type: "voucher", scopes: ["consumables", "printers"], percent: 0.1, maxCartridges: 3, singleUse: true } }, stackingGroup: "consumables" }, S).some((e) => /can't cover other products/.test(e)));
  assert.deepEqual(validateRule({ ...base, reward: { give: { type: "voucher", scopes: ["consumables"], percent: 0.1, maxCartridges: 3, validMonths: 3, singleUse: true } }, stackingGroup: "consumables" }, S), []);
});

test("H1: admin can't raise the consumables cap above 10% / 3 cartridges", () => {
  assert.ok(validateV33Settings({ ...S, consumablesRewardMaxPercent: 0.2 }).some((e) => /H1/.test(e)));
  assert.ok(validateV33Settings({ ...S, consumablesRewardMaxCartridges: 4 }).some((e) => /H1/.test(e)));
});

test("H1: consumables voucher discounts at most 10% of the 3 dearest cartridges", () => {
  const lines = [cart(10000, 5), printer(500000)];
  const d = voucherDiscount(v({ scopes: ["consumables"], percent: 0.5, maxCartridges: 10 }), lines, S, NOW);
  assert.equal(d.cents, 3000); // clamped to 10% × 3 × $100
});

test("H1: only one consumables reward per order — the highest applies; Partner Rate and voucher don't stack", () => {
  const lines = [cart(10000, 10)];
  const plan = planRedemption({ lines, vouchers: [v({ id: "cv", scopes: ["consumables"], percent: 0.1, maxCartridges: 3 })], partnerRate: 0.1, availablePoints: 0, canPurchase: true }, S, NOW);
  assert.equal(plan.applied.length, 1);
  assert.equal(plan.applied[0]!.rewardId, "partner_rate"); // 10% of $1,000 beats 10% of $300
  assert.throws(() => assertConsumablesRule(plan.candidates, lines, 0, S), /one consumables reward/);
});

test("H1: points can't be spent on consumables", () => {
  assert.equal(pointsSpendableOn("consumables"), false);
  assert.equal(pointsSpendableOn("cash"), false);
  assert.equal(pointsSpendableOn("printers"), true);
  assert.equal(maxSpendablePoints({ availablePoints: 10_000, nonConsumablesSubtotalCents: 0, canPurchase: true }, S).maxPoints, 0);
  const plan = planRedemption({ lines: [cart(10000, 10)], vouchers: [], partnerRate: 0, availablePoints: 50_000, canPurchase: true }, S, NOW);
  assert.equal(plan.maxPoints, 0);
  assert.throws(() => assertConsumablesRule([], [cart(100)], 1, S), /Points can't be spent/);
});

test("H1: the Partner Rate can only come from a referral and must sit in the consumables group", () => {
  const errs = validateRule({ name: "PR", event: "invoice_paid", conditions: { version: CONDITIONS_VERSION }, reward: { give: { type: "partner_rate", percent: 0.1 } }, limits: {}, stackingGroup: null }, S);
  assert.ok(errs.some((e) => /Partner Rate is only/.test(e)));
  assert.ok(errs.some((e) => /stacking group/.test(e)));
});

// ---------------------------------------------------------------------------
// H2 Prices
// ---------------------------------------------------------------------------

test("H2: reward and referral payloads shown outside a protected quote carry no price fields", () => {
  const wallet = walletBalance([], S, NOW);
  assert.doesNotThrow(() => assertNoPriceLeak({ wallet, referrals: [{ stage: "qualified", reward: "15% off your next non-consumables order" }] }));
  assert.throws(() => assertNoPriceLeak({ offer: { name: "Spring", unitCents: 129900 } }));
});

test("H2: seller recruitment copy states the rate but never promises an income amount", () => {
  assert.equal(promisesIncome("Earn 30% commission on every printer sold"), false);
  assert.equal(promisesIncome("Make $5,000 a month selling printers"), true);
  assert.equal(promisesIncome("Earn up to $2k per week"), true);
});

// ---------------------------------------------------------------------------
// H3 Reviews
// ---------------------------------------------------------------------------

test("H3: no review or rating event exists, and a rule on one is refused", () => {
  for (const e of REWARD_EVENTS) assert.equal(isForbiddenEvent(e), false, e);
  for (const bad of ["google_review", "star_rating", "review_left", "app_store_rating", "5_stars"]) {
    assert.equal(isRewardEvent(bad), false, bad);
    assert.equal(isForbiddenEvent(bad), true, bad);
    const errs = validateRule({ name: "x", event: bad as never, conditions: { version: CONDITIONS_VERSION }, reward: { give: { type: "points", points: 10 } }, limits: {}, stackingGroup: null }, S);
    assert.ok(errs.some((m) => /H3/.test(m)), bad);
  }
  const rule = { id: "r", name: "x", event: "google_review" as never, conditions: { version: CONDITIONS_VERSION }, reward: { give: { type: "points" as const, points: 1 } }, limits: {}, stackingGroup: null, status: "live" as const };
  assert.equal(ruleMatches(rule, { event: "google_review" as never, accountId: "a", audience: "approved_customer" }, NOW), false);
});

// ---------------------------------------------------------------------------
// H4 IJP / EF separation
// ---------------------------------------------------------------------------

test("H4: public, customer and seller access only reads IJP documents; EF is staff-only", () => {
  for (const lvl of ["public", "customer", "seller"] as const) {
    assert.deepEqual(allowedDocTags(lvl).companies, ["IJP"]);
    assert.equal(canReadDoc(lvl, { audience: "public", company: "EF", status: "approved" }), false);
  }
  assert.equal(canReadDoc("staff", { audience: "staff", company: "EF", status: "approved" }), true);
  assert.equal(canReadDoc("customer", { audience: "agent", company: "IJP", status: "approved" }), false);
  assert.equal(canReadDoc("seller", { audience: "agent", company: "IJP", status: "approved" }), true);
  assert.equal(canReadDoc("customer", { audience: "customer", company: "IJP", status: "draft" }), false);
});

test("H4: bulk upload refuses EF documents with a non-staff audience", () => {
  const { rows, errors } = parseBulkTagCsv("file,title,company,audience,model,doc_type,status\nef.pdf,EF proc,EF,customer,,procedure,approved\nsph.pdf,\"SPH manual, v2\",IJP,customer,SPH|X1,manual,approved\n");
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0]!.model, ["SPH", "X1"]);
  assert.equal(rows[0]!.title, "SPH manual, v2");
  assert.ok(errors[0]!.includes("H4"));
});

test("H4: customer-facing text mentioning Ernest Fleming is caught", () => {
  assert.equal(mentionsRestrictedCompany("Made by Ernest Fleming"), "Ernest Fleming");
  assert.equal(mentionsRestrictedCompany("Sold by INKJETPRINT"), null);
  assert.equal(mentionsRestrictedCompany("Built by Acme Fabrication", ["Acme Fabrication"]), "Acme Fabrication");
});

test("H4/10.5: price lists and drafts are never indexed", () => {
  assert.equal(isIndexable({ status: "approved", docType: "price_list", containsPrices: true }), false);
  assert.equal(isIndexable({ status: "approved", docType: "manual", containsPrices: true }), false);
  assert.equal(isIndexable({ status: "draft", docType: "manual", containsPrices: false }), false);
  assert.equal(isIndexable({ status: "approved", docType: "manual", containsPrices: false }), true);
});

// ---------------------------------------------------------------------------
// H5 Rewards to businesses
// ---------------------------------------------------------------------------

test("H5: rewards go to the business account, never an individual", () => {
  assert.deepEqual(rewardRecipient({ businessId: "biz-1", userId: "user-9" }), { accountId: "biz-1" });
  assert.throws(() => rewardRecipient({ businessId: null, userId: "user-9" }), /business account/);
});

// ---------------------------------------------------------------------------
// H6 Contact consent
// ---------------------------------------------------------------------------

test("H6: never contact a referred business without consent or a sign-up through the referrer's link", () => {
  assert.equal(mayContactReferred({ contactConsent: false, signedUpViaReferrerLink: false }), false);
  assert.equal(mayContactReferred({ contactConsent: true, signedUpViaReferrerLink: false }), true);
  assert.equal(mayContactReferred({ contactConsent: false, signedUpViaReferrerLink: true }), true);
});

// ---------------------------------------------------------------------------
// H7 Human control
// ---------------------------------------------------------------------------

test("H7: the AI never rejects; auto-approval is off by default and only for clear, confident, points-only video rewards", () => {
  const clear = { result: "clear" as const, confidence: 0.99, flags: [] };
  const ok = { passed: true, problems: [] };
  assert.equal(routeUpload({ purpose: "video_reward", rewardIsPointsOnly: true, autoCheck: ok, ai: clear }, S), "human_review"); // default off
  const on = { ...S, aiAutoApprove: true };
  assert.equal(routeUpload({ purpose: "video_reward", rewardIsPointsOnly: true, autoCheck: ok, ai: clear }, on), "auto_approve");
  assert.equal(routeUpload({ purpose: "video_reward", rewardIsPointsOnly: false, autoCheck: ok, ai: clear }, on), "human_review");
  assert.equal(routeUpload({ purpose: "video_reward", rewardIsPointsOnly: true, autoCheck: ok, ai: { ...clear, flags: ["prices_shown"] } }, on), "human_review");
  assert.equal(routeUpload({ purpose: "video_reward", rewardIsPointsOnly: true, autoCheck: ok, ai: { ...clear, confidence: 0.5 } }, on), "human_review");
  for (const p of ["seller_milestone", "edc", "demo_kit", "commission", "listing"] as const) assert.equal(routeUpload({ purpose: p, rewardIsPointsOnly: true, autoCheck: ok, ai: clear }, on), "human_review", p);
  assert.match(validateUploadDecision("rejected", { kind: "ai" }, "bad", "video_reward") ?? "", /never rejects/);
  assert.match(validateUploadDecision("approved", { kind: "ai" }, null, "seller_milestone") ?? "", /Only a person/);
  assert.match(validateUploadDecision("rejected", { kind: "staff", userId: "u" }, "", "video_reward") ?? "", /reason/);
  assert.equal(validateUploadDecision("rejected", { kind: "staff", userId: "u" }, "Prices visible", "video_reward"), null);
});

test("H7: the EDC code is never automatic and an AI-verified milestone doesn't count", () => {
  const rows = ([1, 2, 3] as const).map((step) => ({ step, doneAt: "2026-11-01", verifiedBy: "staff-1" }));
  assert.deepEqual(sellerLevel(rows, 3, null), { level: "gold", readyForEdc: true, done: 6 });
  assert.equal(sellerLevel(rows, 3, "ai").level, "gold");
  assert.equal(sellerLevel(rows, 3, "staff-robin").level, "diamond");
  assert.equal(sellerLevel([{ step: 1, doneAt: "2026-11-01", verifiedBy: "ai" }], 0, null).done, 0);
});

// ---------------------------------------------------------------------------
// H8 Settings
// ---------------------------------------------------------------------------

test("H8: every v3.3 starting value is an admin setting and seeded rules read from settings", () => {
  const custom = resolveV33Settings({ printerRegistrationPoints: 750, partnerRatePercent: 0.12, levelNames: { none: "Seller", gold: "Gold Star", diamond: "Diamond" } });
  const rules = defaultV33Rules(custom);
  const reg = rules.find((r) => r.key === "points_printer_registered")!;
  assert.deepEqual(reg.reward, { give: { type: "points", points: 750 } });
  const pr = rules.find((r) => r.key === "referral_agent_first_sale")!;
  assert.deepEqual(pr.reward, { give: { type: "partner_rate", percent: 0.12 } });
  assert.equal(custom.levelNames.gold, "Gold Star");
  assert.equal(custom.pointValueCents, 2);
  // Seeded rules pass their own validation.
  for (const r of defaultV33Rules(S)) assert.deepEqual(validateRule(r, S), [], r.key ?? r.name);
  assert.deepEqual(validateV33Settings(S), []);
  assert.ok(validateV33Settings({ ...S, sellerCommissionRate: 0.25 }).length > 0, "commission never below 30%");
});

// ---------------------------------------------------------------------------
// H9 Ledger
// ---------------------------------------------------------------------------

const earn = (id: string, points: number, createdAt: string, expiresAt: string, extra: Partial<LedgerEntry> = {}): LedgerEntry => ({ id, points, status: "available", sourceEvent: "invoice_paid", sourceRef: `inv-${id}`, createdAt, expiresAt, ...extra });

test("H9: balance is the sum of the ledger; clawback writes reversing rows", () => {
  const entries: LedgerEntry[] = [earn("a", 1000, "2026-01-01", "2028-01-01"), earn("b", 500, "2026-02-01", "2028-02-01")];
  assert.equal(walletBalance(entries, S, NOW).availablePoints, 1500);
  assert.equal(walletBalance(entries, S, NOW).valueCents, 3000);
  const back = clawbackEntries(entries, "inv-a", "Invoice credited", NOW);
  assert.equal(back.length, 1);
  assert.equal(back[0]!.points, -1000);
  const after = [...entries, { ...back[0]!, id: "c" }];
  assert.equal(walletBalance(after, S, NOW).availablePoints, 500);
  assert.equal(clawbackEntries(after, "inv-a", "again", NOW).length, 0, "clawback is idempotent");
});

test("H9: expiry is FIFO — only the unspent part of the oldest points expires", () => {
  const entries: LedgerEntry[] = [
    earn("old", 1000, "2024-11-01", "2026-11-01"),
    { id: "spend", points: -800, status: "used", sourceEvent: "redeem", createdAt: "2025-06-01" },
    earn("new", 500, "2026-06-01", "2028-06-01"),
  ];
  const x = expiryEntries(entries, NOW);
  assert.deepEqual(x.map((e) => e.points), [-200]);
  assert.equal(walletBalance(entries, S, NOW).availablePoints, 500, "virtual expiry before the job runs");
  assert.equal(walletBalance([...entries, { ...x[0]!, id: "exp" }], S, NOW).availablePoints, 500, "same after the job runs");
});

// ---------------------------------------------------------------------------
// H10 Paid first
// ---------------------------------------------------------------------------

test("H10: invoice-linked rewards stay pending until the invoice is paid; commission only from paid end-customer sales", () => {
  assert.equal(initialLedgerStatus(true, false), "pending");
  assert.equal(initialLedgerStatus(true, true), "available");
  assert.equal(initialLedgerStatus(false, false), "available");
  const pendingOnly = walletBalance([earn("p", 900, "2026-12-01", "2028-12-01", { status: "pending" })], S, NOW);
  assert.equal(pendingOnly.availablePoints, 0);
  assert.equal(pendingOnly.pendingPoints, 900);
  assert.equal(commissionAvailable({ invoicePaid: false, source: "end_customer_sale" }), false);
  assert.equal(commissionAvailable({ invoicePaid: true, source: "seller_signup" }), false);
  assert.equal(commissionAvailable({ invoicePaid: true, source: "end_customer_sale" }), true);
});

// ---------------------------------------------------------------------------
// Engine behaviour
// ---------------------------------------------------------------------------

test("points: 1 per $1 ex GST; referral conversion points capped at $1,000 worth", () => {
  assert.equal(pointsForPaidInvoice(123_456, S), 1234);
  assert.equal(pointsFromSpec({ type: "points", percentOfAmount: 0.05, maxValueCents: 100_000 }, 4_000_000, S), 50_000); // 5% of $40k = $2k → capped $1k → 50,000 pts
  assert.equal(pointsFromSpec({ type: "points", percentOfAmount: 0.02 }, 1_000_000, S), 10_000);
});

test("rule matching: stage, type, agent first sale vs every sale within 24 months, postcode ranges, schedule", () => {
  const rules = defaultV33Rules(S).map((r, i) => ({ ...r, id: String(i) })) as RewardRule[];
  const byKey = (k: string) => rules.find((r) => r.key === k)!;
  const ctx = { event: "referral_stage" as const, accountId: "a", audience: "approved_customer" as const };
  assert.equal(ruleMatches(byKey("referral_first_paid_order"), { ...ctx, referralStage: "first_paid_order", referralType: "C" }, NOW), false);
  assert.equal(ruleMatches(byKey("referral_first_paid_order"), { ...ctx, referralStage: "first_paid_order", referralType: "B" }, NOW), true);
  assert.equal(ruleMatches(byKey("referral_agent_first_sale"), { ...ctx, referralStage: "agent_paid_sale", referralType: "C", agentSaleIndex: 2, monthsSinceFirstAgentSale: 1 }, NOW), false);
  assert.equal(ruleMatches(byKey("referral_agent_sale_points"), { ...ctx, referralStage: "agent_paid_sale", referralType: "C", agentSaleIndex: 2, monthsSinceFirstAgentSale: 23 }, NOW), true);
  assert.equal(ruleMatches(byKey("referral_agent_sale_points"), { ...ctx, referralStage: "agent_paid_sale", referralType: "C", agentSaleIndex: 9, monthsSinceFirstAgentSale: 24 }, NOW), false);
  const nsw: RewardRule = { ...byKey("points_paid_invoice"), conditions: { version: 1, who: { postcodes: ["2000-2999"] } }, endsAt: "2026-12-31T00:00:00Z" };
  assert.equal(ruleMatches(nsw, { event: "invoice_paid", accountId: "a", audience: "approved_customer", postcode: "2066" }, NOW), true);
  assert.equal(ruleMatches(nsw, { event: "invoice_paid", accountId: "a", audience: "approved_customer", postcode: "3000" }, NOW), false);
  assert.equal(ruleMatches({ ...nsw, status: "paused" }, { event: "invoice_paid", accountId: "a", audience: "approved_customer", postcode: "2066" }, NOW), false);
  assert.equal(ruleMatches(nsw, { event: "invoice_paid", accountId: "a", audience: "approved_customer", postcode: "2066" }, new Date("2027-01-02")), false);
});

test("limits: 5 qualified referral rewards per season, once per printer, budget", () => {
  const zero = { accountThisSeason: 0, accountEver: 0, total: 0, totalSpentCents: 0, sameTarget: 0 };
  assert.deepEqual(withinLimits({ perAccountPerSeason: 5 }, { ...zero, accountThisSeason: 4 }), { ok: true });
  assert.equal(withinLimits({ perAccountPerSeason: 5 }, { ...zero, accountThisSeason: 5 }).ok, false);
  assert.equal(withinLimits({ oncePer: "printer" }, { ...zero, sameTarget: 1 }).ok, false);
  assert.equal(withinLimits({ totalBudgetCents: 10_000 }, { ...zero, totalSpentCents: 9_000 }, 2_000).ok, false);
  assert.equal(withinLimits({ firstTimeOnly: true }, { ...zero, accountEver: 1 }).ok, false);
});

test("referral state machine: A/B and C paths, reject, type change", () => {
  assert.equal(canMoveReferral("A", "submitted", "qualified"), true);
  assert.equal(canMoveReferral("A", "submitted", "quote_sent"), false, "can't skip qualified");
  assert.equal(canMoveReferral("C", "qualified", "agent_approved"), true);
  assert.equal(canMoveReferral("C", "qualified", "quote_sent"), false);
  assert.equal(canMoveReferral("B", "quote_sent", "rejected"), true);
  assert.equal(canMoveReferral("B", "first_paid_order", "rejected"), false);
  assert.equal(stageAfterTypeChange("C", "quote_sent"), "qualified");
  assert.equal(stageAfterTypeChange("B", "qualified"), "qualified");
});

test("qualification: self-referral, existing customer, first referrer wins, coding suppliers, agent routing", () => {
  const base = { referred: { abn: "51 824 753 556", emailDomain: "acme.com.au" }, referrer: { abn: "11 111 111 111", emailDomain: "mine.com.au" }, abnValid: true, existingMatch: null, earlierReferral: null };
  assert.equal(checkQualification(base).canQualify, true);
  assert.equal(checkQualification({ ...base, referred: { ...base.referred, abn: "11111111111" } }).canQualify, false);
  assert.equal(checkQualification({ ...base, referred: { abn: null, emailDomain: "mine.com.au" } }).canQualify, false);
  assert.equal(checkQualification({ ...base, referred: { abn: null, emailDomain: "gmail.com" }, referrer: { abn: null, emailDomain: "gmail.com" } }).canQualify, true, "free mail isn't a match");
  assert.equal(checkQualification({ ...base, existingMatch: { kind: "customer", name: "Acme" } }).canQualify, false);
  assert.equal(checkQualification({ ...base, earlierReferral: { id: "r0", at: "2026-11-01T00:00:00Z" } }).canQualify, false);
  assert.equal(checkQualification({ ...base, referred: { ...base.referred, isCodingOrMarkingSupplier: true } }).canQualify, false);
  assert.equal(checkQualification({ ...base, protectedByAgentId: "agent-7" }).routeToAgentId, "agent-7");
});

test("Partner Rate: active within 12 months of the agent's last paid sale, paused after, one per account", () => {
  assert.equal(partnerRateStatus({ agentLastPaidSaleAt: "2026-06-01", accountClosed: false }, S, NOW), "active");
  assert.equal(partnerRateStatus({ agentLastPaidSaleAt: "2025-11-01", accountClosed: false }, S, NOW), "paused");
  assert.equal(partnerRateStatus({ agentLastPaidSaleAt: "2026-06-01", accountClosed: true }, S, NOW), "ended");
  assert.equal(effectivePartnerRate([{ rate: 0.1, status: "active" }, { rate: 0.12, status: "active" }, { rate: 0.2, status: "paused" }]), 0.12);
});

test("redemption: best voucher preselected, 15% non-consumables capped at $500, one printer only", () => {
  const lines = [printer(800_000), printer(300_000), cart(10000, 2)];
  const q = v({ id: "q", scopes: ["printers", "machines", "spares_accessories", "service_training"], percent: 0.15, maxDiscountCents: 50_000 });
  assert.equal(voucherDiscount(q, lines, S, NOW).cents, 50_000);
  const one = v({ id: "one", scopes: ["printers"], percent: 0.25, maxItems: 1 });
  assert.equal(voucherDiscount(one, lines, S, NOW).cents, 200_000);
  const plan = planRedemption({ lines, vouchers: [q, one], partnerRate: 0, availablePoints: 1_000_000, canPurchase: true }, S, NOW);
  assert.equal(plan.applied.length, 1);
  assert.equal(plan.applied[0]!.rewardId, "one");
  assert.equal(plan.applied[0]!.description, "Referral voucher R-1042");
  assert.equal(plan.maxPoints, (1_100_000 - 200_000) / 2);
  assert.equal(planRedemption({ lines, vouchers: [], partnerRate: 0, availablePoints: 100, canPurchase: false }, S, NOW).maxPoints, 0, "only purchasers spend");
  assert.equal(voucherDiscount(v({ expiresAt: "2026-01-01" }), lines, S, NOW).cents, 0);
});

test("uploads: automatic checks for type, size, duplicates and dead links", () => {
  const known = { knownHashes: new Set(["abc"]), knownLinks: new Set(["https://tiktok.com/@ijp/video/1"]) };
  assert.equal(autoCheckUpload({ type: "video", mime: "video/mp4", sizeBytes: 10_000, sha256: "new", ...known }, S).passed, true);
  assert.equal(autoCheckUpload({ type: "video", mime: "application/pdf", sizeBytes: 10_000, ...known }, S).passed, false);
  assert.equal(autoCheckUpload({ type: "video", mime: "video/mp4", sizeBytes: S.uploadMaxBytes + 1, ...known }, S).passed, false);
  assert.equal(autoCheckUpload({ type: "photo", mime: "image/jpeg", sizeBytes: 10, sha256: "abc", ...known }, S).passed, false);
  assert.equal(autoCheckUpload({ type: "post_link", link: "https://www.tiktok.com/@ijp/video/1?utm_source=x", ...known }, S).passed, false);
  assert.equal(autoCheckUpload({ type: "post_link", link: "https://facebook.com/post/2", linkStatus: 404, ...known }, S).passed, false);
  assert.equal(autoCheckUpload({ type: "post_link", link: "https://facebook.com/post/2", linkStatus: 200, ...known }, S).passed, true);
});

test("terms: new version forces re-acceptance; unpublished sets are skipped", () => {
  const out = termsOutstanding(["app_terms_privacy", "rewards_referrals", "uploads"], { app_terms_privacy: "2", rewards_referrals: "1" }, [{ set: "app_terms_privacy", version: "1" }, { set: "rewards_referrals", version: "1" }]);
  assert.deepEqual(out, [{ set: "app_terms_privacy", version: "2", reaccept: true }]);
});

test("sellers: commission 30% + 2% website bonus, lead offer head start, protection, takedown, demo kit", () => {
  assert.equal(hardwareCommissionRate({ baseRate: 0.3, websiteLive: true }, S), 0.32);
  assert.equal(hardwareCommissionRate({ baseRate: 0.2, websiteLive: false }, S), 0.3, "never below the minimum");
  const offered = new Date("2026-12-08T00:00:00Z");
  assert.equal(canSeeLeadOffer("diamond", offered, new Date("2026-12-08T01:00:00Z"), S), true);
  assert.equal(canSeeLeadOffer("gold", offered, new Date("2026-12-08T23:00:00Z"), S), false);
  assert.equal(canSeeLeadOffer("gold", offered, new Date("2026-12-09T00:00:00Z"), S), true);
  assert.equal(canSeeLeadOffer("none", offered, NOW, S), false);
  assert.equal(protectionEvidenceValid({ viaTrackedLink: false, contactAt: new Date("2026-12-01T00:00:00Z"), pinLoggedAt: new Date("2026-12-03T01:00:00Z"), hasBusinessName: true, hasAbn: true }, S), false);
  assert.equal(protectionEvidenceValid({ viaTrackedLink: false, contactAt: new Date("2026-12-01T00:00:00Z"), pinLoggedAt: new Date("2026-12-02T23:00:00Z"), hasBusinessName: true, hasAbn: true }, S), true);
  assert.equal(protectionState({ kind: "enquiry", lastActivityAt: new Date("2026-09-20T00:00:00Z") }, S, NOW).status, "remind");
  assert.equal(protectionState({ kind: "campaign", lastActivityAt: new Date("2026-10-01T00:00:00Z") }, S, NOW).status, "lapsed");
  assert.equal(takedownOverdue(new Date("2026-12-06T00:00:00Z"), null, S, NOW), true);
  assert.equal(demoKitState({ paidPrinterSales: 10, lastActivityAt: new Date("2025-01-01") }, S, NOW), "owned");
  assert.equal(demoKitState({ paidPrinterSales: 2, lastActivityAt: new Date("2026-08-01") }, S, NOW), "return_due");
});

test("uploads: the link check only targets public https hostnames (SSRF guard)", async () => {
  const { isSafePublicUrl } = await import("../src/index");
  assert.equal(isSafePublicUrl("https://www.tiktok.com/@ijp/video/1"), true);
  for (const bad of ["http://facebook.com/x", "https://127.0.0.1/", "https://localhost/x", "https://[::1]/", "https://user:pw@site.com/", "https://site.com:8080/", "https://printer.local/", "https://metadata.internal/", "ftp://x.com"]) {
    assert.equal(isSafePublicUrl(bad), false, bad);
  }
});
