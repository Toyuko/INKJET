/**
 * Team requests and chat (plan 08) and support tickets / cartridge returns (plan 10.2, 10.4).
 * Team chats are PRIVATE to the business — INKJETPRINT staff can never read them.
 */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { can, type TeamRequestSummary } from "@ijp/shared";
import { db, t } from "../db";
import { requireBusiness, requireCan, requireUser, type AppEnv, type Caller } from "../lib/context";
import { businessManagers, notify, staffUserIds } from "../lib/notify";
import { ownsUploadKey } from "../lib/storage";
import { bad, nextNumber, notFound } from "../lib/util";
import { createQuoteFor } from "./sales";

export const teamRoutes = new Hono<AppEnv>();

teamRoutes.get("/team/groups", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  return c.json(await db.select().from(t.teamGroups).where(eq(t.teamGroups.businessId, a.businessId)));
});

teamRoutes.post("/team/groups", zValidator("json", z.object({ name: z.string().min(2), siteId: z.uuid().optional(), lineId: z.uuid().optional(), shift: z.string().optional(), memberUserIds: z.array(z.string()).default([]) })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "team_requests");
  const b = c.req.valid("json");
  const [g] = await db.insert(t.teamGroups).values({ businessId: a.businessId, name: b.name, siteId: b.siteId, lineId: b.lineId, shift: b.shift, createdByUserId: a.userId }).returning();
  const members = await db.select({ userId: t.members.userId }).from(t.members).where(and(eq(t.members.businessId, a.businessId), inArray(t.members.userId, [...b.memberUserIds, a.userId])));
  if (members.length) await db.insert(t.teamGroupMembers).values(members.map((m) => ({ groupId: g!.id, userId: m.userId }))).onConflictDoNothing();
  return c.json(g, 201);
});

teamRoutes.get("/team/requests", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "team_requests");
  const rows = await db
    .select({ r: t.teamRequests, by: t.user.name, printer: t.consolePrinters.name, msgs: sql<number>`(select count(*)::int from chat_messages m join chat_threads th on th.id = m.thread_id where th.context_type = 'team_request' and th.context_id = ${t.teamRequests.id})` })
    .from(t.teamRequests)
    .leftJoin(t.user, eq(t.user.id, t.teamRequests.requestedByUserId))
    .leftJoin(t.consolePrinters, eq(t.consolePrinters.id, t.teamRequests.consolePrinterId))
    .where(eq(t.teamRequests.businessId, a.businessId))
    .orderBy(desc(t.teamRequests.createdAt))
    .limit(200);
  const out: TeamRequestSummary[] = rows.map((x) => ({ id: x.r.id, type: x.r.type as TeamRequestSummary["type"], title: x.r.title, status: x.r.status as TeamRequestSummary["status"], requestedBy: x.r.raisedAutomatically ? "Printer Console" : x.by ?? "", printerName: x.printer, createdAt: x.r.createdAt.toISOString(), messageCount: x.msgs }));
  return c.json(out);
});

const TYPES = ["ink", "printer_problem", "printer", "machinery", "spare_parts", "training_service", "other"] as const;

teamRoutes.post(
  "/team/requests",
  zValidator("json", z.object({ type: z.enum(TYPES), title: z.string().min(2).max(120), groupId: z.uuid().optional(), equipmentId: z.uuid().optional(), consolePrinterId: z.uuid().optional(), productId: z.uuid().optional(), qty: z.number().int().min(1).max(500).optional(), urgency: z.enum(["line_stopped", "running_with_problem", "question"]).optional(), description: z.string().max(4000).optional(), mediaKeys: z.array(z.string()).max(10).default([]) })),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    requireCan(a, "team_requests");
    const b = c.req.valid("json");
    if (b.mediaKeys.some((k) => !ownsUploadKey(k, a.userId))) bad("Upload the photos again.");
    const [r] = await db.insert(t.teamRequests).values({ businessId: a.businessId, requestedByUserId: a.userId, ...b }).returning();
    const managers = (await businessManagers(a.businessId)).filter((u) => u !== a.userId);
    await notify(managers, "N012", { name: a.name, printer: b.title, line: "", qty: b.qty ?? 1, cartridge: "" }, { link: `inkjetprint://team/${r!.id}` });
    return c.json(r, 201);
  },
);

