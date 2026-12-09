/** Prices, quotes (Get my price, reorder, catalogue), POs, RFQs, uploads, trials, sample prints, trade-ins and payments. */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import { can, DEFAULT_REWARD_SETTINGS, quarterKey, redactMoneyFields, type QuoteSummary, type RewardSettings } from "@ijp/shared";
import { db, t } from "../db";
import { requireApproved, requireBusiness, requireCan, requireUser, requireVerifiedEmail, type AppEnv, type Caller } from "../lib/context";
import { notify, staffUserIds } from "../lib/notify";
import { enqueue, hit } from "../lib/queue";
import { isQuoteOpenStatus, withoutStaffQuoteFields } from "../lib/security";
import { ownsUploadKey, presignUpload, signedGet } from "../lib/storage";
import { withDbTransaction } from "../lib/db-tx";
import { audit, bad, getSetting, nextNumber, notFound } from "../lib/util";
import { priceQuote, priceViews } from "../services/pricing";
import { chargeSaved, createSetupIntent, savePaymentMethod, stripeReadiness } from "../services/stripe";

function trackingUrl(carrier: string | null | undefined, trackingNo: string | null | undefined): string | null {
  if (!carrier || !trackingNo) return null;
  const c = carrier.toLowerCase();
  const n = encodeURIComponent(trackingNo);
  if (c.includes("australia post") || c === "auspost") return `https://auspost.com.au/mypost/track/details/${n}`;
  if (c.includes("startrack")) return `https://startrack.com.au/track/details/${n}`;
  if (c.includes("tnt")) return `https://www.tnt.com/express/en_au/site/shipping-tools/tracking.html?searchType=con&cons=${n}`;
  return null;
}

export const salesRoutes = new Hono<AppEnv>();

const Items = z.array(z.object({ productId: z.uuid(), qty: z.number().int().min(1).max(999) })).min(1).max(50);

salesRoutes.post("/prices", zValidator("json", z.object({ productIds: z.array(z.uuid()).max(200) })), async (c) => {
  return c.json(await priceViews(c.get("actor"), c.req.valid("json").productIds));
});

salesRoutes.post("/uploads/presign", zValidator("json", z.object({ purpose: z.enum(["po", "rfq", "ticket", "video", "trade_in", "trial", "registration", "chat", "lead"]), fileName: z.string(), contentType: z.string() })), async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const b = c.req.valid("json");
  if (!(await hit(`upload:${a.userId}`, 200, 3600))) bad("Too many uploads. Try again later.");
  return c.json(await presignUpload(b.purpose, a.userId, b.fileName, b.contentType));
});

function summary(q: typeof t.quotes.$inferSelect, names: Record<string, string>, showMoney: boolean): QuoteSummary {
  const first = q.requestedItems[0];
  const more = q.requestedItems.length - 1;
  return {
    id: q.id, requestNo: q.requestNo, xeroNumber: q.xeroQuoteNumber, status: q.status as QuoteSummary["status"], route: q.route, source: q.source,
    totalCents: showMoney ? q.totalCents : null, createdAt: q.createdAt.toISOString(), expiresAt: q.expiresAt?.toISOString() ?? null,
    itemsLabel: first ? `${first.qty} × ${names[first.productId] ?? "item"}${more > 0 ? ` + ${more} more` : ""}` : "RFQ",
  };
}

/** Commerce-path money gate — owners/purchasers with permission, agents, distributors, staff. */
function maySeeQuoteMoney(a: Caller): boolean {
  return can(a, "see_prices");
}

const QuoteInput = z.object({
  source: z.enum(["catalogue", "get_my_price", "reorder", "team_request", "agent", "trade_in"]),
  items: Items, siteId: z.uuid().optional(), voucherIds: z.array(z.uuid()).default([]), tradeInId: z.uuid().optional(),
  useReferralCredit: z.boolean().default(false), notes: z.string().max(2000).optional(), forBusinessId: z.uuid().optional(),
});
type QuoteInputT = z.infer<typeof QuoteInput>;

