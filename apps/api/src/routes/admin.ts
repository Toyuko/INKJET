/**
 * Admin portal API — plan 15. Lets INKJETPRINT run the business without a developer.
 * Staff see assigned work; admins see everything including prices, rewards, commission and settings.
 */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, gt, ilike, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { addDays, addMonths, DEFAULT_REWARD_SETTINGS, PRICE_DISPLAY_MODES, resolveV33Settings, validateRewardSettings, validateV33Settings, WARRANTY, warrantyFamily, type RewardSettings, type V33Settings } from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { requireAdmin, requireStaff, type AppEnv } from "../lib/context";
import { businessManagers, notify } from "../lib/notify";
import { enqueue } from "../lib/queue";
import { presignUpload, signedGet } from "../lib/storage";
import { isAdminSecretSetting, isQuoteEditableStatus } from "../lib/security";
import { withDbTransaction } from "../lib/db-tx";
import { audit, bad, getSetting, notFound, token } from "../lib/util";
import { putObject, qrSheet } from "../services/documents";
import { refundPaymentIntent, stripeReadiness } from "../services/stripe";
import { xeroConnectUrl, xeroDemoReadiness } from "../services/xero";

export const adminRoutes = new Hono<AppEnv>();

adminRoutes.use("*", async (c, next) => {
  requireStaff(c.get("actor"));
  return next();
});

// ---------------------------- Dashboard and approvals inbox ----------------------------

adminRoutes.get("/dashboard", async (c) => {
  const count = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const n = sql<number>`count(*)::int`;
  const awaitingApproval = await count(db.select({ n }).from(t.businesses).where(eq(t.businesses.accessLevel, "awaiting_approval")));
  const pendingRegistrations = await count(db.select({ n }).from(t.warrantyRegistrations).where(eq(t.warrantyRegistrations.status, "pending")));
  const pendingAgents = await count(db.select({ n }).from(t.agentProfiles).where(eq(t.agentProfiles.status, "pending")));
  const pendingLeads = await count(db.select({ n }).from(t.leads).where(inArray(t.leads.status, ["pending", "conflict"])));
  const pendingTrials = await count(db.select({ n }).from(t.trials).where(eq(t.trials.status, "requested")));
  const pendingTradeIns = await count(db.select({ n }).from(t.tradeIns).where(eq(t.tradeIns.status, "submitted")));
  const videosToReview = await count(db.select({ n }).from(t.videos).where(eq(t.videos.status, "pending")));
  const quoteQueue = await count(db.select({ n }).from(t.quotes).where(and(eq(t.quotes.route, "review"), inArray(t.quotes.status, ["requested", "draft"]))));
  return c.json({
    awaitingApproval,
    pendingRegistrations,
    pendingAgents,
    pendingLeads,
    pendingTrials,
    pendingTradeIns,
    videosToReview,
    /** All approval-inbox queues (businesses + registrations + agents + leads + trials + trade-ins). Videos stay on their own nav item. */
    approvalsInbox: awaitingApproval + pendingRegistrations + pendingAgents + pendingLeads + pendingTrials + pendingTradeIns,
    quoteQueue,
    quoteSent: await count(db.select({ n }).from(t.quotes).where(eq(t.quotes.status, "sent"))),
    quoteViewed: await count(db.select({ n }).from(t.quotes).where(eq(t.quotes.status, "viewed"))),
    quoteAccepted: await count(db.select({ n }).from(t.quotes).where(inArray(t.quotes.status, ["accepted", "invoiced", "paid"]))),
    openRfqs: await count(db.select({ n }).from(t.rfqs).where(inArray(t.rfqs.status, ["new", "in_progress"]))),
    openTickets: await count(db.select({ n }).from(t.supportTickets).where(inArray(t.supportTickets.status, ["new", "in_progress"]))),
    lineStopped: await count(db.select({ n }).from(t.supportTickets).where(and(eq(t.supportTickets.urgency, "line_stopped"), inArray(t.supportTickets.status, ["new", "in_progress"])))),
    gatewaysOffline: await count(db.select({ n }).from(t.gateways).where(and(eq(t.gateways.enabled, true), lt(t.gateways.lastSeenAt, new Date(Date.now() - env.GATEWAY_OFFLINE_AFTER_SECONDS * 1000))))),
    quotesThisWeek: await count(db.select({ n }).from(t.quotes).where(gt(t.quotes.createdAt, addDays(new Date(), -7)))),
  });
});

adminRoutes.get("/approvals", async (c) => {
  return c.json({
    businesses: await db.select().from(t.businesses).where(eq(t.businesses.accessLevel, "awaiting_approval")).orderBy(t.businesses.createdAt),
    agents: await db.select({ p: t.agentProfiles, name: t.businesses.name, abn: t.businesses.abn }).from(t.agentProfiles).innerJoin(t.businesses, eq(t.businesses.id, t.agentProfiles.businessId)).where(eq(t.agentProfiles.status, "pending")),
    registrations: await Promise.all(
      (await db.select({ r: t.warrantyRegistrations, e: t.equipment, biz: t.businesses.name, family: t.products.modelFamily }).from(t.warrantyRegistrations).innerJoin(t.equipment, eq(t.equipment.id, t.warrantyRegistrations.equipmentId)).leftJoin(t.businesses, eq(t.businesses.id, t.equipment.businessId)).leftJoin(t.products, eq(t.products.id, t.equipment.productId)).where(eq(t.warrantyRegistrations.status, "pending")).orderBy(t.warrantyRegistrations.registeredAt)).map(async (x) => ({
        ...x,
        serialPhotoUrl: x.r.serialPhotoKey ? await signedGet(x.r.serialPhotoKey) : null,
        testPrintPhotoUrl: x.r.testPrintPhotoKey ? await signedGet(x.r.testPrintPhotoKey) : null,
        photoUrls: await Promise.all(x.r.photoKeys.map((k) => signedGet(k))),
      })),
    ),
    trials: await db.select({ tr: t.trials, biz: t.businesses.name }).from(t.trials).innerJoin(t.businesses, eq(t.businesses.id, t.trials.businessId)).where(eq(t.trials.status, "requested")),
    leads: await db.select().from(t.leads).where(inArray(t.leads.status, ["pending", "conflict"])),
    videos: await db.select().from(t.videos).where(eq(t.videos.status, "pending")),
    tradeIns: await db.select({ ti: t.tradeIns, biz: t.businesses.name }).from(t.tradeIns).innerJoin(t.businesses, eq(t.businesses.id, t.tradeIns.businessId)).where(eq(t.tradeIns.status, "submitted")),
  });
});

