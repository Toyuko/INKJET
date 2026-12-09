/** Me, onboarding, business users and settings, push tokens, inbox and account deletion. */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { DEFAULT_SETTINGS, emailDomain, isValidAbn, type Me } from "@ijp/shared";
import { db, t } from "../db";
import { requireBusiness, requireCan, requireUser, requireVerifiedEmail, type AppEnv } from "../lib/context";
import { notify, staffUserIds } from "../lib/notify";
import { audit, bad, notFound, shortCode, token } from "../lib/util";
import { lookupAbn } from "../services/abn";
import { env } from "../env";

export const accountRoutes = new Hono<AppEnv>();

accountRoutes.get("/me", async (c) => {
  const a = c.get("actor");
  if (!a.userId) return c.json(null);
  const member = a.memberId ? (await db.select().from(t.members).where(eq(t.members.id, a.memberId)))[0] : undefined;
  const biz = a.businessId ? (await db.select().from(t.businesses).where(eq(t.businesses.id, a.businessId)))[0] : undefined;
  const me: Me = {
    user: { id: a.userId, name: a.name ?? "", email: a.email ?? "", emailVerified: a.emailVerified, mobile: member?.mobile ?? null },
    member: member ? { id: member.id, role: a.role, settings: a.settings, careGuideAckAt: member.careGuideAckAt?.toISOString() ?? null } : null,
    business: biz ? { id: biz.id, name: biz.name, abn: biz.abn, type: biz.type, approved: biz.accessLevel === "approved", sharesPrinterStatus: biz.sharesPrinterStatus } : null,
    staff: { isStaff: a.isStaff, isAdmin: a.isAdmin, twoFactorEnabled: a.twoFactorEnabled },
  };
  return c.json(me);
});

/** New business sign-up: ABN checked, business created awaiting approval, caller becomes owner. */
accountRoutes.post(
  "/onboarding/business",
  zValidator("json", z.object({
    abn: z.string(), name: z.string().min(2), industry: z.string().optional(), state: z.string().optional(), mobile: z.string().optional(),
    position: z.string().optional(), type: z.enum(["customer", "agent"]).default("customer"), referralCode: z.string().optional(), marketingOptIn: z.boolean().default(false),
    site: z.object({ name: z.string(), address: z.string().optional(), suburb: z.string().optional(), state: z.string().optional(), postcode: z.string().optional() }).optional(),
  })),
  async (c) => {
    const a = c.get("actor");
    requireVerifiedEmail(a);
    const b = c.req.valid("json");
    const abn = b.abn.replace(/\s/g, "");
    if (!isValidAbn(abn)) bad("That ABN isn't valid.");
    const blocked = await db.select().from(t.blockList).where(eq(t.blockList.value, abn));
    const [existing] = await db.select().from(t.businesses).where(eq(t.businesses.abn, abn));
    if (existing) bad("This business is already registered. Ask the owner to invite you, or call us on 0402 028 140.");
    const abr = await lookupAbn(abn).catch(() => null);
    const link = b.referralCode ? (await db.select().from(t.referralLinks).where(eq(t.referralLinks.code, b.referralCode.toUpperCase())))[0] : undefined;
    const [biz] = await db
      .insert(t.businesses)
      .values({
        name: abr?.businessNames[0] ?? abr?.entityName ?? b.name, abn, entityType: abr?.entityType, gstRegistered: abr?.gstRegistered, type: b.type,
        industry: b.industry, state: b.state ?? abr?.state ?? undefined, referredByLinkId: link?.id, eventSource: link?.kind === "event" ? link.eventName : undefined,
        linkedAgentId: link?.kind === "agent" ? link.ownerBusinessId : undefined, adminNotes: blocked.length ? "ON BLOCK LIST — check before approving" : undefined,
      })
      .returning();
    const role = b.type === "agent" ? "agent" : "owner";
    await db.insert(t.members).values({ userId: a.userId, businessId: biz!.id, role, ...DEFAULT_SETTINGS[role], mobile: b.mobile, position: b.position, marketingOptIn: b.marketingOptIn });
    if (b.site) await db.insert(t.sites).values({ businessId: biz!.id, ...b.site });
    await db.insert(t.teamGroups).values({ businessId: biz!.id, name: "All team", isAllTeam: true, createdByUserId: a.userId });
    await db.insert(t.referralLinks).values({ code: shortCode(), ownerBusinessId: biz!.id, ownerUserId: a.userId, kind: b.type === "agent" ? "agent" : "customer" });
    if (link) await db.update(t.referralLinks).set({ signups: sql`${t.referralLinks.signups} + 1` }).where(eq(t.referralLinks.id, link.id));
    // v3.3 (4.2.1): a sign-up through a customer's tracked link attaches to the referrer as a type A referral.
    // Signed up through the link = may be contacted (H6). Staff still qualify it before any reward (4.3).
    if (link && link.kind === "customer" && b.type === "customer" && link.ownerBusinessId !== biz!.id) {
      const now = new Date();
      await db.insert(t.referrals).values({
        code: `R-${shortCode(5)}`, referrerAccountId: link.ownerBusinessId, referrerUserId: link.ownerUserId, type: "A", businessName: biz!.name,
        contactName: a.name, email: a.email.toLowerCase(), emailDomain: emailDomain(a.email), phone: b.mobile, abn, abnValid: abr ? abr.active : null,
        contactConsent: false, signedUpViaLink: true, referredBusinessId: biz!.id, source: "link", stageDates: { submitted: now.toISOString() },
      });
    }
    await notify(await staffUserIds("approvals"), "N-NEW-ACCOUNT", { business: biz!.name }, { fallback: { title: "New sign-up: {business}", text: "Waiting in the approvals inbox.", channels: "Push" } });
    return c.json({ businessId: biz!.id, status: "awaiting_approval" }, 201);
  },
);