/** Create a quote request. Auto route → Xero quote sent within seconds; review route → draft for the quote queue. */
export async function createQuoteFor(a: Caller, b: QuoteInputT) {
  requireVerifiedEmail(a);
  requireBusiness(a);
  requireCan(a, "request_quote");
  const rewards = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
  if (!(await hit(`quote:${a.businessId}:${new Date().toISOString().slice(0, 10)}`, rewards.quoteRateLimitPerDay, 86400))) {
    await notify(await staffUserIds("quotes"), "N-RATE", { business: a.businessName }, { fallback: { title: "Unusual quote activity", text: "{business} hit the daily quote limit.", channels: "Push" } });
    bad("You've reached today's quote limit. Call us on 0402 028 140 and we'll help straight away.");
  }
  // Agents request for a registered lead's business; the quote goes to the customer, not the agent.
  let businessId = a.businessId;
  let agentBusinessId: string | undefined;
  if (b.source === "agent") {
    requireCan(a, "agent_leads");
    if (!b.forBusinessId) bad("Choose the customer for this quote.");
    const [lead] = await db.select().from(t.leads).where(and(eq(t.leads.agentBusinessId, a.businessId), eq(t.leads.linkedBusinessId, b.forBusinessId), eq(t.leads.status, "accepted")));
    if (!lead) bad("Register this customer as a lead first.");
    businessId = b.forBusinessId;
    agentBusinessId = a.businessId;
  } else {
    const [biz] = await db.select({ agent: t.businesses.linkedAgentId }).from(t.businesses).where(eq(t.businesses.id, businessId));
    agentBusinessId = biz?.agent ?? undefined;
  }
  const site = b.siteId ? (await db.select().from(t.sites).where(and(eq(t.sites.id, b.siteId), eq(t.sites.businessId, businessId))))[0] : undefined;
  const priced = await priceQuote({ businessId, items: b.items, voucherIds: b.voucherIds, tradeInId: b.tradeInId, useReferralCredit: b.useReferralCredit, postcode: site?.postcode, source: b.source, accountApproved: a.approved });
  const requestNo = await nextNumber("APP");
  const [q] = await db
    .insert(t.quotes)
    .values({
      requestNo, businessId, requesterUserId: a.userId, siteId: site?.id, source: b.source, route: priced.route, routeReasons: priced.reasons,
      status: "requested", requestedItems: b.items, lines: priced.built?.lines, subtotalCents: priced.built?.subtotalCents, gstCents: priced.built?.gstCents,
      totalCents: priced.built?.totalCents, voucherIds: b.voucherIds, tradeInId: b.tradeInId, agentBusinessId, notes: b.notes,
    })
    .returning();
  if (b.voucherIds.length) await db.update(t.vouchers).set({ usedOnQuoteId: q!.id, usedAt: new Date() }).where(inArray(t.vouchers.id, b.voucherIds));
  await enqueue("xero", { kind: "create_quote", quoteId: q!.id });
  if (priced.route === "review") {
    await notify([a.userId], "N003", { request_no: requestNo });
    await notify(await staffUserIds("quotes"), "N004", { business: a.businessName, items: `${b.items.length} item(s)` }, { link: `/admin/quotes/${q!.id}` });
  }
  await audit(a.userId, "quote_request", "quote", q!.id, null, { route: priced.route, reasons: priced.reasons });
  // Auto quotes still limited by quoteRoute; customer copy never reveals staff reasons.
  const customerReasons = priced.route === "review" ? ["We'll check and send your quote today."] : [];
  return {
    id: q!.id,
    requestNo,
    route: priced.route,
    reasons: customerReasons,
    totalCents: maySeeQuoteMoney(a) ? priced.built?.totalCents ?? null : null,
  };
}

salesRoutes.post("/quotes", zValidator("json", QuoteInput), async (c) => c.json(await createQuoteFor(c.get("actor"), c.req.valid("json")), 201));

/** "Get my price" on a printer: an instant Xero quote at the customer's price. */
salesRoutes.post("/quotes/get-my-price", zValidator("json", z.object({ productId: z.uuid(), siteId: z.uuid().optional() })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "get_my_price");
  const b = c.req.valid("json");
  const [p] = await db.select().from(t.products).where(eq(t.products.id, b.productId));
  if (!p || p.priceDisplayMode !== "price_on_request") bad("Request a quote for this item instead.");
  return c.json(await createQuoteFor(a, QuoteInput.parse({ source: "get_my_price", items: [{ productId: b.productId, qty: 1 }], siteId: b.siteId })), 201);
});