adminRoutes.post("/approvals/business/:id", zValidator("json", z.object({ decision: z.enum(["approve", "decline"]), priceGroupId: z.uuid().optional(), paymentMethodsAllowed: z.array(z.enum(["terms", "card", "becs", "xero_link"])).optional(), creditTerms: z.string().optional(), note: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "approvals");
  const b = c.req.valid("json");
  const [biz] = await db.update(t.businesses).set({ accessLevel: b.decision === "approve" ? "approved" : "declined", approvedAt: new Date(), approvedBy: a.userId, priceGroupId: b.priceGroupId, paymentMethodsAllowed: b.paymentMethodsAllowed, creditTerms: b.creditTerms, adminNotes: b.note }).where(eq(t.businesses.id, c.req.param("id"))).returning();
  if (!biz) notFound();
  await audit(a.userId, `business_${b.decision}`, "business", biz.id);
  const users = (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, biz.id))).map((x) => x.u);
  if (b.decision === "approve") await notify(users, "N001", {});
  if (b.decision === "approve") await enqueue("xero", { kind: "sync_contact", businessId: biz.id });
  // v3.3 engine: account_approved (welcome reward rules). Queued so a reward problem never blocks the approval.
  if (b.decision === "approve") await enqueue("rewards", { kind: "v33_event", event: "account_approved", accountId: biz.id, sourceRef: biz.id, targetRef: biz.id }, { jobId: `v33-approved-${biz.id}` });
  return c.json({ ok: true });
});

adminRoutes.post("/approvals/agent/:businessId", zValidator("json", z.object({ decision: z.enum(["approve", "decline"]), tier: z.enum(["referrer", "agent", "distributor", "equipment_partner", "service_partner"]).default("agent"), commissionRate: z.number().min(0).max(1).default(0.3) })), async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const b = c.req.valid("json");
  await db.update(t.agentProfiles).set({ status: b.decision === "approve" ? "approved" : "declined", tier: b.tier, commissionRate: String(b.commissionRate), approvedAt: new Date(), approvedBy: a.userId }).where(eq(t.agentProfiles.businessId, c.req.param("businessId")));
  if (b.decision === "approve") {
    await db.update(t.businesses).set({ accessLevel: "approved", type: b.tier === "distributor" ? "distributor" : "agent" }).where(eq(t.businesses.id, c.req.param("businessId")));
    const users = (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, c.req.param("businessId")))).map((x) => x.u);
    await notify(users, "N002", {});
  }
  await audit(a.userId, `agent_${b.decision}`, "business", c.req.param("businessId"), null, b);
  return c.json({ ok: true });
});

/**
 * Approve a printer registration (v3 decision 50). Staff check the serial label photo against the serial typed in.
 *  - standard: NexGen 7 years (or the model's years) from the invoice/install date.
 *  - app_extension: out-of-warranty ANSER printer, 12 months from today, once per printer (test print photo expected).
 */
adminRoutes.post("/approvals/registration/:id", zValidator("json", z.object({ decision: z.enum(["approve", "decline"]), kind: z.enum(["standard", "app_extension"]).optional(), warrantyYears: z.number().int().min(1).max(15).optional(), startDate: z.string().optional(), declineReason: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "approvals");
  const b = c.req.valid("json");
  const [r] = await db.select().from(t.warrantyRegistrations).where(eq(t.warrantyRegistrations.id, c.req.param("id")));
  if (!r) notFound();
  const [e] = await db.select().from(t.equipment).where(eq(t.equipment.id, r.equipmentId));
  const product = e!.productId ? (await db.select().from(t.products).where(eq(t.products.id, e!.productId)))[0] : undefined;
  const owners = e!.businessId ? (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, e!.businessId))).map((x) => x.u) : [];

  const claimBusinessId = r.businessId ?? e!.businessId;
  const notifyUsers = owners.length
    ? owners
    : r.registeredByUserId
      ? [r.registeredByUserId]
      : [];

  if (b.decision === "decline") {
    await db.update(t.warrantyRegistrations).set({ status: "declined", declineReason: b.declineReason, decidedByUserId: a.userId, decidedAt: new Date() }).where(eq(t.warrantyRegistrations.id, r.id));
    // Preloaded claim squat fix: release the printer if businessId was never bound.
    if (!e!.businessId && e!.status === "claim_pending") {
      await db.update(t.equipment).set({ status: "preloaded", siteId: null, lineId: null, installDate: null }).where(eq(t.equipment.id, e!.id));
    }
    await notify(notifyUsers, "N048", { model: e!.model, serial: e!.serial, reason: b.declineReason ?? "Call us on 0402 028 140." });
    await audit(a.userId, "registration_decline", "warranty_registration", r.id, null, b);
    return c.json({ ok: true });
  }

  const kind = b.kind ?? (r.kind === "standard" || r.kind === "app_extension" ? r.kind : null);
  if (!kind) bad("Choose Standard warranty or the 12-month extension for this printer.");
  let start: Date;
  let end: Date;
  let years = 0;
  let months = 0;
  if (kind === "standard") {
    years = b.warrantyYears ?? (warrantyFamily(product?.modelFamily, e!.model) === "nexgen" ? WARRANTY.nexgenYears : r.warrantyYears || product?.warrantyYears || 0);
    if (!years) bad("Set the warranty years for this model.");
    start = b.startDate ? new Date(b.startDate) : r.startDate ?? e!.purchaseDate ?? e!.installDate ?? r.registeredAt;
    end = addMonths(start, years * 12);
  } else {
    if (e!.appExtensionGivenAt) bad("This printer has already had the 12-month extension.");
    months = WARRANTY.appExtensionMonths;
    start = new Date();
    end = addMonths(start, months);
  }
  if (!e!.businessId && !claimBusinessId) bad("This claim has no business to bind. Ask the customer to register again.");
  await db.update(t.warrantyRegistrations).set({ status: "approved", kind, warrantyYears: years, warrantyMonths: months, startDate: start, endDate: end, decidedByUserId: a.userId, decidedAt: new Date() }).where(eq(t.warrantyRegistrations.id, r.id));
  // Bind businessId only on staff approval for preloaded claims (decision E7).
  await db.update(t.equipment).set({
    status: "active",
    warrantyEndsOn: end,
    ...(e!.businessId ? {} : { businessId: claimBusinessId! }),
    ...(kind === "app_extension" ? { appExtensionGivenAt: new Date() } : {}),
  }).where(eq(t.equipment.id, r.equipmentId));
  await enqueue("documents", { kind: "warranty_certificate", registrationId: r.id });
  // v3.3 engine: printer registration points (once per printer). The 12-month extension is the "older printer" event.
  const rewardAccount = e!.businessId ?? claimBusinessId;
  if (rewardAccount) {
    await enqueue("rewards", { kind: "v33_event", event: kind === "app_extension" ? "older_printer_registered" : "printer_registered", accountId: rewardAccount, sourceRef: r.id, targetRef: e!.id }, { jobId: `v33-reg-${r.id}` });
  }
  await audit(a.userId, `registration_approve_${kind}`, "warranty_registration", r.id, null, b);
  return c.json({ ok: true, endDate: end });
});