accountRoutes.post("/onboarding/join", zValidator("json", z.object({ token: z.string() })), async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const [inv] = await db.select().from(t.invites).where(and(eq(t.invites.token, c.req.valid("json").token), isNull(t.invites.acceptedAt), gt(t.invites.expiresAt, new Date())));
  if (!inv) bad("This invite has expired. Ask your manager for a new one.");
  await db.insert(t.members).values({ userId: a.userId, businessId: inv.businessId, role: inv.role, ...DEFAULT_SETTINGS[inv.role], ...(inv.settings ?? {}) }).onConflictDoNothing();
  await db.update(t.invites).set({ acceptedAt: new Date() }).where(eq(t.invites.id, inv.id));
  const [allTeam] = await db.select().from(t.teamGroups).where(and(eq(t.teamGroups.businessId, inv.businessId), eq(t.teamGroups.isAllTeam, true)));
  if (allTeam) await db.insert(t.teamGroupMembers).values({ groupId: allTeam.id, userId: a.userId }).onConflictDoNothing();
  return c.json({ businessId: inv.businessId });
});

accountRoutes.patch("/me", zValidator("json", z.object({ name: z.string().optional(), mobile: z.string().optional(), marketingOptIn: z.boolean().optional() })), async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const b = c.req.valid("json");
  if (b.name) await db.update(t.user).set({ name: b.name }).where(eq(t.user.id, a.userId));
  if (a.memberId) await db.update(t.members).set({ mobile: b.mobile, marketingOptIn: b.marketingOptIn }).where(eq(t.members.id, a.memberId));
  return c.json({ ok: true });
});

accountRoutes.post("/me/push-token", zValidator("json", z.object({ token: z.string(), platform: z.enum(["ios", "android", "web", "desktop"]) })), async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const b = c.req.valid("json");
  await db.insert(t.pushTokens).values({ userId: a.userId, ...b }).onConflictDoUpdate({ target: t.pushTokens.token, set: { userId: a.userId } });
  return c.json({ ok: true });
});

accountRoutes.post("/me/care-guide-ack", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  await db.update(t.members).set({ careGuideAckAt: new Date() }).where(eq(t.members.id, a.memberId!));
  return c.json({ ok: true });
});

/** Required by Apple and Google: delete the account from inside the app. */
accountRoutes.delete("/me", async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const owned = await db.select().from(t.members).where(and(eq(t.members.userId, a.userId), eq(t.members.role, "owner")));
  for (const m of owned) {
    const others = await db.select().from(t.members).where(and(eq(t.members.businessId, m.businessId), eq(t.members.status, "active")));
    if (others.length === 1) await db.update(t.businesses).set({ deletedAt: new Date(), accessLevel: "suspended" }).where(eq(t.businesses.id, m.businessId));
  }
  await audit(a.userId, "delete_account", "user", a.userId);
  await db.delete(t.user).where(eq(t.user.id, a.userId)); // cascades sessions, members, tokens
  return c.json({ ok: true });
});

// ---------------------------- Business -----------------------------------

accountRoutes.get("/business/sites", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const sites = await db.select().from(t.sites).where(eq(t.sites.businessId, a.businessId));
  const lines = await db.select().from(t.lines).where(eq(t.lines.businessId, a.businessId));
  return c.json(sites.map((s) => ({ ...s, lines: lines.filter((l) => l.siteId === s.id) })));
});