salesRoutes.get("/quotes", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!maySeeQuoteMoney(a) && a.role !== "agent") return c.json([]);
  const where = a.role === "agent" ? eq(t.quotes.agentBusinessId, a.businessId) : eq(t.quotes.businessId, a.businessId);
  const rows = await db.select().from(t.quotes).where(where).orderBy(desc(t.quotes.createdAt)).limit(200);
  const ids = [...new Set(rows.flatMap((q) => q.requestedItems.map((i) => i.productId)))];
  const names = ids.length ? Object.fromEntries((await db.select({ id: t.products.id, name: t.products.name }).from(t.products).where(inArray(t.products.id, ids))).map((p) => [p.id, p.name])) : {};
  const showMoney = maySeeQuoteMoney(a);
  return c.json(rows.map((q) => summary(q, names, showMoney)));
});

salesRoutes.get("/quotes/:id", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, c.req.param("id")));
  const mine = q && (q.businessId === a.businessId || q.agentBusinessId === a.businessId);
  if (!q || !mine) notFound();
  if (!maySeeQuoteMoney(a) && q.agentBusinessId !== a.businessId) bad("Ask your manager for this quote.");
  if (!q.viewedAt && q.businessId === a.businessId) await db.update(t.quotes).set({ viewedAt: new Date(), status: q.status === "sent" ? "viewed" : q.status }).where(eq(t.quotes.id, q.id));
  const pdfUrl = q.pdfKey ? await signedGet(q.pdfKey, { downloadName: `${q.xeroQuoteNumber ?? q.requestNo}.pdf` }) : null;
  if (!maySeeQuoteMoney(a)) {
    // Agents without see_prices should not occur (roles grant it); still redact as defence in depth.
    return c.json({ ...withoutStaffQuoteFields(redactMoneyFields(q)), pdfUrl: null, lines: null });
  }
  // Staff routing reasons and assignment are internal — never sent to the customer or agent.
  return c.json({ ...withoutStaffQuoteFields(q), pdfUrl });
});