adminRoutes.post("/approvals/video/:id", zValidator("json", z.object({ decision: z.enum(["approve", "retake", "reject"]), highQuality: z.boolean().default(false), note: z.string().optional(), publicAudience: z.boolean().default(false) })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "videos");
  const b = c.req.valid("json");
  const [v] = await db.update(t.videos).set({ status: b.decision === "approve" ? "approved" : b.decision === "retake" ? "needs_retake" : "rejected", highQuality: b.highQuality, reviewNote: b.note, audience: b.publicAudience ? "everyone" : "staff" }).where(eq(t.videos.id, c.req.param("id"))).returning();
  if (!v) notFound();
  if (b.decision === "approve" && v.uploadedByUserId) await notify([v.uploadedByUserId], "N023", {}, { link: "inkjetprint://rewards" });
  await audit(a.userId, `video_${b.decision}`, "video", v.id);
  return c.json({ ok: true });
});

adminRoutes.post("/approvals/lead/:id", zValidator("json", z.object({ decision: z.enum(["accept", "decline"]), overrideReason: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "agents");
  const b = c.req.valid("json");
  const s = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
  const [l] = await db.select().from(t.leads).where(eq(t.leads.id, c.req.param("id")));
  if (!l) notFound();
  if (l.status === "conflict" && b.decision === "accept" && !b.overrideReason) bad("Give a written reason to override a lead conflict.");
  await db.update(t.leads).set(b.decision === "accept" ? { status: "accepted", acceptedAt: new Date(), protectedUntil: addDays(new Date(), s.leadProtectionDays), overrideReason: b.overrideReason } : { status: "declined", overrideReason: b.overrideReason }).where(eq(t.leads.id, l.id));
  const users = (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, l.agentBusinessId))).map((x) => x.u);
  await notify(users, "N029", { business: l.businessName, outcome: b.decision === "accept" ? "accepted" : "not accepted" });
  await audit(a.userId, `lead_${b.decision}`, "lead", l.id, null, b);
  return c.json({ ok: true });
});

adminRoutes.post("/approvals/trade-in/:id", zValidator("json", z.object({ offerCents: z.number().int().min(0), note: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "approvals");
  const [row] = await db.update(t.tradeIns).set({ offerCents: c.req.valid("json").offerCents, status: "valued", inspectionResult: c.req.valid("json").note }).where(eq(t.tradeIns.id, c.req.param("id"))).returning({ id: t.tradeIns.id });
  if (!row) notFound();
  await audit(a.userId, "trade_in_value", "trade_in", row.id, null, { offerCents: c.req.valid("json").offerCents });
  return c.json({ ok: true });
});

adminRoutes.post("/approvals/trial/:id", zValidator("json", z.object({ status: z.enum(["approved", "dispatched", "active", "returned", "bought", "declined", "done"]), unitSerial: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "trials");
  const b = c.req.valid("json");
  const set: Partial<typeof t.trials.$inferInsert> = { status: b.status, unitSerial: b.unitSerial };
  if (b.status === "dispatched") {
    set.startsOn = new Date();
    set.dueOn = addDays(new Date(), 21); // free 21-day trial clock starts on dispatch
  }
  const [row] = await db.update(t.trials).set(set).where(eq(t.trials.id, c.req.param("id"))).returning();
  if (!row) notFound();
  await audit(a.userId, `trial_${b.status}`, "trial", row.id, null, b);
  const users = (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, row.businessId))).map((x) => x.u);
  if (users.length) {
    await notify(users, "N-TRIAL-STATUS", { status: b.status }, {
      fallback: { title: "Trial update", text: `Your request is now ${b.status.replace("_", " ")}.`, channels: "Push, email" },
    });
  }
  return c.json({ ok: true, dueOn: row.dueOn });
});

// ---------------------------- Quote queue ----------------------------

adminRoutes.get("/quotes", async (c) => {
  requireStaff(c.get("actor"), "quotes");
  const status = c.req.query("status");
  const rows = await db.select({ q: t.quotes, biz: t.businesses.name }).from(t.quotes).innerJoin(t.businesses, eq(t.businesses.id, t.quotes.businessId)).where(status ? eq(t.quotes.status, status as never) : and(eq(t.quotes.route, "review"), inArray(t.quotes.status, ["requested", "draft"]))).orderBy(t.quotes.createdAt).limit(300);
  return c.json(rows);
});

adminRoutes.get("/quotes/:id", async (c) => {
  requireStaff(c.get("actor"), "quotes");
  const [row] = await db
    .select({ q: t.quotes, businessName: t.businesses.name })
    .from(t.quotes)
    .innerJoin(t.businesses, eq(t.businesses.id, t.quotes.businessId))
    .where(eq(t.quotes.id, c.req.param("id")));
  if (!row) notFound();
  return c.json({ ...row.q, businessName: row.businessName, poUrl: row.q.poFileKey ? await signedGet(row.q.poFileKey) : null });
});

adminRoutes.patch("/quotes/:id", zValidator("json", z.object({ lines: z.array(z.object({ productId: z.string().nullable(), description: z.string().min(1).max(500), qty: z.number().int().min(1).max(10_000), unitCents: z.number().int().min(-100_000_000).max(100_000_000), kind: z.string(), xeroAccount: z.string().optional() })).max(200).optional(), notes: z.string().max(4000).optional(), assignedStaffUserId: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "quotes");
  const b = c.req.valid("json");
  const [before] = await db.select().from(t.quotes).where(eq(t.quotes.id, c.req.param("id")));
  if (!before) notFound();
  // Accepted / invoiced / paid / closed quotes are locked: the customer agreed to those figures.
  if (b.lines && !isQuoteEditableStatus(before.status)) bad("This quote is locked. Re-quote instead of editing an accepted or closed quote.");
  const set: Partial<typeof t.quotes.$inferInsert> = { notes: b.notes, assignedStaffUserId: b.assignedStaffUserId, updatedAt: new Date() };
  if (b.lines) {
    const lines = b.lines.map((l) => ({ ...l, amountCents: l.unitCents * l.qty })) as never;
    const subtotal = b.lines.reduce((s, l) => s + l.unitCents * l.qty, 0);
    if (subtotal < 0) bad("The quote total can't be negative.");
    Object.assign(set, { lines, subtotalCents: subtotal, gstCents: Math.round(subtotal * 0.1), totalCents: subtotal + Math.round(subtotal * 0.1) });
  }
  await db.update(t.quotes).set(set).where(eq(t.quotes.id, before.id));
  await audit(a.userId, "quote_edit", "quote", before.id, { status: before.status, totalCents: before.totalCents }, b);
  return c.json({ ok: true });
});

/** One click: create/update the Xero quote as SENT, fetch the PDF, email it and push "Your quote is ready". */
adminRoutes.post("/quotes/:id/send", async (c) => {
  const a = c.get("actor");
  requireStaff(a, "quotes");
  await enqueue("xero", { kind: "send_quote", quoteId: c.req.param("id") });
  await audit(a.userId, "quote_send", "quote", c.req.param("id"));
  return c.json({ ok: true });
});

adminRoutes.post("/quotes/:id/cancel", zValidator("json", z.object({ reason: z.string().min(2) })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "quotes");
  const [q] = await db
    .update(t.quotes)
    .set({ status: "cancelled", declineNote: c.req.valid("json").reason, updatedAt: new Date() })
    .where(and(eq(t.quotes.id, c.req.param("id")), inArray(t.quotes.status, ["requested", "draft", "sent", "viewed"])))
    .returning();
  if (!q) bad("This quote can't be cancelled now.");
  await audit(a.userId, "quote_cancel_staff", "quote", q.id, null, c.req.valid("json"));
  return c.json({ ok: true });
});

