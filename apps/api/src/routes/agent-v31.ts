/**
 * Agent v3.1: allocations, discount requests, pins, ad campaigns, payouts, area checks.
 * Agents never see another agent's pins. Area Map is staff/admin only.
 * No bank details. No automatic money movement. No reward voucher without a qualifying sale.
 */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import {
  MAX_ACTIVE_PINS,
  MAX_CAMPAIGN_POSTCODES,
  MIN_PAYOUT_CENTS,
  campaignQuarter,
  consumablesCreditCents,
  hardwareCommissionCents,
  normalisePostcode,
  pinExpiresAt,
} from "@ijp/shared";
import { db, t } from "../db";
import { requireAdmin, requireBusiness, requireCan, requireStaff, type AppEnv } from "../lib/context";
import { countActivePins, runAreaCheck } from "../lib/area-check";
import { ownsUploadKey } from "../lib/storage";
import { audit, bad, notFound } from "../lib/util";

export const agentV31Routes = new Hono<AppEnv>();
export const adminV31Routes = new Hono<AppEnv>();

function requireAgent(a: Parameters<typeof requireBusiness>[0]) {
  requireBusiness(a);
  requireCan(a, "agent_leads");
  return a;
}

agentV31Routes.post(
  "/agents/allocations",
  zValidator("json", z.object({ businessName: z.string().min(2), abn: z.string().optional(), customerBusinessId: z.uuid().optional() })),
  async (c) => {
    const a = requireAgent(c.get("actor"));
    const b = c.req.valid("json");
    const [row] = await db
      .insert(t.agentAllocations)
      .values({
        agentBusinessId: a.businessId,
        customerBusinessId: b.customerBusinessId,
        abn: b.abn?.replace(/\s/g, "") || null,
        businessName: b.businessName,
        nominatedByUserId: a.userId,
      })
      .returning();
    await audit(a.userId, "allocation_nominate", "agent_allocation", row!.id, null, { businessName: b.businessName });
    return c.json(row, 201);
  },
);

agentV31Routes.get("/agents/allocations", async (c) => {
  const a = requireAgent(c.get("actor"));
  const rows = await db.select().from(t.agentAllocations).where(eq(t.agentAllocations.agentBusinessId, a.businessId)).orderBy(desc(t.agentAllocations.createdAt)).limit(100);
  return c.json(rows);
});

agentV31Routes.post(
  "/agents/discount-requests",
  zValidator("json", z.object({ allocationId: z.uuid(), requestedBps: z.number().int().min(1).max(5000), reason: z.string().min(2) })),
  async (c) => {
    const a = requireAgent(c.get("actor"));
    const b = c.req.valid("json");
    const [alloc] = await db.select().from(t.agentAllocations).where(and(eq(t.agentAllocations.id, b.allocationId), eq(t.agentAllocations.agentBusinessId, a.businessId), eq(t.agentAllocations.status, "approved")));
    if (!alloc) bad("Choose an approved allocation.");
    const [row] = await db
      .insert(t.consumableDiscountRequests)
      .values({
        agentBusinessId: a.businessId,
        allocationId: alloc.id,
        customerBusinessId: alloc.customerBusinessId,
        requestedBps: b.requestedBps,
        reason: b.reason,
      })
      .returning();
    await audit(a.userId, "discount_request", "consumable_discount", row!.id, null, { requestedBps: b.requestedBps });
    return c.json(row, 201);
  },
);

agentV31Routes.post("/agents/pins", zValidator("json", z.object({ postcode: z.string() })), async (c) => {
  const a = requireAgent(c.get("actor"));
  const postcode = normalisePostcode(c.req.valid("json").postcode);
  if (!postcode) bad("Enter a 4-digit postcode. Pins never store a street, name, phone or email.");
  const active = await countActivePins(a.businessId);
  if (active >= MAX_ACTIVE_PINS) bad(`You already have ${MAX_ACTIVE_PINS} active pins.`);
  const [row] = await db
    .insert(t.enquiryPins)
    .values({ agentBusinessId: a.businessId, postcode, source: "agent", expiresAt: pinExpiresAt(new Date()) })
    .returning();
  return c.json({ id: row!.id, postcode: row!.postcode, expiresAt: row!.expiresAt }, 201);
});

agentV31Routes.get("/agents/pins", async (c) => {
  const a = requireAgent(c.get("actor"));
  const rows = await db
    .select({ id: t.enquiryPins.id, postcode: t.enquiryPins.postcode, source: t.enquiryPins.source, expiresAt: t.enquiryPins.expiresAt, removedAt: t.enquiryPins.removedAt })
    .from(t.enquiryPins)
    .where(eq(t.enquiryPins.agentBusinessId, a.businessId))
    .orderBy(desc(t.enquiryPins.createdAt))
    .limit(100);
  return c.json(rows);
});