/** Accept: name, position, PO number and/or PO file, then pay (saved card, BECS, Xero link or account terms). */
salesRoutes.post(
  "/quotes/:id/accept",
  zValidator(
    "json",
    z.object({
      name: z.string().min(2),
      position: z.string().min(2),
      poNumber: z.string().optional(),
      poFileKey: z.string().optional(),
      /** Customer-entered PO total (inc GST cents). Warns when it differs from quote total. */
      poAmountCents: z.number().int().nonnegative().optional(),
      acknowledgePoMismatch: z.boolean().optional(),
      pay: z.enum(["card", "becs", "xero_link", "terms"]),
      paymentMethodId: z.uuid().optional(),
    }),
  ),
  async (c) => {
    const a = c.get("actor");
    requireApproved(a);
    requireCan(a, "accept_and_pay");
    const b = c.req.valid("json");
    const quoteId = c.req.param("id");
    const [q] = await db.select().from(t.quotes).where(and(eq(t.quotes.id, quoteId), eq(t.quotes.businessId, a.businessId)));
    if (!q) notFound();
    if (q.status === "accepted" || q.status === "invoiced" || q.status === "paid") {
      const [existing] = await db.select().from(t.orders).where(eq(t.orders.quoteId, q.id)).orderBy(desc(t.orders.createdAt)).limit(1);
      if (existing) return c.json({ ok: true, orderId: existing.id, idempotent: true });
    }
    if (!isQuoteOpenStatus(q.status)) bad("This quote can't be accepted now.");
    if (q.expiresAt && q.expiresAt < new Date()) bad("This quote has expired. Tap Re-request for current pricing.");
    if (b.poFileKey && !ownsUploadKey(b.poFileKey, a.userId)) bad("Upload the PO again.");
    const [biz] = await db.select().from(t.businesses).where(eq(t.businesses.id, a.businessId));
    if (!biz!.paymentMethodsAllowed.includes(b.pay === "becs" ? "becs" : b.pay)) bad("That payment method isn't set up for your account.");
    const total = q.totalCents ?? 0;
    if (b.poAmountCents != null && total > 0 && Math.abs(b.poAmountCents - total) > 1 && !b.acknowledgePoMismatch) {
      return c.json(
        {
          ok: false,
          code: "po_total_mismatch",
          message: "The PO total doesn't match this quote. Check the figures, or confirm you want to continue.",
          quoteTotalCents: total,
          poAmountCents: b.poAmountCents,
        },
        409,
      );
    }
    if ((b.pay === "card" || b.pay === "becs") && a.settings.payLimitCents != null && total > a.settings.payLimitCents) bad("This is over your pay limit. It's been sent to your manager.");
    const rewards = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
    if (b.pay === "card" && total > (biz!.cardLimitCents ?? rewards.cardLimitCents)) bad("Over the card limit for one order. Please pay by BECS direct debit, bank transfer or PO.");

    // Resolve the saved card / bank account BEFORE the quote transitions, so a missing or foreign
    // payment method can't leave an accepted quote with an unpaid order and a Xero accept queued.
    let pm: typeof t.paymentMethods.$inferSelect | undefined;
    if (b.pay === "card" || b.pay === "becs") {
      [pm] = b.paymentMethodId ? await db.select().from(t.paymentMethods).where(and(eq(t.paymentMethods.id, b.paymentMethodId), eq(t.paymentMethods.businessId, a.businessId))) : [];
      if (!pm) bad("Choose a saved card or bank account.");
    }

    // Atomic-ish transition (true SQL tx on node-pg; optimistic status guard on neon-http).
    const accepted = await withDbTransaction(async (tx) => {
      const [row] = await tx
        .update(t.quotes)
        .set({ status: "accepted", acceptedAt: new Date(), acceptedByName: b.name, acceptedPosition: b.position, poNumber: b.poNumber, poFileKey: b.poFileKey, updatedAt: new Date() })
        .where(and(eq(t.quotes.id, q.id), inArray(t.quotes.status, ["sent", "viewed"])))
        .returning();
      if (!row) return null;
      if (q.voucherIds.some(Boolean)) {
        const vs = await tx.select().from(t.vouchers).where(inArray(t.vouchers.id, q.voucherIds));
        if (vs.some((v) => v.type === "loyalty_printer")) {
          await tx.update(t.loyaltyCounters).set({ lastRedemptionQuarter: quarterKey(new Date()) }).where(eq(t.loyaltyCounters.businessId, a.businessId));
        }
      }
      const [order] = await tx.insert(t.orders).values({ quoteId: q.id, businessId: a.businessId, paymentMethod: b.pay }).returning();
      return { quote: row, order: order! };
    });

    if (!accepted) {
      const [existing] = await db.select().from(t.orders).where(eq(t.orders.quoteId, q.id)).orderBy(desc(t.orders.createdAt)).limit(1);
      if (existing) return c.json({ ok: true, orderId: existing.id, idempotent: true });
      bad("This quote can't be accepted now.");
    }

    await enqueue("xero", { kind: "accept_quote", quoteId: q.id });

    if (pm) {
      try {
        const pi = await chargeSaved(
          a.businessId,
          pm.stripePaymentMethodId,
          total,
          `${q.xeroQuoteNumber ?? q.requestNo} — ${biz!.name}`,
          { quoteId: q.id, orderId: accepted.order.id },
          {
            idempotencyKey: `quote-accept:${q.id}`,
            paymentMethodTypes: b.pay === "becs" ? ["au_becs_debit"] : ["card"],
          },
        );
        await db.update(t.orders).set({ stripePaymentIntentId: pi.id, status: pi.status === "succeeded" ? "paid" : "awaiting_payment" }).where(eq(t.orders.id, accepted.order.id));
      } catch (e) {
        console.error("quote accept: Stripe charge failed", { quoteId: q.id, orderId: accepted.order.id, error: e instanceof Error ? e.message : String(e) });
        await db.update(t.orders).set({ status: "payment_failed" }).where(eq(t.orders.id, accepted.order.id));
        await notify([a.userId], "N010", { INV: q.xeroQuoteNumber ?? q.requestNo });
        return c.json({ ok: false, orderId: accepted.order.id, message: "The card couldn't be charged. We'll send the invoice link instead." }, 402);
      }
    }
    await notify(await staffUserIds("quotes"), "N008", { business: biz!.name, QU: q.xeroQuoteNumber ?? q.requestNo, po: b.poNumber ?? "—" });
    await audit(a.userId, "quote_accept", "quote", q.id, null, { pay: b.pay, orderId: accepted.order.id, poNumber: b.poNumber ?? null });
    return c.json({ ok: true, orderId: accepted.order.id });
  },
);