adminRoutes.get("/rfqs", async (c) => {
  requireStaff(c.get("actor"), "quotes");
  return c.json(await db.select({ r: t.rfqs, biz: t.businesses.name }).from(t.rfqs).innerJoin(t.businesses, eq(t.businesses.id, t.rfqs.businessId)).orderBy(desc(t.rfqs.createdAt)).limit(300));
});
adminRoutes.patch("/rfqs/:id", zValidator("json", z.object({ status: z.enum(["new", "in_progress", "quoted", "closed"]).optional(), assignedStaffUserId: z.string().optional() })), async (c) => {
  await db.update(t.rfqs).set(c.req.valid("json")).where(eq(t.rfqs.id, c.req.param("id")));
  return c.json({ ok: true });
});
adminRoutes.get("/rfqs/:id/files", async (c) => {
  requireStaff(c.get("actor"), "quotes");
  const [r] = await db.select().from(t.rfqs).where(eq(t.rfqs.id, c.req.param("id")));
  if (!r) notFound();
  return c.json(await Promise.all(r.fileKeys.map(async (k) => ({ key: k, url: await signedGet(k) }))));
});

// ---------------------------- Customers ----------------------------

adminRoutes.get("/customers", async (c) => {
  const q = c.req.query("q");
  const access = c.req.query("access");
  const filters = [];
  if (q?.trim()) filters.push(or(ilike(t.businesses.name, `%${q.trim()}%`), ilike(t.businesses.abn, `%${q.replace(/\s/g, "")}%`)));
  if (access) filters.push(eq(t.businesses.accessLevel, access as never));
  return c.json(await db.select().from(t.businesses).where(filters.length ? and(...filters) : undefined).orderBy(t.businesses.name).limit(500));
});

adminRoutes.get("/customers/:id", async (c) => {
  const id = c.req.param("id");
  const [b] = await db.select().from(t.businesses).where(eq(t.businesses.id, id));
  if (!b) notFound();
  return c.json({
    business: b,
    members: await db.select({ m: t.members, name: t.user.name, email: t.user.email }).from(t.members).innerJoin(t.user, eq(t.user.id, t.members.userId)).where(eq(t.members.businessId, id)),
    sites: await db.select().from(t.sites).where(eq(t.sites.businessId, id)),
    equipment: await db.select().from(t.equipment).where(eq(t.equipment.businessId, id)),
    quotes: await db.select().from(t.quotes).where(eq(t.quotes.businessId, id)).orderBy(desc(t.quotes.createdAt)).limit(50),
    console: b.sharesPrinterStatus ? await db.select().from(t.consolePrinters).where(eq(t.consolePrinters.businessId, id)) : "Not shared by the customer",
  });
});

adminRoutes.patch("/customers/:id", zValidator("json", z.object({ priceGroupId: z.uuid().nullable().optional(), creditTerms: z.string().optional(), paymentMethodsAllowed: z.array(z.string()).optional(), cardLimitCents: z.number().int().nullable().optional(), accessLevel: z.enum(["awaiting_approval", "approved", "suspended", "declined"]).optional(), adminNotes: z.string().optional(), linkedAgentId: z.uuid().nullable().optional() })), async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const [before] = await db.select().from(t.businesses).where(eq(t.businesses.id, c.req.param("id")));
  await db.update(t.businesses).set({ ...c.req.valid("json"), updatedAt: new Date() }).where(eq(t.businesses.id, c.req.param("id")));
  await audit(a.userId, "customer_update", "business", c.req.param("id"), before, c.req.valid("json"));
  return c.json({ ok: true });
});

// ---------------------------- Catalogue and pricing (admin-only price data) ----------------------------

adminRoutes.get("/products", async (c) => {
  const rows = await db.select({ p: t.products, rrpCents: t.priceList.rrpCents, buyCents: t.priceList.distributorBuyCents, category: t.categories.name }).from(t.products).innerJoin(t.categories, eq(t.categories.id, t.products.categoryId)).leftJoin(t.priceList, eq(t.priceList.productId, t.products.id)).orderBy(t.categories.sortOrder, t.products.sortOrder);
  // Price tables (RRP and distributor buy price) are admin-only; other staff get the catalogue without numbers.
  if (c.get("actor").isAdmin) return c.json(rows);
  return c.json(rows.map((r) => ({ ...r, rrpCents: null, buyCents: null })));
});

const ProductPatch = z.object({
  name: z.string().optional(), shortDescription: z.string().optional(), keySpecs: z.string().optional(), compatibleWith: z.string().optional(),
  priceDisplayMode: z.enum(PRICE_DISPLAY_MODES).optional(), registerable: z.boolean().optional(), trialEligible: z.boolean().optional(),
  dgFlag: z.boolean().optional(), warrantyText: z.string().optional(), warrantyYears: z.number().int().nullable().optional(), stockStatus: z.string().optional(),
  leadTime: z.string().optional(), xeroItemCode: z.string().optional(), active: z.boolean().optional(), hiddenReason: z.string().nullable().optional(),
  imageKey: z.string().optional(), brochureKey: z.string().optional(), sizeClass: z.enum(["parcel", "carton", "pallet"]).optional(),
  rrpCents: z.number().int().nullable().optional(), distributorBuyCents: z.number().int().nullable().optional(),
});

adminRoutes.patch("/products/:id", zValidator("json", ProductPatch), async (c) => {
  const a = c.get("actor");
  const { rrpCents, distributorBuyCents, ...p } = c.req.valid("json");
  if (p.warrantyText && /cartridge/i.test(p.warrantyText) && /\d+\s*(year|month)/i.test(p.warrantyText)) bad("Never state a warranty period for cartridges.");
  if (Object.keys(p).length) await db.update(t.products).set({ ...p, updatedAt: new Date() }).where(eq(t.products.id, c.req.param("id")));
  if (rrpCents !== undefined || distributorBuyCents !== undefined) {
    requireAdmin(a);
    await db.insert(t.priceList).values({ productId: c.req.param("id"), rrpCents, distributorBuyCents }).onConflictDoUpdate({ target: t.priceList.productId, set: { rrpCents, distributorBuyCents } });
  }
  await audit(a.userId, "product_update", "product", c.req.param("id"), null, c.req.valid("json"));
  return c.json({ ok: true });
});