agentV31Routes.post(
  "/agents/ad-campaigns",
  zValidator("json", z.object({ title: z.string().min(2), templateCode: z.string().default("standard"), postcodes: z.array(z.string()).min(1).max(MAX_CAMPAIGN_POSTCODES), proofKeys: z.array(z.string()).default([]) })),
  async (c) => {
    const a = requireAgent(c.get("actor"));
    const b = c.req.valid("json");
    if (b.proofKeys.some((k) => !ownsUploadKey(k, a.userId))) bad("Upload the proof again.");
    const postcodes = b.postcodes.map(normalisePostcode);
    if (postcodes.some((p) => !p)) bad("Every campaign postcode must be 4 digits.");
    const unique = [...new Set(postcodes as string[])];
    if (unique.length > MAX_CAMPAIGN_POSTCODES) bad(`Maximum ${MAX_CAMPAIGN_POSTCODES} postcodes.`);
    const quarter = campaignQuarter(new Date());
    const prior = await db
      .select({ postcodes: t.agentAdCampaigns.postcodes })
      .from(t.agentAdCampaigns)
      .where(and(eq(t.agentAdCampaigns.agentBusinessId, a.businessId), eq(t.agentAdCampaigns.quarter, quarter), inArray(t.agentAdCampaigns.status, ["submitted", "approved"])));
    const used = new Set(prior.flatMap((p) => p.postcodes));
    const clash = unique.filter((p) => used.has(p));
    if (clash.length) bad(`Already used this quarter: ${clash.join(", ")}`);
    const trackedCode = `ad-${a.businessId.slice(0, 8)}-${Date.now().toString(36)}`;
    const [row] = await db
      .insert(t.agentAdCampaigns)
      .values({
        agentBusinessId: a.businessId,
        title: b.title,
        templateCode: b.templateCode,
        postcodes: unique,
        proofKeys: b.proofKeys,
        quarter,
        trackedCode,
        status: "submitted",
        rewardStatus: "none",
      })
      .returning();
    return c.json(row, 201);
  },
);

/** The agent's own ad campaigns (newest first). Reward is withheld until a qualifying paid machine sale. */
agentV31Routes.get("/agents/campaigns", async (c) => {
  const a = requireAgent(c.get("actor"));
  const rows = await db
    .select({
      id: t.agentAdCampaigns.id,
      title: t.agentAdCampaigns.title,
      status: t.agentAdCampaigns.status,
      postcodes: t.agentAdCampaigns.postcodes,
      quarter: t.agentAdCampaigns.quarter,
      rewardStatus: t.agentAdCampaigns.rewardStatus,
      rejectReason: t.agentAdCampaigns.rejectReason,
      createdAt: t.agentAdCampaigns.createdAt,
      reviewedAt: t.agentAdCampaigns.reviewedAt,
    })
    .from(t.agentAdCampaigns)
    .where(eq(t.agentAdCampaigns.agentBusinessId, a.businessId))
    .orderBy(desc(t.agentAdCampaigns.createdAt))
    .limit(100);
  return c.json(rows);
});

agentV31Routes.get("/agents/earnings", async (c) => {
  const a = requireAgent(c.get("actor"));
  const rawEntries = await db.select().from(t.commissionEntries).where(eq(t.commissionEntries.agentBusinessId, a.businessId)).orderBy(desc(t.commissionEntries.createdAt)).limit(200);
  // Never expose baseCents (customer sell price) or invoice totals to agents.
  const entries = rawEntries.map((e) => ({
    id: e.id,
    amountCents: e.amountCents,
    rate: e.rate,
    status: e.status,
    payableFrom: e.payableFrom,
    statementMonth: e.statementMonth,
    createdAt: e.createdAt,
    quoteId: e.quoteId,
    orderId: e.orderId,
  }));
  const payouts = await db.select().from(t.payoutRequests).where(eq(t.payoutRequests.agentBusinessId, a.businessId)).orderBy(desc(t.payoutRequests.createdAt)).limit(50);
  const eligible = entries.filter((e) => e.status === "payable" || e.status === "approved").reduce((s, e) => s + e.amountCents, 0);
  const reserved = payouts.filter((p) => p.status === "requested" || p.status === "approved" || p.status === "paid").reduce((s, p) => s + p.amountCents, 0);
  return c.json({
    entries,
    payouts,
    eligibleCents: eligible - reserved,
    hardwareExampleCents: hardwareCommissionCents(100_000),
    minPayoutCents: MIN_PAYOUT_CENTS,
  });
});