salesRoutes.post("/quotes/:id/cancel", zValidator("json", z.object({ reason: z.string().min(2).max(500) })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "request_quote");
  const [q] = await db.select().from(t.quotes).where(and(eq(t.quotes.id, c.req.param("id")), eq(t.quotes.businessId, a.businessId)));
  if (!q) notFound();
  if (!["requested", "draft", "sent", "viewed"].includes(q.status)) bad("This quote can't be cancelled now.");
  const [cancelled] = await db
    .update(t.quotes)
    .set({ status: "cancelled", declineNote: c.req.valid("json").reason, updatedAt: new Date() })
    .where(and(eq(t.quotes.id, q.id), inArray(t.quotes.status, ["requested", "draft", "sent", "viewed"])))
    .returning();
  if (!cancelled) bad("This quote can't be cancelled now.");
  if (q.voucherIds.length) await db.update(t.vouchers).set({ usedOnQuoteId: null, usedAt: null }).where(inArray(t.vouchers.id, q.voucherIds));
  if (q.xeroQuoteId) await enqueue("xero", { kind: "decline_quote", quoteId: q.id }, { jobId: `xero-decline-${q.id}` });
  await audit(a.userId, "quote_cancel", "quote", q.id, null, c.req.valid("json"));
  return c.json({ ok: true });
});

salesRoutes.post("/quotes/:id/decline", zValidator("json", z.object({ reason: z.enum(["price", "timing", "product", "elsewhere", "other"]), note: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "accept_and_pay");
  const b = c.req.valid("json");
  const [q] = await db.select().from(t.quotes).where(and(eq(t.quotes.id, c.req.param("id")), eq(t.quotes.businessId, a.businessId)));
  if (!q) notFound();
  if (!isQuoteOpenStatus(q.status)) bad("This quote can't be declined now.");

  const [declined] = await db
    .update(t.quotes)
    .set({ status: "declined", declineReason: b.reason, declineNote: b.note, updatedAt: new Date() })
    .where(and(eq(t.quotes.id, q.id), inArray(t.quotes.status, ["sent", "viewed"])))
    .returning();
  if (!declined) bad("This quote can't be declined now.");

  // Only release vouchers when we successfully declined an open quote (never on accepted/paid).
  if (q.voucherIds.length) await db.update(t.vouchers).set({ usedOnQuoteId: null, usedAt: null }).where(inArray(t.vouchers.id, q.voucherIds));
  if (q.xeroQuoteId) await enqueue("xero", { kind: "decline_quote", quoteId: q.id }, { jobId: `xero-decline-${q.id}` });
  if (b.reason === "price") await notify(await staffUserIds("quotes"), "N-DECLINE-PRICE", { business: a.businessName, QU: q.xeroQuoteNumber }, { fallback: { title: "Call {business}", text: "Declined {QU} on price.", channels: "Push" } });
  return c.json({ ok: true });
});

salesRoutes.post("/quotes/:id/rerequest", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const [q] = await db.select().from(t.quotes).where(and(eq(t.quotes.id, c.req.param("id")), eq(t.quotes.businessId, a.businessId)));
  if (!q) notFound();
  return c.json(await createQuoteFor(a, QuoteInput.parse({ source: q.source === "get_my_price" ? "get_my_price" : "catalogue", items: q.requestedItems, siteId: q.siteId ?? undefined })), 201);
});

// ---------------------------- RFQs and POs -------------------------------