teamRoutes.get("/team/requests/:id", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const [r] = await db.select().from(t.teamRequests).where(and(eq(t.teamRequests.id, c.req.param("id")), eq(t.teamRequests.businessId, a.businessId)));
  if (!r) notFound();
  return c.json(r);
});

/** Manager decides: order (instant quote), request a quote, send an RFQ, send to INKJETPRINT support, or decline. */
teamRoutes.post(
  "/team/requests/:id/decide",
  zValidator("json", z.object({ action: z.enum(["order", "quote", "support", "decline"]), items: z.array(z.object({ productId: z.uuid(), qty: z.number().int().min(1) })).optional(), note: z.string().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    if (!(a.role === "owner" || a.settings.canApproveRequests)) bad("Only your manager or purchaser can approve requests.");
    const b = c.req.valid("json");
    const [r] = await db.select().from(t.teamRequests).where(and(eq(t.teamRequests.id, c.req.param("id")), eq(t.teamRequests.businessId, a.businessId)));
    if (!r) notFound();
    if (b.action === "decline") {
      await db.update(t.teamRequests).set({ status: "declined", approverUserId: a.userId, updatedAt: new Date() }).where(eq(t.teamRequests.id, r.id));
    } else if (b.action === "support") {
      const ticketNo = await nextNumber("TK");
      const [tk] = await db.insert(t.supportTickets).values({ ticketNo, businessId: a.businessId, equipmentId: r.equipmentId, consolePrinterId: r.consolePrinterId, problemType: r.type === "printer_problem" ? "printer" : "question", urgency: r.urgency ?? "question", description: r.description ?? r.title, mediaKeys: r.mediaKeys, openedByUserId: a.userId }).returning();
      await db.update(t.teamRequests).set({ status: "sent", ticketId: tk!.id, approverUserId: a.userId, updatedAt: new Date() }).where(eq(t.teamRequests.id, r.id));
      await notify(await staffUserIds("support"), "N017", { ticket: ticketNo, status: "new" }, { link: `/admin/support/${tk!.id}` });
    } else {
      const items = b.items ?? (r.productId ? [{ productId: r.productId, qty: r.qty ?? 1 }] : []);
      if (!items.length) bad("Pick the items for the quote.");
      const q = await createQuoteFor(a, { source: "team_request", items, voucherIds: [], useReferralCredit: false, notes: b.note });
      await db.update(t.teamRequests).set({ status: b.action === "order" ? "approved" : "quoted", quoteId: q.id, approverUserId: a.userId, updatedAt: new Date() }).where(eq(t.teamRequests.id, r.id));
    }
    if (r.requestedByUserId && r.requestedByUserId !== a.userId) await notify([r.requestedByUserId], "N013", { manager: a.name });
    return c.json({ ok: true });
  },
);

// ---------------------------- Chat ---------------------------------------

const CONTEXTS = ["team_group", "team_request", "quote", "order", "ticket", "trial", "rfq"] as const;
const PRIVATE = new Set(["team_group", "team_request"]);

async function threadFor(a: Caller, contextType: (typeof CONTEXTS)[number], contextId: string) {
  // Resolve the owning business of the context and check access.
  const owner = async (): Promise<string | null> => {
    switch (contextType) {
      case "team_group": return (await db.select({ b: t.teamGroups.businessId }).from(t.teamGroups).where(eq(t.teamGroups.id, contextId)))[0]?.b ?? null;
      case "team_request": return (await db.select({ b: t.teamRequests.businessId }).from(t.teamRequests).where(eq(t.teamRequests.id, contextId)))[0]?.b ?? null;
      case "quote": return (await db.select({ b: t.quotes.businessId }).from(t.quotes).where(eq(t.quotes.id, contextId)))[0]?.b ?? null;
      case "order": return (await db.select({ b: t.orders.businessId }).from(t.orders).where(eq(t.orders.id, contextId)))[0]?.b ?? null;
      case "ticket": return (await db.select({ b: t.supportTickets.businessId }).from(t.supportTickets).where(eq(t.supportTickets.id, contextId)))[0]?.b ?? null;
      case "trial": return (await db.select({ b: t.trials.businessId }).from(t.trials).where(eq(t.trials.id, contextId)))[0]?.b ?? null;
      case "rfq": return (await db.select({ b: t.rfqs.businessId }).from(t.rfqs).where(eq(t.rfqs.id, contextId)))[0]?.b ?? null;
    }
  };
  const businessId = await owner();
  if (!businessId) notFound();
  if (a.isStaff) {
    if (PRIVATE.has(contextType)) bad("Team chats are private to the customer's business.");
  } else if (a.businessId !== businessId) notFound();
  const [th] = await db.select().from(t.chatThreads).where(and(eq(t.chatThreads.contextType, contextType), eq(t.chatThreads.contextId, contextId)));
  if (th) return th;
  const [created] = await db.insert(t.chatThreads).values({ businessId, contextType, contextId, staffVisible: !PRIVATE.has(contextType) }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(t.chatThreads).where(and(eq(t.chatThreads.contextType, contextType), eq(t.chatThreads.contextId, contextId))))[0]!;
}

teamRoutes.get("/chat/:type/:id", async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const th = await threadFor(a, c.req.param("type") as (typeof CONTEXTS)[number], c.req.param("id"));
  const msgs = await db.select({ m: t.chatMessages, name: t.user.name }).from(t.chatMessages).leftJoin(t.user, eq(t.user.id, t.chatMessages.authorUserId)).where(eq(t.chatMessages.threadId, th.id)).orderBy(t.chatMessages.createdAt).limit(500);
  await db.insert(t.chatReads).values({ threadId: th.id, userId: a.userId, lastReadAt: new Date() }).onConflictDoUpdate({ target: [t.chatReads.threadId, t.chatReads.userId], set: { lastReadAt: new Date() } });
  return c.json({ threadId: th.id, messages: msgs.map((x) => ({ id: x.m.id, author: x.m.authorIsStaff ? `${x.name} (INKJETPRINT)` : x.name, mine: x.m.authorUserId === a.userId, body: x.m.body, attachments: x.m.attachmentKeys, at: x.m.createdAt })) });
});

teamRoutes.post("/chat/:type/:id", zValidator("json", z.object({ body: z.string().max(4000).optional(), attachmentKeys: z.array(z.string()).max(10).default([]), mentions: z.array(z.string()).default([]) })), async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const b = c.req.valid("json");
  if (!b.body && !b.attachmentKeys.length) bad("Type a message or add a photo.");
  if (b.attachmentKeys.some((k) => !ownsUploadKey(k, a.userId))) bad("Upload the file again.");
  const th = await threadFor(a, c.req.param("type") as (typeof CONTEXTS)[number], c.req.param("id"));
  const [m] = await db.insert(t.chatMessages).values({ threadId: th.id, authorUserId: a.userId, authorIsStaff: a.isStaff, body: b.body, attachmentKeys: b.attachmentKeys, mentions: b.mentions }).returning();
  await db.update(t.chatThreads).set({ lastMessageAt: new Date() }).where(eq(t.chatThreads.id, th.id));
  // Notify the other side.
  let recipients: string[];
  if (th.contextType === "team_group") recipients = (await db.select({ u: t.teamGroupMembers.userId }).from(t.teamGroupMembers).where(and(eq(t.teamGroupMembers.groupId, th.contextId), eq(t.teamGroupMembers.muted, false)))).map((x) => x.u);
  else if (a.isStaff) recipients = await businessManagers(th.businessId);
  else if (PRIVATE.has(th.contextType)) recipients = (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, th.businessId))).map((x) => x.u);
  else recipients = await staffUserIds(th.contextType === "ticket" ? "support" : "quotes");
  await notify(recipients.filter((u) => u !== a.userId), "N014", { name: a.name, preview: (b.body ?? "Photo").slice(0, 80) }, { link: `inkjetprint://chat/${th.contextType}/${th.contextId}` });
  return c.json(m, 201);
});