agentV31Routes.post("/agents/payouts", zValidator("json", z.object({ amountCents: z.number().int().positive() })), async (c) => {
  const a = requireAgent(c.get("actor"));
  const amount = c.req.valid("json").amountCents;
  if (amount < MIN_PAYOUT_CENTS) bad("Minimum payout is $100.");
  const earnings = await db.select().from(t.commissionEntries).where(eq(t.commissionEntries.agentBusinessId, a.businessId));
  const payouts = await db.select().from(t.payoutRequests).where(eq(t.payoutRequests.agentBusinessId, a.businessId));
  const eligible = earnings.filter((e) => e.status === "payable" || e.status === "approved").reduce((s, e) => s + e.amountCents, 0);
  const reserved = payouts.filter((p) => p.status !== "rejected").reduce((s, p) => s + p.amountCents, 0);
  if (amount > eligible - reserved) bad("That is more than your eligible balance.");
  const [row] = await db.insert(t.payoutRequests).values({ agentBusinessId: a.businessId, amountCents: amount }).returning();
  await audit(a.userId, "payout_request", "payout", row!.id, null, { amountCents: amount });
  return c.json(row, 201);
});

adminV31Routes.get("/allocations", async (c) => {
  requireStaff(c.get("actor"), "agents");
  const rows = await db
    .select({ a: t.agentAllocations, agent: t.businesses.name })
    .from(t.agentAllocations)
    .innerJoin(t.businesses, eq(t.businesses.id, t.agentAllocations.agentBusinessId))
    .orderBy(desc(t.agentAllocations.createdAt))
    .limit(200);
  return c.json(rows.map((r) => ({ ...r.a, agentName: r.agent, staffWarning: r.a.status === "approved" ? `Allocated to ${r.agent} — do not quote` : null })));
});

adminV31Routes.post(
  "/allocations/:id/decide",
  zValidator("json", z.object({ status: z.enum(["approved", "rejected", "ended"]), note: z.string().optional(), overrideReason: z.string().min(2).optional() })),
  async (c) => {
    const a = c.get("actor");
    requireAdmin(a);
    const b = c.req.valid("json");
    if (b.status === "ended" && !b.overrideReason) bad("Ending an allocation needs a reason.");
    const [row] = await db
      .update(t.agentAllocations)
      .set({
        status: b.status,
        reviewNote: b.note,
        overrideReason: b.overrideReason,
        reviewedByUserId: a.userId,
        reviewedAt: new Date(),
        endedAt: b.status === "ended" ? new Date() : null,
      })
      .where(eq(t.agentAllocations.id, c.req.param("id")))
      .returning();
    if (!row) notFound();
    await audit(a.userId, "allocation_decide", "agent_allocation", row.id, null, b);
    return c.json(row);
  },
);