adminRoutes.post("/products", zValidator("json", ProductPatch.extend({ sku: z.string(), name: z.string(), categoryId: z.uuid(), kind: z.enum(["printer", "consumable", "accessory", "spare_part", "machine", "line_project", "service", "software"]) })), async (c) => {
  const { rrpCents, distributorBuyCents, ...p } = c.req.valid("json");
  if (rrpCents != null || distributorBuyCents != null) requireAdmin(c.get("actor"));
  const [row] = await db.insert(t.products).values({ ...p, slug: p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }).returning();
  if (rrpCents != null) await db.insert(t.priceList).values({ productId: row!.id, rrpCents, distributorBuyCents });
  return c.json(row, 201);
});

adminRoutes.get("/pricing", async (c) => {
  requireAdmin(c.get("actor"));
  return c.json({
    groups: await db.select().from(t.priceGroups),
    contracts: await db.select({ c: t.contractPrices, biz: t.businesses.name, product: t.products.name }).from(t.contractPrices).innerJoin(t.businesses, eq(t.businesses.id, t.contractPrices.businessId)).innerJoin(t.products, eq(t.products.id, t.contractPrices.productId)),
    breaks: await db.select().from(t.quantityBreaks),
    freight: await db.select().from(t.freightRules),
    blockList: await db.select().from(t.blockList),
  });
});

adminRoutes.put("/pricing/:table", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const parsed = z.array(z.record(z.string(), z.unknown())).max(5000).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) bad("Send the table as a JSON array of rows (5,000 rows at most).");
  const rows = parsed.data;
  const table = { groups: t.priceGroups, contracts: t.contractPrices, breaks: t.quantityBreaks, freight: t.freightRules, block_list: t.blockList }[c.req.param("table") as "groups"];
  if (!table) notFound();
  // neon-http has no interactive transactions, so withDbTransaction runs these as separate statements there.
  // Keep the previous rows so a failed insert (bad column, constraint) can't leave the price table empty.
  const previous = (await db.select().from(table)) as Record<string, unknown>[];
  try {
    await withDbTransaction(async (tx) => {
      await tx.delete(table);
      if (rows.length) await tx.insert(table).values(rows as never);
    });
  } catch (e) {
    console.error("pricing replace failed; restoring previous rows", { table: c.req.param("table"), error: e instanceof Error ? e.message : String(e) });
    const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(table);
    if (n === 0 && previous.length) await db.insert(table).values(previous as never);
    bad("Those rows couldn't be saved, so the table was left as it was. Check the columns and try again.");
  }
  await audit(a.userId, "pricing_replace", c.req.param("table"), null, null, { count: rows.length });
  return c.json({ ok: true, count: rows.length });
});

// ---------------------------- Orders / dispatch ----------------------------

adminRoutes.get("/orders", async (c) => {
  requireStaff(c.get("actor"), "quotes");
  const status = c.req.query("status");
  const rows = await db
    .select({ o: t.orders, biz: t.businesses.name, q: t.quotes })
    .from(t.orders)
    .innerJoin(t.businesses, eq(t.businesses.id, t.orders.businessId))
    .innerJoin(t.quotes, eq(t.quotes.id, t.orders.quoteId))
    .where(status ? eq(t.orders.status, status) : undefined)
    .orderBy(desc(t.orders.createdAt))
    .limit(300);
  return c.json(rows);
});

adminRoutes.patch(
  "/orders/:id",
  zValidator(
    "json",
    z.object({
      status: z.enum(["awaiting_payment", "paid", "payment_failed", "dispatched", "delivered", "refunded", "cancelled"]).optional(),
      carrier: z.string().optional(),
      trackingNo: z.string().optional(),
    }),
  ),
  async (c) => {
    const a = c.get("actor");
    requireStaff(a, "quotes");
    const b = c.req.valid("json");
    const [before] = await db.select().from(t.orders).where(eq(t.orders.id, c.req.param("id")));
    if (!before) notFound();
    const set: Partial<typeof t.orders.$inferInsert> = {
      carrier: b.carrier,
      trackingNo: b.trackingNo,
    };
    if (b.status) {
      set.status = b.status;
      if (b.status === "dispatched") set.dispatchedAt = new Date();
      if (b.status === "paid" && !before.paidAt) set.paidAt = new Date();
    }
    const [row] = await db.update(t.orders).set(set).where(eq(t.orders.id, before.id)).returning();
    await audit(a.userId, "order_update", "order", before.id, before, b);
    if (b.status === "dispatched" || b.trackingNo) {
      await notify(await businessManagers(before.businessId), "N-DISPATCH", { carrier: b.carrier ?? before.carrier ?? "", tracking: b.trackingNo ?? before.trackingNo ?? "" }, {
        fallback: { title: "Your order is on its way", text: "Tracking details are in the app.", channels: "Push, email" },
        link: `inkjetprint://orders/${before.id}`,
      });
    }
    return c.json({ ok: true, order: row });
  },
);

adminRoutes.post(
  "/orders/:id/refund",
  zValidator("json", z.object({ amountCents: z.number().int().positive().optional(), reason: z.enum(["duplicate", "fraudulent", "requested_by_customer"]).default("requested_by_customer"), note: z.string().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireAdmin(a);
    const b = c.req.valid("json");
    const [o] = await db.select().from(t.orders).where(eq(t.orders.id, c.req.param("id")));
    if (!o) notFound();
    if (!o.stripePaymentIntentId) bad("This order wasn't paid by Stripe — refund in Xero or manually.");
    const ready = stripeReadiness();
    if (!ready.readyForCharges || !ready.testMode) bad(ready.blockers[0] ?? "Stripe test mode only until owner approval for live.");
    const refund = await refundPaymentIntent(o.stripePaymentIntentId, b.amountCents, b.reason);
    await db.update(t.orders).set({ status: "refunded" }).where(eq(t.orders.id, o.id));
    await audit(a.userId, "order_refund", "order", o.id, null, { refundId: refund.id, amountCents: b.amountCents ?? null, note: b.note });
    await notify(await businessManagers(o.businessId), "N-REFUND", { INV: o.xeroInvoiceNumber ?? "" }, {
      fallback: { title: "Refund processed", text: "A refund was issued for your order.", channels: "Push, email" },
    });
    return c.json({ ok: true, refundId: refund.id, testMode: true });
  },
);

// ---------------------------- Documents, videos, gallery ----------------------------

adminRoutes.get("/documents", async (c) => c.json(await db.select().from(t.documents).orderBy(t.documents.section, t.documents.title)));
adminRoutes.post("/documents/upload", zValidator("json", z.object({ fileName: z.string(), contentType: z.string() })), async (c) => {
  const a = c.get("actor");
  return c.json(await presignUpload("admin", a.userId!, c.req.valid("json").fileName, c.req.valid("json").contentType));
});
adminRoutes.post("/documents", zValidator("json", z.object({ title: z.string(), section: z.string(), fileName: z.string(), storageKey: z.string(), audience: z.enum(["public", "registered", "approved", "registered_model", "agents", "staff"]), productTags: z.array(z.string()).default([]), watermark: z.boolean().default(false), containsPrices: z.boolean(), priceChecked: z.boolean(), version: z.string().optional() })), async (c) => {
  const b = c.req.valid("json");
  if (b.containsPrices && !["agents", "staff"].includes(b.audience)) bad("Files with prices can only go to agents or staff.");
  if (!b.containsPrices && !b.priceChecked) bad("Tick 'Contains no prices' before a file goes to customers.");
  const [d] = await db.insert(t.documents).values(b).returning();
  return c.json(d, 201);
});
adminRoutes.patch("/documents/:id", zValidator("json", z.object({ audience: z.enum(["public", "registered", "approved", "registered_model", "agents", "staff"]).optional(), active: z.boolean().optional(), replaceWithKey: z.string().optional(), version: z.string().optional(), title: z.string().optional() })), async (c) => {
  const b = c.req.valid("json");
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, c.req.param("id")));
  if (!d) notFound();
  await db.update(t.documents).set({ audience: b.audience, active: b.active, title: b.title, version: b.version, ...(b.replaceWithKey ? { storageKey: b.replaceWithKey, archivedKeys: [...d.archivedKeys, d.storageKey], replacedAt: new Date() } : {}), updatedAt: new Date() }).where(eq(t.documents.id, d.id));
  return c.json({ ok: true });
});
adminRoutes.get("/downloads/log", async (c) => c.json(await db.select({ l: t.downloadLogs, doc: t.documents.title, user: t.user.email }).from(t.downloadLogs).innerJoin(t.documents, eq(t.documents.id, t.downloadLogs.documentId)).leftJoin(t.user, eq(t.user.id, t.downloadLogs.userId)).orderBy(desc(t.downloadLogs.at)).limit(500)));