// ---------------------------- Support and returns -------------------------

teamRoutes.post(
  "/support/tickets",
  zValidator("json", z.object({
    problemType: z.enum(["cartridge", "printer", "machine", "question", "loan_printer", "onsite_visit"]), urgency: z.enum(["line_stopped", "running_with_problem", "question"]),
    description: z.string().min(5).max(4000), equipmentId: z.uuid().optional(), consolePrinterId: z.uuid().optional(), errorCode: z.string().max(20).optional(),
    cartridgeSerialPhotoKey: z.string().optional(), testPrintPhotoKey: z.string().optional(), mediaKeys: z.array(z.string()).max(10).default([]),
  })),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    const b = c.req.valid("json");
    if (b.problemType === "cartridge" && (!b.cartridgeSerialPhotoKey || !b.testPrintPhotoKey)) bad("For a cartridge problem we need a photo of the serial label on the side of the cartridge and a photo of the Message 1 test print.");
    for (const k of [b.cartridgeSerialPhotoKey, b.testPrintPhotoKey, ...b.mediaKeys].filter(Boolean) as string[]) if (!ownsUploadKey(k, a.userId)) bad("Upload the photos again.");
    // A ticket may only reference this business's own printers (staff open these links from the ticket).
    if (b.equipmentId) {
      const [e] = await db.select({ id: t.equipment.id }).from(t.equipment).where(and(eq(t.equipment.id, b.equipmentId), eq(t.equipment.businessId, a.businessId)));
      if (!e) bad("That printer isn't registered to your business.");
    }
    if (b.consolePrinterId) {
      const [cp] = await db.select({ id: t.consolePrinters.id }).from(t.consolePrinters).where(and(eq(t.consolePrinters.id, b.consolePrinterId), eq(t.consolePrinters.businessId, a.businessId)));
      if (!cp) bad("That printer isn't saved in your Printer Console.");
    }
    // v3: attach the latest console snapshot, only if the customer shares printer status with INKJETPRINT.
    let printerSnapshot = undefined;
    if (b.consolePrinterId && a.businessSharesPrinterStatus) {
      const [p] = await db.select().from(t.consolePrinters).where(and(eq(t.consolePrinters.id, b.consolePrinterId), eq(t.consolePrinters.businessId, a.businessId)));
      printerSnapshot = p?.lastSnapshot ?? undefined;
    }
    const ticketNo = await nextNumber("TK");
    const [tk] = await db.insert(t.supportTickets).values({ ticketNo, businessId: a.businessId, openedByUserId: a.userId, printerSnapshot, ...b }).returning();
    const area = b.problemType === "cartridge" ? "returns" : "support";
    await notify(await staffUserIds(area), "N017", { ticket: ticketNo, status: b.urgency === "line_stopped" ? "LINE STOPPED" : "new" }, { link: `/admin/support/${tk!.id}` });
    return c.json({ id: tk!.id, ticketNo, careGuideReminder: b.problemType === "cartridge" }, 201);
  },
);

teamRoutes.get("/support/tickets", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  return c.json(await db.select().from(t.supportTickets).where(eq(t.supportTickets.businessId, a.businessId)).orderBy(desc(t.supportTickets.createdAt)).limit(200));
});

teamRoutes.get("/support/tickets/:id", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const [tk] = await db.select().from(t.supportTickets).where(and(eq(t.supportTickets.id, c.req.param("id")), eq(t.supportTickets.businessId, a.businessId)));
  if (!tk) notFound();
  return c.json({ ...tk, returnInstructions: tk.returnApproved ? ["Address it to: Attn: INKJETPRINT – Cartridge Returns", "Cap the cartridge with its protective clip.", "Mark the package with your company, sender name and the cartridge serial number."] : null, canControl: can(a, "console_control") });
});