salesRoutes.post(
  "/rfqs",
  zValidator("json", z.object({ category: z.string(), description: z.string().min(5), fields: z.record(z.string(), z.string()).default({}), fileKeys: z.array(z.string()).max(30).default([]), poWithoutQuote: z.boolean().default(false), forBusinessId: z.uuid().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireVerifiedEmail(a);
    requireBusiness(a);
    const b = c.req.valid("json");
    if (b.fileKeys.some((k) => !ownsUploadKey(k, a.userId))) bad("Upload the files again.");
    let businessId = a.businessId;
    if (a.role === "agent" && b.forBusinessId) {
      // Same rule as agent quotes: only for a customer the agent registered as an accepted lead.
      const [lead] = await db.select({ id: t.leads.id }).from(t.leads).where(and(eq(t.leads.agentBusinessId, a.businessId), eq(t.leads.linkedBusinessId, b.forBusinessId), eq(t.leads.status, "accepted")));
      if (!lead) bad("Register this customer as a lead first.");
      businessId = b.forBusinessId;
    }
    const [r] = await db.insert(t.rfqs).values({ businessId, requesterUserId: a.userId, category: b.category, description: b.description, fields: b.fields, fileKeys: b.fileKeys, isPoWithoutQuote: b.poWithoutQuote, agentBusinessId: a.role === "agent" ? a.businessId : undefined }).returning();
    await notify(await staffUserIds("quotes"), "N-RFQ", { business: a.businessName, category: b.category }, { fallback: { title: "New RFQ: {category}", text: "{business} uploaded an RFQ.", channels: "Push, email" }, link: `/admin/rfqs/${r!.id}` });
    return c.json(r, 201);
  },
);

salesRoutes.get("/rfqs", async (c) => {
  const a = c.get("actor");
  requireVerifiedEmail(a);
  requireBusiness(a);
  return c.json(await db.select().from(t.rfqs).where(eq(t.rfqs.businessId, a.businessId)).orderBy(desc(t.rfqs.createdAt)));
});

// ---------------------------- Trials, sample prints, printer requests ------

salesRoutes.get("/trials", async (c) => {
  const a = c.get("actor");
  requireVerifiedEmail(a);
  requireBusiness(a);
  const rows = await db.select().from(t.trials).where(eq(t.trials.businessId, a.businessId)).orderBy(desc(t.trials.createdAt));
  return c.json(
    rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      status: r.status,
      productId: r.productId,
      unitSerial: r.unitSerial,
      startsOn: r.startsOn?.toISOString() ?? null,
      dueOn: r.dueOn?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      details: r.details,
    })),
  );
});

salesRoutes.post(
  "/trials",
  zValidator("json", z.object({ kind: z.enum(["printer_request", "trial", "sample_print"]), productId: z.uuid().optional(), details: z.record(z.string(), z.string()).default({}), mediaKeys: z.array(z.string()).default([]), agreementVersion: z.string().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireVerifiedEmail(a);
    requireBusiness(a);
    const b = c.req.valid("json");
    if (b.mediaKeys.some((k) => !ownsUploadKey(k, a.userId))) bad("Upload the files again.");
    if (b.kind === "trial") {
      if (!b.agreementVersion) bad("Please accept the trial agreement.");
      const active = await db.select().from(t.trials).where(and(eq(t.trials.businessId, a.businessId), eq(t.trials.kind, "trial"), inArray(t.trials.status, ["requested", "approved", "dispatched", "active", "due"])));
      if (active.length) bad("You already have a trial running. Call us if you'd like another model.");
    }
    const [r] = await db.insert(t.trials).values({ businessId: a.businessId, requesterUserId: a.userId, ...b }).returning();
    await notify(await staffUserIds("trials"), "N-TRIAL", { business: a.businessName, kind: b.kind.replace("_", " ") }, { fallback: { title: "New {kind}", text: "{business} — check the approvals inbox.", channels: "Push" } });
    await audit(a.userId, "trial_request", "trial", r!.id, null, { kind: b.kind });
    return c.json(r, 201);
  },
);

salesRoutes.post(
  "/trade-ins",
  zValidator("json", z.object({ brand: z.string(), model: z.string(), year: z.number().int().optional(), serial: z.string().optional(), condition: z.string().optional(), whatItPrints: z.string().optional(), reason: z.string().optional(), mediaKeys: z.array(z.string()).min(3), ownershipConfirmed: z.literal(true), noFinanceConfirmed: z.literal(true) })),
  async (c) => {
    const a = c.get("actor");
    requireApproved(a);
    if (c.req.valid("json").mediaKeys.some((k) => !ownsUploadKey(k, a.userId))) bad("Upload the photos again.");
    const [r] = await db.insert(t.tradeIns).values({ businessId: a.businessId, ...c.req.valid("json") }).returning({ id: t.tradeIns.id, status: t.tradeIns.status });
    return c.json(r, 201); // offer value is never returned — it appears on the reviewed quote
  },
);

// ---------------------------- Payments ----------------------------------

salesRoutes.post("/payments/setup-intent", zValidator("json", z.object({ kind: z.enum(["card", "au_becs_debit"]) })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "manage_saved_cards");
  const ready = stripeReadiness();
  if (!ready.configured) bad("Card payments aren't set up yet. Pay by invoice link or call us on 0402 028 140.");
  return c.json(await createSetupIntent(a.businessId, c.req.valid("json").kind));
});

salesRoutes.post("/payments/methods", zValidator("json", z.object({ stripePaymentMethodId: z.string() })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "manage_saved_cards");
  await savePaymentMethod(a.businessId, c.req.valid("json").stripePaymentMethodId, a.userId);
  return c.json({ ok: true });
});