adminRoutes.get("/videos", async (c) => c.json(await db.select().from(t.videos).orderBy(desc(t.videos.createdAt)).limit(500)));
adminRoutes.patch("/videos/:id", zValidator("json", z.object({ youtubeId: z.string().nullable().optional(), audience: z.string().optional(), status: z.string().optional(), pinnedHome: z.boolean().optional(), productTags: z.array(z.string()).optional() })), async (c) => {
  await db.update(t.videos).set(c.req.valid("json")).where(eq(t.videos.id, c.req.param("id")));
  return c.json({ ok: true });
});

// ---------------------------- Equipment, QR sheets and v3 fleet ----------------------------

adminRoutes.get("/equipment", async (c) => {
  const q = c.req.query("q");
  return c.json(await db.select({ e: t.equipment, biz: t.businesses.name }).from(t.equipment).leftJoin(t.businesses, eq(t.businesses.id, t.equipment.businessId)).where(q ? or(ilike(t.equipment.serial, `%${q}%`), ilike(t.businesses.name, `%${q}%`)) : undefined).orderBy(desc(t.equipment.createdAt)).limit(500));
});

/** Pre-load existing customers' printers so they just tap Claim (plan 09.1). */
adminRoutes.post("/equipment/preload", zValidator("json", z.object({ rows: z.array(z.object({ businessId: z.uuid().optional(), productId: z.uuid().optional(), model: z.string(), serial: z.string(), invoiceNo: z.string().optional(), purchaseDate: z.string().optional(), edcCode: z.string().optional() })).max(2000) })), async (c) => {
  const rows = c.req.valid("json").rows.map((r) => ({ ...r, purchaseDate: r.purchaseDate ? new Date(r.purchaseDate) : undefined, status: "preloaded", qrCode: token(9) }));
  await db.insert(t.equipment).values(rows);
  return c.json({ added: rows.length });
});

adminRoutes.post("/equipment/qr-sheet", zValidator("json", z.object({ equipmentIds: z.array(z.uuid()).min(1).max(240) })), async (c) => {
  const ids = c.req.valid("json").equipmentIds;
  const rows = await db.select({ e: t.equipment, mac: t.consolePrinters.mac }).from(t.equipment).leftJoin(t.consolePrinters, eq(t.consolePrinters.equipmentId, t.equipment.id)).where(inArray(t.equipment.id, ids));
  const pdf = await qrSheet(rows.map((r) => ({ code: r.e.qrCode!, label: `${r.e.model} · ${r.e.serial}`, mac: r.mac })), env.WEB_URL);
  const key = `generated/qr-sheets/${Date.now()}.pdf`;
  await putObject(key, pdf, "application/pdf");
  return c.json({ url: await signedGet(key, { downloadName: "INKJETPRINT QR stickers.pdf" }) });
});

/** v3: fleet view for support — ONLY businesses that turned on "Share printer status with INKJETPRINT". */
adminRoutes.get("/fleet", async (c) => {
  const printers = await db.select({ p: t.consolePrinters, biz: t.businesses.name }).from(t.consolePrinters).innerJoin(t.businesses, eq(t.businesses.id, t.consolePrinters.businessId)).where(eq(t.businesses.sharesPrinterStatus, true)).orderBy(t.businesses.name);
  // Gateways follow the same opt-in as printers: only businesses sharing printer status are visible to staff.
  const gws = await db.select({ g: t.gateways, biz: t.businesses.name }).from(t.gateways).innerJoin(t.businesses, eq(t.businesses.id, t.gateways.businessId)).where(eq(t.businesses.sharesPrinterStatus, true));
  return c.json({
    printers: printers.map((x) => ({ business: x.biz, name: x.p.name, mac: x.p.mac, model: x.p.model, status: x.p.lastStatus, lastCheckedAt: x.p.lastCheckedAt, firmware: x.p.firmware })),
    gateways: gws.map((x) => ({ business: x.biz, name: x.g.name, pcName: x.g.pcName, appVersion: x.g.appVersion, lastSeenAt: x.g.lastSeenAt, online: Boolean(x.g.lastSeenAt && Date.now() - x.g.lastSeenAt.getTime() < env.GATEWAY_OFFLINE_AFTER_SECONDS * 1000) })),
  });
});

// ---------------------------- Support tickets and returns ----------------------------

