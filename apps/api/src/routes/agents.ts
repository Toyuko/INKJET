/** Agent and partner portal — plan 14. 30% commission on hardware, nothing on consumables; leads protected 90 days. */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { DEFAULT_REWARD_SETTINGS, leadProtectedUntil, type RewardSettings } from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { AGENT_AGREEMENT_VERSION, ensureAgentAgreement, findProtectedLeadClash } from "../lib/agent-leads";
import { requireBusiness, requireCan, requireUser, requireVerifiedEmail, type AppEnv } from "../lib/context";
import { notify, staffUserIds } from "../lib/notify";
import { ownsUploadKey } from "../lib/storage";
import { bad, getSetting } from "../lib/util";

export const agentRoutes = new Hono<AppEnv>();

const LEAD_SOURCES = ["agent", "store_walk", "event", "agent_site"] as const;

/** Current agent agreement (ensures a published row exists for acceptances). Works before account approval. */
agentRoutes.get("/agents/agreement", async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const ag = await ensureAgentAgreement();
  return c.json({ version: ag.version, text: ag.text, publishedAt: ag.publishedAt });
});

/**
 * Application / approval status for the signed-in business.
 * Available while awaiting approval so applicants can finish the form and see pending state.
 */
agentRoutes.get("/agents/status", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const [profile] = await db.select().from(t.agentProfiles).where(eq(t.agentProfiles.businessId, a.businessId));
  const [link] = await db
    .select()
    .from(t.referralLinks)
    .where(and(eq(t.referralLinks.ownerBusinessId, a.businessId), eq(t.referralLinks.kind, "agent")));
  return c.json({
    businessType: a.businessType,
    businessApproved: a.approved,
    needsApplication: !profile,
    profile: profile
      ? { status: profile.status, tier: profile.tier, agreementVersion: profile.agreementVersion, approvedAt: profile.approvedAt }
      : null,
    agreementVersion: AGENT_AGREEMENT_VERSION,
    link: link ? { code: link.code, url: `${env.WEB_URL}/r/${link.code}` } : null,
  });
});

/** Onboarding form (same fields as the printable form in 06/01) + online agreement acceptance. Bank details go into Xero, never the app. */
agentRoutes.post(
  "/agents/apply",
  zValidator(
    "json",
    z.object({
      answers: z.object({
        businessType: z.string().min(1),
        industries: z.array(z.string()).min(1),
        regions: z.array(z.string()).min(1),
        sells: z.string().min(1),
        codingBrands: z.string().optional(),
        expectedPrinterSales: z.string().optional(),
        workMode: z.enum(["refer_only", "buy_and_resell"]),
        website: z.string().optional(),
        referees: z.string().optional(),
        gstRegistered: z.boolean(),
        declarations: z.array(z.string()).min(3),
      }),
      agreement: z.object({ version: z.string(), name: z.string().min(2), position: z.string().min(1) }),
    }),
  ),
  async (c) => {
    const a = c.get("actor");
    requireVerifiedEmail(a);
    requireBusiness(a);
    const b = c.req.valid("json");
    await ensureAgentAgreement();
    const [ag] = await db
      .select()
      .from(t.agreements)
      .where(and(eq(t.agreements.type, "agent"), eq(t.agreements.version, b.agreement.version)));
    if (!ag) bad("Please accept the current agent agreement.");
    if (b.agreement.version !== AGENT_AGREEMENT_VERSION) bad("Please accept the current agent agreement.");
    await db.insert(t.agreementAcceptances).values({
      agreementId: ag.id,
      userId: a.userId,
      businessId: a.businessId,
      name: b.agreement.name,
      position: b.agreement.position,
      ip: c.req.header("x-forwarded-for")?.split(",")[0],
    });
    const [existingProfile] = await db.select({ status: t.agentProfiles.status }).from(t.agentProfiles).where(eq(t.agentProfiles.businessId, a.businessId));
    const nextStatus = existingProfile?.status === "approved" ? "approved" : "pending";
    await db
      .insert(t.agentProfiles)
      .values({
        businessId: a.businessId,
        onboardingAnswers: b.answers,
        agreementVersion: b.agreement.version,
        tier: b.answers.workMode === "buy_and_resell" ? "distributor" : "agent",
        status: nextStatus,
      })
      .onConflictDoUpdate({
        target: t.agentProfiles.businessId,
        set: {
          onboardingAnswers: b.answers,
          agreementVersion: b.agreement.version,
          tier: b.answers.workMode === "buy_and_resell" ? "distributor" : "agent",
          status: nextStatus,
        },
      });
    await notify(
      await staffUserIds("agents"),
      "N-AGENT",
      { business: a.businessName },
      { fallback: { title: "New agent application", text: "{business} — check the approvals inbox.", channels: "Push, email" } },
    );
    return c.json({ status: "pending" }, 201);
  },
);