salesRoutes.get("/payments/methods", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!a.settings.canPay && a.role !== "owner") return c.json([]);
  const rows = await db.select().from(t.paymentMethods).where(eq(t.paymentMethods.businessId, a.businessId));
  return c.json(rows.map((r) => ({ id: r.id, type: r.type, brand: r.brand, last4: r.last4, expMonth: r.expMonth, expYear: r.expYear, isDefault: r.isDefault })));
});

salesRoutes.delete("/payments/methods/:id", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "manage_saved_cards");
  await db.delete(t.paymentMethods).where(and(eq(t.paymentMethods.id, c.req.param("id")), eq(t.paymentMethods.businessId, a.businessId)));
  return c.json({ ok: true });
});

// ---------------------------- Orders (from accepted quotes) ----------------

salesRoutes.get("/orders", async (c) => {
  const a = c.get("actor");
  requireVerifiedEmail(a);
  requireBusiness(a);
  const rows = await db
    .select({ o: t.orders, q: t.quotes })
    .from(t.orders)
    .innerJoin(t.quotes, eq(t.quotes.id, t.orders.quoteId))
    .where(eq(t.orders.businessId, a.businessId))
    .orderBy(desc(t.orders.createdAt))
    .limit(100);
  const showMoney = maySeeQuoteMoney(a);
  return c.json(
    rows.map(({ o, q }) => ({
      id: o.id,
      status: o.status,
      paymentMethod: o.paymentMethod,
      requestNo: q.requestNo,
      xeroQuoteNumber: q.xeroQuoteNumber,
      xeroInvoiceNumber: o.xeroInvoiceNumber,
      xeroOnlineInvoiceUrl: o.xeroOnlineInvoiceUrl,
      totalCents: showMoney ? q.totalCents : null,
      paidAt: o.paidAt?.toISOString() ?? null,
      dispatchedAt: o.dispatchedAt?.toISOString() ?? null,
      carrier: o.carrier,
      trackingNo: o.trackingNo,
      trackingUrl: trackingUrl(o.carrier, o.trackingNo),
      createdAt: o.createdAt.toISOString(),
      agentBusinessId: q.agentBusinessId,
    })),
  );
});

salesRoutes.get("/orders/:id", async (c) => {
  const a = c.get("actor");
  requireVerifiedEmail(a);
  requireBusiness(a);
  const [row] = await db
    .select({ o: t.orders, q: t.quotes })
    .from(t.orders)
    .innerJoin(t.quotes, eq(t.quotes.id, t.orders.quoteId))
    .where(and(eq(t.orders.id, c.req.param("id")), eq(t.orders.businessId, a.businessId)));
  if (!row) notFound();
  const showMoney = maySeeQuoteMoney(a);
  return c.json({
    ...row.o,
    quote: showMoney ? row.q : { ...redactMoneyFields(row.q), lines: null },
    trackingUrl: trackingUrl(row.o.carrier, row.o.trackingNo),
    totalCents: showMoney ? row.q.totalCents : null,
  });
});