adminRoutes.get("/support", async (c) => c.json(await db.select({ s: t.supportTickets, biz: t.businesses.name }).from(t.supportTickets).innerJoin(t.businesses, eq(t.businesses.id, t.supportTickets.businessId)).orderBy(desc(t.supportTickets.createdAt)).limit(300)));
adminRoutes.patch("/support/:id", zValidator("json", z.object({ status: z.enum(["new", "in_progress", "waiting_customer", "return_approved", "resolved", "closed"]).optional(), assigneeUserId: z.string().optional(), returnApproved: z.boolean().optional(), replacementIssued: z.boolean().optional(), chargeable: z.boolean().optional(), anserRmaRef: z.string().optional(), outcome: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  const b = c.req.valid("json");
  const [tk] = await db.update(t.supportTickets).set({ ...b, updatedAt: new Date() }).where(eq(t.supportTickets.id, c.req.param("id"))).returning();
  if (!tk) notFound();
  if (tk.openedByUserId) {
    if (b.returnApproved) await notify([tk.openedByUserId], "N018", {});
    else if (b.status) await notify([tk.openedByUserId], "N017", { ticket: tk.ticketNo, status: b.status.replace("_", " ") });
  }
  await audit(a.userId, "ticket_update", "support_ticket", tk.id, null, b);
  return c.json({ ok: true });
});

// ---------------------------- Rewards, vouchers, commission ----------------------------

adminRoutes.get("/settings/:key", async (c) => {
  const a = c.get("actor");
  const key = c.req.param("key");
  if (isAdminSecretSetting(key)) requireAdmin(a);
  return c.json(await getSetting(key, null));
});
adminRoutes.put("/settings/:key", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const key = c.req.param("key");
  const value = await c.req.json();
  if (key === "rewards") {
    const errs = validateRewardSettings({ ...DEFAULT_REWARD_SETTINGS, ...(value as Partial<RewardSettings>) });
    if (errs.length) bad(errs.join(" "));
  }
  if (key === "v33") {
    // Same validation as PUT /admin/v33/settings — the generic route must not bypass the H1/H8 checks.
    const errs = validateV33Settings(resolveV33Settings(value as Partial<V33Settings>));
    if (errs.length) bad(errs.join(" "));
  }
  const before = await getSetting(key, null);
  await db.insert(t.settings).values({ key, value, updatedByUserId: a.userId }).onConflictDoUpdate({ target: t.settings.key, set: { value, updatedByUserId: a.userId, updatedAt: new Date() } });
  await audit(a.userId, "settings_update", "settings", key, before, value);
  return c.json({ ok: true });
});

adminRoutes.post("/vouchers", zValidator("json", z.object({ businessId: z.uuid(), type: z.enum(["video_ink", "video_cartridge", "video_printer", "loyalty_printer", "deal"]), percent: z.number().min(0.01).max(0.9), months: z.number().int().min(1).max(24), reason: z.string() })), async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const b = c.req.valid("json");
  const [v] = await db.insert(t.vouchers).values({ businessId: b.businessId, type: b.type, percent: String(b.percent), source: "admin", expiresAt: addMonths(new Date(), b.months) }).returning();
  await audit(a.userId, "voucher_issue", "voucher", v!.id, null, b);
  return c.json(v, 201);
});
adminRoutes.post("/vouchers/:id/reverse", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  await db.update(t.vouchers).set({ reversedAt: new Date() }).where(eq(t.vouchers.id, c.req.param("id")));
  await audit(a.userId, "voucher_reverse", "voucher", c.req.param("id"));
  return c.json({ ok: true });
});

adminRoutes.get("/commissions", async (c) => {
  requireAdmin(c.get("actor"));
  return c.json(await db.select({ e: t.commissionEntries, agent: t.businesses.name }).from(t.commissionEntries).innerJoin(t.businesses, eq(t.businesses.id, t.commissionEntries.agentBusinessId)).orderBy(desc(t.commissionEntries.createdAt)));
});
adminRoutes.post("/commissions/:id/:action", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const action = c.req.param("action");
  if (!["approve", "paid", "claw_back"].includes(action)) bad("Unknown action");
  const status = action === "approve" ? "approved" : action === "paid" ? "paid" : "clawed_back";
  const [e] = await db.update(t.commissionEntries).set({ status, statementMonth: new Date().toISOString().slice(0, 7) }).where(eq(t.commissionEntries.id, c.req.param("id"))).returning();
  if (e) {
    const users = (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, e.agentBusinessId))).map((x) => x.u);
    await notify(users, "N030", { amount: `$${(e.amountCents / 100).toFixed(2)}`, deal: e.quoteId?.slice(0, 8), state: status });
  }
  await audit(a.userId, `commission_${action}`, "commission", c.req.param("id"));
  return c.json({ ok: true });
});

// ---------------------------- Agent news and push campaigns ----------------------------

adminRoutes.post("/agent-news", zValidator("json", z.object({ title: z.string(), body: z.string(), link: z.string().optional(), publish: z.boolean().default(true) })), async (c) => {
  const b = c.req.valid("json");
  const [n] = await db.insert(t.agentNews).values({ title: b.title, body: b.body, link: b.link, publishedAt: b.publish ? new Date() : null }).returning();
  if (b.publish) {
    const agents = (await db.select({ u: t.members.userId }).from(t.members).innerJoin(t.businesses, eq(t.businesses.id, t.members.businessId)).where(inArray(t.businesses.type, ["agent", "distributor"]))).map((x) => x.u);
    await notify(agents, "N031", { title: b.title, summary: b.body.slice(0, 100) });
  }
  return c.json(n, 201);
});

adminRoutes.get("/campaigns", async (c) => c.json(await db.select().from(t.campaigns).orderBy(desc(t.campaigns.createdAt))));
adminRoutes.post("/campaigns", zValidator("json", z.object({ title: z.string(), text: z.string(), link: z.string().optional(), imageKey: z.string().optional(), segment: z.record(z.string(), z.unknown()).default({}), channels: z.array(z.enum(["push", "email"])).default(["push"]), scheduleAt: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  const b = c.req.valid("json");
  const [row] = await db.insert(t.campaigns).values({ ...b, scheduleAt: b.scheduleAt ? new Date(b.scheduleAt) : null, status: b.scheduleAt ? "scheduled" : "draft", createdByUserId: a.userId }).returning();
  return c.json(row, 201);
});
adminRoutes.post("/campaigns/:id/send", async (c) => {
  const a = c.get("actor");
  requireAdmin(a); // staff draft, admin sends (plan roles)
  await db.update(t.campaigns).set({ status: "sending" }).where(eq(t.campaigns.id, c.req.param("id")));
  await enqueue("schedule", { kind: `campaign:${c.req.param("id")}` });
  return c.json({ ok: true });
});

// ---------------------------- Staff, audit and integrations ----------------------------

adminRoutes.get("/staff", async (c) => {
  requireAdmin(c.get("actor"));
  return c.json(await db.select({ s: t.staff, name: t.user.name, email: t.user.email }).from(t.staff).innerJoin(t.user, eq(t.user.id, t.staff.userId)));
});
adminRoutes.post("/staff", zValidator("json", z.object({ email: z.string(), role: z.enum(["staff", "admin"]), areas: z.array(z.string()).default([]) })), async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const b = c.req.valid("json");
  const [u] = await db.select().from(t.user).where(eq(t.user.email, b.email.toLowerCase()));
  if (!u) bad("Ask them to create an account first, then add them here.");
  await db.insert(t.staff).values({ userId: u.id, role: b.role, areas: b.areas }).onConflictDoUpdate({ target: t.staff.userId, set: { role: b.role, areas: b.areas } });
  await audit(a.userId, "staff_set", "user", u.id, null, b);
  return c.json({ ok: true });
});
adminRoutes.get("/audit", async (c) => {
  requireAdmin(c.get("actor"));
  return c.json(await db.select().from(t.auditLog).orderBy(desc(t.auditLog.at)).limit(500));
});

adminRoutes.get("/integrations", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const xero = await xeroDemoReadiness();
  const stripe = stripeReadiness();
  // Persist OAuth state so the callback can verify CSRF (Agent 01 security batch).
  const state = token(24);
  await db
    .insert(t.settings)
    .values({ key: "xero_oauth_state", value: { state, expiresAt: Date.now() + 10 * 60_000 }, updatedByUserId: a.userId })
    .onConflictDoUpdate({ target: t.settings.key, set: { value: { state, expiresAt: Date.now() + 10 * 60_000 }, updatedByUserId: a.userId, updatedAt: new Date() } });
  return c.json({
    xero: {
      connected: xero.tokensPresent,
      connectUrl: xeroConnectUrl(state),
      demo: xero,
    },
    stripe: {
      configured: stripe.configured,
      testMode: stripe.testMode,
      readiness: stripe,
    },
    abn: { configured: Boolean(env.ABR_GUID) },
    youtube: { configured: Boolean(env.YOUTUBE_API_KEY && env.YOUTUBE_CHANNEL_ID) },
    push: { configured: Boolean(env.EXPO_ACCESS_TOKEN) },
  });
});
adminRoutes.post("/integrations/xero/sync-items", async (c) => {
  requireAdmin(c.get("actor"));
  await enqueue("xero", { kind: "sync_items" });
  return c.json({ ok: true });
});