agentRoutes.get("/agents/dashboard", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "agent_leads");
  const [profile] = await db.select().from(t.agentProfiles).where(eq(t.agentProfiles.businessId, a.businessId));
  const leads = await db
    .select({ status: t.leads.status, n: sql<number>`count(*)::int` })
    .from(t.leads)
    .where(eq(t.leads.agentBusinessId, a.businessId))
    .groupBy(t.leads.status);
  const quotes = await db
    .select({ status: t.quotes.status, n: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${t.quotes.subtotalCents}),0)::int` })
    .from(t.quotes)
    .where(eq(t.quotes.agentBusinessId, a.businessId))
    .groupBy(t.quotes.status);
  const comm = await db
    .select({ status: t.commissionEntries.status, total: sql<number>`coalesce(sum(${t.commissionEntries.amountCents}),0)::int` })
    .from(t.commissionEntries)
    .where(eq(t.commissionEntries.agentBusinessId, a.businessId))
    .groupBy(t.commissionEntries.status);
  const trials = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(t.trials)
    .where(and(eq(t.trials.agentBusinessId, a.businessId), sql`${t.trials.status} in ('active','dispatched')`));
  const [link] = await db
    .select()
    .from(t.referralLinks)
    .where(and(eq(t.referralLinks.ownerBusinessId, a.businessId), eq(t.referralLinks.kind, "agent")));
  const news = await db
    .select()
    .from(t.agentNews)
    .where(isNotNull(t.agentNews.publishedAt))
    .orderBy(desc(t.agentNews.publishedAt))
    .limit(5);
  const leadTotal = leads.reduce((s, x) => s + (x.n ?? 0), 0);
  const openQuotes = quotes.filter((q) => !["declined", "expired", "cancelled", "paid"].includes(q.status)).reduce((s, x) => s + (x.n ?? 0), 0);
  return c.json({
    profile: profile
      ? { status: profile.status, tier: profile.tier, agreementVersion: profile.agreementVersion }
      : null,
    needsApplication: !profile,
    summary: { leadTotal, openQuotes, activeTrials: trials[0]?.n ?? 0 },
    leads,
    quotes,
    commission: comm,
    activeTrials: trials[0]?.n ?? 0,
    news,
    link: link ? { code: link.code, url: `${env.WEB_URL}/r/${link.code}`, clicks: link.clicks, signups: link.signups } : null,
  });
});

agentRoutes.post(
  "/agents/leads",
  zValidator(
    "json",
    z.object({
      businessName: z.string().min(2),
      abn: z.string().optional(),
      contactName: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      industry: z.string().optional(),
      need: z.string().optional(),
      photoKeys: z.array(z.string()).max(6).default([]),
      source: z.enum(LEAD_SOURCES).default("agent"),
    }),
  ),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    requireCan(a, "agent_leads");
    const b = c.req.valid("json");
    if (b.photoKeys.some((k) => !ownsUploadKey(k, a.userId))) bad("Upload the photos again.");
    const s = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
    const [own] = await db.select({ abn: t.businesses.abn }).from(t.businesses).where(eq(t.businesses.id, a.businessId));
    const { clash, domain, abn } = await findProtectedLeadClash({ abn: b.abn, email: b.email, exceptAgentBusinessId: a.businessId });
    if (abn && own?.abn === abn) bad("You can't register your own business as a lead.");
    const existingCustomer = abn ? (await db.select().from(t.businesses).where(eq(t.businesses.abn, abn)))[0] : undefined;
    const status = clash ? "conflict" : "pending";
    const [lead] = await db
      .insert(t.leads)
      .values({
        agentBusinessId: a.businessId,
        businessName: b.businessName,
        abn,
        emailDomain: domain,
        contactName: b.contactName,
        email: b.email?.toLowerCase(),
        phone: b.phone,
        industry: b.industry,
        need: b.need,
        photoKeys: b.photoKeys,
        source: b.source,
        status,
        conflictWithLeadId: clash?.id,
        linkedBusinessId: existingCustomer?.id,
      })
      .returning();
    await notify(await staffUserIds("agents"), "N029", { business: b.businessName, outcome: clash ? "already registered" : "new lead to accept" });
    return c.json(
      {
        id: lead!.id,
        status,
        message: clash
          ? "This business is already registered by another agent. INKJETPRINT will let you both know the outcome."
          : `Lead registered. Once accepted it's protected for ${s.leadProtectionDays} days.`,
      },
      201,
    );
  },
);

agentRoutes.get("/agents/leads", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "agent_leads");
  const rows = await db.select().from(t.leads).where(eq(t.leads.agentBusinessId, a.businessId)).orderBy(desc(t.leads.createdAt));
  return c.json(
    rows.map((l) => ({
      id: l.id,
      businessName: l.businessName,
      abn: l.abn,
      contactName: l.contactName,
      email: l.email,
      phone: l.phone,
      industry: l.industry,
      need: l.need,
      source: l.source,
      status: l.status,
      protectedUntil: l.protectedUntil,
      acceptedAt: l.acceptedAt,
      createdAt: l.createdAt,
    })),
  );
});

agentRoutes.get("/agents/commissions", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "agent_leads");
  // Hardware commission only (v3.0). v3.1 consumables credit must omit sell price / invoice total (decision 61).
  return c.json(
    await db
      .select({
        id: t.commissionEntries.id,
        amountCents: t.commissionEntries.amountCents,
        rate: t.commissionEntries.rate,
        status: t.commissionEntries.status,
        payableFrom: t.commissionEntries.payableFrom,
        statementMonth: t.commissionEntries.statementMonth,
        createdAt: t.commissionEntries.createdAt,
        quoteId: t.commissionEntries.quoteId,
        orderId: t.commissionEntries.orderId,
      })
      .from(t.commissionEntries)
      .where(eq(t.commissionEntries.agentBusinessId, a.businessId))
      .orderBy(desc(t.commissionEntries.createdAt)),
  );
});

agentRoutes.get("/agents/news", async (c) => {
  const a = c.get("actor");
  requireUser(a);
  requireCan(a, "agent_leads");
  return c.json(await db.select().from(t.agentNews).where(isNotNull(t.agentNews.publishedAt)).orderBy(desc(t.agentNews.publishedAt)).limit(50));
});

/** Lead protection helper for admin acceptance. */
export function protectedUntilFor(acceptedAt: Date, lastActivity: Date | null, days: number) {
  return leadProtectedUntil(acceptedAt, lastActivity, days);
}