adminV31Routes.post(
  "/discount-requests/:id/decide",
  zValidator("json", z.object({ status: z.enum(["approved", "rejected"]), note: z.string().optional(), effectiveOn: z.string().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireAdmin(a);
    const b = c.req.valid("json");
    const [before] = await db.select().from(t.consumableDiscountRequests).where(eq(t.consumableDiscountRequests.id, c.req.param("id")));
    if (!before) notFound();
    if (before.agentBusinessId && a.businessId && before.agentBusinessId === a.businessId) bad("Agents cannot approve their own discount requests.");
    const [row] = await db
      .update(t.consumableDiscountRequests)
      .set({ status: b.status, reviewNote: b.note, effectiveOn: b.effectiveOn, reviewedByUserId: a.userId, reviewedAt: new Date() })
      .where(eq(t.consumableDiscountRequests.id, before.id))
      .returning();
    await audit(a.userId, "discount_decide", "consumable_discount", before.id, null, b);
    return c.json(row);
  },
);

adminV31Routes.post(
  "/ad-campaigns/:id/decide",
  zValidator("json", z.object({ status: z.enum(["approved", "rejected"]), rejectReason: z.string().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireAdmin(a);
    const b = c.req.valid("json");
    if (b.status === "rejected" && !b.rejectReason) bad("Rejection needs a reason.");
    const [row] = await db
      .update(t.agentAdCampaigns)
      .set({
        status: b.status,
        rejectReason: b.rejectReason,
        rewardStatus: b.status === "approved" ? "withheld" : "none",
        reviewedByUserId: a.userId,
        reviewedAt: new Date(),
      })
      .where(eq(t.agentAdCampaigns.id, c.req.param("id")))
      .returning();
    if (!row) notFound();
    await audit(a.userId, "ad_campaign_decide", "agent_ad_campaign", row.id, null, { ...b, reward: "withheld until qualifying paid machine sale" });
    return c.json(row);
  },
);

adminV31Routes.post(
  "/payouts/:id/decide",
  zValidator("json", z.object({ status: z.enum(["approved", "rejected", "paid"]), rejectReason: z.string().optional(), xeroReference: z.string().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireAdmin(a);
    const b = c.req.valid("json");
    if (b.status === "rejected" && !b.rejectReason) bad("Rejection needs a reason.");
    const [row] = await db
      .update(t.payoutRequests)
      .set({
        status: b.status,
        rejectReason: b.rejectReason,
        xeroReference: b.xeroReference,
        reviewedByUserId: a.userId,
        reviewedAt: new Date(),
        paidAt: b.status === "paid" ? new Date() : null,
      })
      .where(eq(t.payoutRequests.id, c.req.param("id")))
      .returning();
    if (!row) notFound();
    await audit(a.userId, "payout_decide", "payout", row.id, null, b);
    return c.json({ ...row, moneySent: false });
  },
);

adminV31Routes.post(
  "/area-checks",
  zValidator("json", z.object({ source: z.enum(["quote", "get_my_price", "rfq", "trial", "sample", "staff"]), postcode: z.string().optional(), abn: z.string().optional(), businessId: z.uuid().optional(), overrideReason: z.string().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireStaff(a, "quotes");
    const b = c.req.valid("json");
    const postcode = b.postcode ? normalisePostcode(b.postcode) : null;
    if (b.postcode && !postcode) bad("Postcode must be 4 digits.");
    const result = await runAreaCheck({ source: b.source, businessId: b.businessId, postcode, abn: b.abn, lineKinds: [] });
    if (result.match !== "house" && !b.overrideReason) {
      return c.json({ ...result, needsOverrideReason: true, message: result.staffWarning }, 409);
    }
    const [row] = await db
      .insert(t.areaChecks)
      .values({
        staffUserId: a.userId,
        source: b.source,
        postcode,
        abn: b.abn,
        matchKind: result.match,
        matchedAgentBusinessId: result.agentBusinessId,
        decision: b.overrideReason ? "override" : result.decision,
        staffWarning: result.staffWarning,
        overrideReason: b.overrideReason,
        matches: result.matches,
      })
      .returning();
    await audit(a.userId, "area_check", "area_check", row!.id, null, { match: result.match, override: Boolean(b.overrideReason) });
    return c.json({ ...result, id: row!.id, logged: true });
  },
);

adminV31Routes.get("/area-map", async (c) => {
  const a = c.get("actor");
  requireStaff(a, "agents");
  await db.insert(t.mapAccessLog).values({ staffUserId: a.userId, action: "view" });
  const pins = await db
    .select({
      postcode: t.enquiryPins.postcode,
      source: t.enquiryPins.source,
      expiresAt: t.enquiryPins.expiresAt,
      agentName: t.businesses.name,
    })
    .from(t.enquiryPins)
    .innerJoin(t.businesses, eq(t.businesses.id, t.enquiryPins.agentBusinessId))
    .where(isNull(t.enquiryPins.removedAt))
    .limit(500);
  const campaigns = await db
    .select({ postcodes: t.agentAdCampaigns.postcodes, title: t.agentAdCampaigns.title, agentName: t.businesses.name, status: t.agentAdCampaigns.status })
    .from(t.agentAdCampaigns)
    .innerJoin(t.businesses, eq(t.businesses.id, t.agentAdCampaigns.agentBusinessId))
    .where(eq(t.agentAdCampaigns.status, "approved"))
    .limit(200);
  return c.json({
    boundaries: null,
    boundariesNote: "ABS postcode boundaries are not loaded. No geometry was fabricated. No public tile server is called.",
    pins,
    campaigns,
  });
});

adminV31Routes.get("/area-map/export", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  await db.insert(t.mapAccessLog).values({ staffUserId: a.userId, action: "export" });
  const pins = await db.select({ postcode: t.enquiryPins.postcode, source: t.enquiryPins.source }).from(t.enquiryPins).where(isNull(t.enquiryPins.removedAt)).limit(2000);
  const csv = ["postcode,source", ...pins.map((p) => `${p.postcode},${p.source}`)].join("\n");
  return c.text(csv, 200, { "content-type": "text/csv; charset=utf-8" });
});

/** Preview only — does not persist a ledger row. */
adminV31Routes.post("/commission/preview", zValidator("json", z.object({ hardwareExGstCents: z.number().int().nonnegative(), consumablesExGstCents: z.number().int().nonnegative().default(0), allocated: z.boolean().default(false) })), async (c) => {
  requireAdmin(c.get("actor"));
  const b = c.req.valid("json");
  return c.json({
    hardwareCommissionCents: hardwareCommissionCents(b.hardwareExGstCents),
    consumablesCreditCents: b.allocated ? consumablesCreditCents(b.consumablesExGstCents) : 0,
    note: b.allocated ? "Consumables credit applies only to an approved allocation." : "Unallocated customers receive no consumables credit.",
  });
});