adminRoutes.get("/reports/summary", async (c) => {
  requireAdmin(c.get("actor"));
  const n = sql<number>`count(*)::int`;
  const since = addDays(new Date(), -30);
  return c.json({
    signups30d: (await db.select({ n }).from(t.businesses).where(gt(t.businesses.createdAt, since)))[0]?.n,
    quotes30d: (await db.select({ n }).from(t.quotes).where(gt(t.quotes.createdAt, since)))[0]?.n,
    accepted30d: (await db.select({ n }).from(t.quotes).where(and(gt(t.quotes.createdAt, since), inArray(t.quotes.status, ["accepted", "invoiced", "paid"]))))[0]?.n,
    declineReasons: await db.select({ reason: t.quotes.declineReason, n }).from(t.quotes).where(and(eq(t.quotes.status, "declined"), gt(t.quotes.createdAt, since))).groupBy(t.quotes.declineReason),
    printersRegistered: (await db.select({ n }).from(t.equipment).where(eq(t.equipment.status, "active")))[0]?.n,
    consolePrinters: (await db.select({ n }).from(t.consolePrinters))[0]?.n,
    gateways: (await db.select({ n }).from(t.gateways).where(isNull(t.gateways.offlineAlertSentAt)))[0]?.n,
  });
});

// ---------------------------- v3: installed base and mailing list (decisions 50, 54) ----------------------------

/**
 * Every ANSER printer we know about, by model: how many are registered, in warranty, out of warranty, on the
 * 12-month app extension, and still unclaimed. This is the "old printers in service" picture the extension builds.
 */
adminRoutes.get("/installed-base", async (c) => {
  const now = new Date();
  const rows = await db
    .select({ e: t.equipment, family: t.products.modelFamily, biz: t.businesses.name, state: t.businesses.state })
    .from(t.equipment)
    .leftJoin(t.products, eq(t.products.id, t.equipment.productId))
    .leftJoin(t.businesses, eq(t.businesses.id, t.equipment.businessId))
    .limit(20000);
  type Agg = { model: string; family: string; total: number; registered: number; inWarranty: number; outOfWarranty: number; onExtension: number; unclaimed: number; ageYearsSum: number; ageN: number; firmware: Record<string, number> };
  const by = new Map<string, Agg>();
  for (const r of rows) {
    const fam = warrantyFamily(r.family, r.e.model);
    const key = r.e.model;
    const g = by.get(key) ?? { model: r.e.model, family: fam, total: 0, registered: 0, inWarranty: 0, outOfWarranty: 0, onExtension: 0, unclaimed: 0, ageYearsSum: 0, ageN: 0, firmware: {} };
    g.total++;
    if (r.e.status === "active") g.registered++;
    if (r.e.status === "preloaded" || !r.e.businessId) g.unclaimed++;
    if (r.e.warrantyEndsOn && r.e.warrantyEndsOn > now) g.inWarranty++;
    else if (r.e.status === "active") g.outOfWarranty++;
    if (r.e.appExtensionGivenAt && r.e.warrantyEndsOn && r.e.warrantyEndsOn > now) g.onExtension++;
    const start = r.e.purchaseDate ?? r.e.installDate;
    if (start) {
      g.ageYearsSum += (now.getTime() - start.getTime()) / (365.25 * 864e5);
      g.ageN++;
    }
    if (r.e.firmwareRead) g.firmware[r.e.firmwareRead] = (g.firmware[r.e.firmwareRead] ?? 0) + 1;
    by.set(key, g);
  }
  // Extensions ending in the next 90 days — the natural moment to offer an upgrade or trade-in.
  const ending = rows
    .filter((r) => r.e.appExtensionGivenAt && r.e.warrantyEndsOn && r.e.warrantyEndsOn > now && r.e.warrantyEndsOn.getTime() - now.getTime() < 90 * 864e5)
    .map((r) => ({ id: r.e.id, business: r.biz, model: r.e.model, serial: r.e.serial, endsOn: r.e.warrantyEndsOn }));
  return c.json({
    models: [...by.values()].map((g) => ({ ...g, avgAgeYears: g.ageN ? Math.round((g.ageYearsSum / g.ageN) * 10) / 10 : null, ageYearsSum: undefined, ageN: undefined })).sort((a, b) => b.total - a.total),
    extensionsEndingSoon: ending,
  });
});

adminRoutes.get("/mailing-list", async (c) => {
  const rows = await db.select().from(t.mailingList).orderBy(desc(t.mailingList.consentAt)).limit(5000);
  if (c.req.query("format") === "csv") {
    requireAdmin(c.get("actor"));
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const live = rows.filter((r) => r.confirmedAt && !r.unsubscribedAt);
    const csv = ["email,name,business,source,interests,consent_at,confirmed_at", ...live.map((r) => [r.email, r.name, r.businessName, r.source, r.interests.join("|"), r.consentAt.toISOString(), r.confirmedAt?.toISOString()].map(esc).join(","))].join("\n");
    await audit(c.get("actor").userId, "mailing_list_export", "mailing_list", null, null, { count: live.length });
    return c.body(csv, 200, { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="inkjetprint-mailing-list-${new Date().toISOString().slice(0, 10)}.csv"` });
  }
  return c.json({
    total: rows.length,
    subscribed: rows.filter((r) => r.confirmedAt && !r.unsubscribedAt).length,
    pending: rows.filter((r) => !r.confirmedAt && !r.unsubscribedAt).length,
    unsubscribed: rows.filter((r) => r.unsubscribedAt).length,
    latest: rows.slice(0, 200).map((r) => ({ email: r.email, name: r.name, businessName: r.businessName, source: r.source, status: r.unsubscribedAt ? "unsubscribed" : r.confirmedAt ? "subscribed" : "pending", consentAt: r.consentAt })),
  });
});