accountRoutes.post("/business/sites", zValidator("json", z.object({ name: z.string(), address: z.string().optional(), suburb: z.string().optional(), state: z.string().optional(), postcode: z.string().optional(), deliveryContact: z.string().optional(), deliveryPhone: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "manage_users");
  const [s] = await db.insert(t.sites).values({ businessId: a.businessId, ...c.req.valid("json") }).returning();
  return c.json(s, 201);
});

accountRoutes.post("/business/sites/:siteId/lines", zValidator("json", z.object({ name: z.string() })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const [site] = await db.select().from(t.sites).where(and(eq(t.sites.id, c.req.param("siteId")), eq(t.sites.businessId, a.businessId)));
  if (!site) notFound();
  const [l] = await db.insert(t.lines).values({ businessId: a.businessId, siteId: site.id, name: c.req.valid("json").name }).returning();
  return c.json(l, 201);
});

accountRoutes.get("/business/members", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const rows = await db.select({ m: t.members, name: t.user.name, email: t.user.email }).from(t.members).innerJoin(t.user, eq(t.user.id, t.members.userId)).where(and(eq(t.members.businessId, a.businessId), eq(t.members.status, "active")));
  return c.json(rows.map((r) => ({ id: r.m.id, name: r.name, email: r.email, role: r.m.role, pricePermission: r.m.pricePermission, canPay: r.m.canPay, payLimitCents: r.m.payLimitCents, canApproveRequests: r.m.canApproveRequests, canControlPrinters: r.m.canControlPrinters })));
});

/** Owner sets each person's role and switches (price permission, pay limit, approve requests, Control printers). */
accountRoutes.patch(
  "/business/members/:id",
  zValidator("json", z.object({ role: z.enum(["owner", "purchaser", "operator"]).optional(), pricePermission: z.boolean().optional(), canPay: z.boolean().optional(), payLimitCents: z.number().int().nullable().optional(), canApproveRequests: z.boolean().optional(), canControlPrinters: z.boolean().optional(), remove: z.boolean().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    requireCan(a, "manage_users");
    const b = c.req.valid("json");
    const [m] = await db.select().from(t.members).where(and(eq(t.members.id, c.req.param("id")), eq(t.members.businessId, a.businessId)));
    if (!m) notFound();
    const { remove, ...set } = b;
    await db.update(t.members).set(remove ? { status: "removed" } : set).where(eq(t.members.id, m.id));
    await audit(a.userId, "member_update", "member", m.id, m, b);
    return c.json({ ok: true });
  },
);

accountRoutes.post("/business/invites", zValidator("json", z.object({ role: z.enum(["owner", "purchaser", "operator"]), email: z.string().optional(), mobile: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "manage_users");
  const b = c.req.valid("json");
  const tk = token(18);
  await db.insert(t.invites).values({ businessId: a.businessId, role: b.role, email: b.email, mobile: b.mobile, token: tk, invitedBy: a.userId, expiresAt: new Date(Date.now() + 14 * 864e5) });
  const url = `${env.WEB_URL}/join/${tk}`;
  return c.json({ url, deepLink: `${env.APP_SCHEME}://join/${tk}`, qrText: url }, 201);
});

accountRoutes.patch("/business/settings", zValidator("json", z.object({ sharesPrinterStatus: z.boolean().optional(), autoRunningLow: z.boolean().optional() })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "manage_users");
  await db.update(t.businesses).set({ ...c.req.valid("json"), updatedAt: new Date() }).where(eq(t.businesses.id, a.businessId));
  await audit(a.userId, "business_settings", "business", a.businessId, null, c.req.valid("json"));
  return c.json({ ok: true });
});

// ---------------------------- Inbox -------------------------------------

accountRoutes.get("/inbox", async (c) => {
  const a = c.get("actor");
  requireUser(a);
  return c.json(await db.select().from(t.notifications).where(and(eq(t.notifications.userId, a.userId), gt(t.notifications.createdAt, new Date(Date.now() - 365 * 864e5)))).orderBy(desc(t.notifications.createdAt)).limit(200));
});

accountRoutes.post("/inbox/:id/read", async (c) => {
  const a = c.get("actor");
  requireUser(a);
  await db.update(t.notifications).set({ readAt: new Date() }).where(and(eq(t.notifications.id, c.req.param("id")), eq(t.notifications.userId, a.userId)));
  return c.json({ ok: true });
});
