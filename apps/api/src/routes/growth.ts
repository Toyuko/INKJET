/**
 * v3 growth features (decisions 54–56):
 *  - Mailing list: subscribe from the app, the desktop app, the website, or an agent's website. Double opt-in for
 *    anyone not signed in. One-tap unsubscribe. Spam Act 2003: consent wording stored with every sign-up.
 *  - Agent website kit: an embeddable product showcase + enquiry form for agents' own websites. No prices, ever.
 *    Enquiries become protected leads for that agent (same rules as leads logged in the app).
 */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { BRAND, CONTACT, MAILING_CONSENT } from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { findProtectedLeadClash } from "../lib/agent-leads";
import { requireBusiness, requireCan, type AppEnv } from "../lib/context";
import { hit } from "../lib/queue";
import { notify, staffUserIds } from "../lib/notify";
import { imageUrl } from "../lib/storage";
import { clientIp } from "../lib/security";
import { bad, notFound, token } from "../lib/util";
import { sendEmail } from "../services/email";

export const growthRoutes = new Hono<AppEnv>();

export { MAILING_CONSENT };

const footer = (unsub: string) =>
  `\n\n—\n${BRAND.legalName} · ABN ${BRAND.abn} · ${BRAND.address}\n${CONTACT.supportPhone} · ${CONTACT.salesEmail}\nUnsubscribe: ${env.WEB_URL}/mailing-list/unsubscribe/${unsub}`;

// ---------------------------- Mailing list: public ----------------------------

growthRoutes.post(
  "/mailing-list/subscribe",
  zValidator("json", z.object({ email: z.email(), name: z.string().max(120).optional(), businessName: z.string().max(160).optional(), source: z.enum(["website", "agent_site", "event"]).default("website"), agentCode: z.string().optional(), interests: z.array(z.string()).max(10).default([]), consent: z.literal(true, { error: "Tick the box to say yes to emails." }) })),
  async (c) => {
    if (!(await hit(`ml:${clientIp(c)}`, 10, 3600))) bad("Too many sign-ups from here. Try again later.");
    const b = c.req.valid("json");
    const email = b.email.trim().toLowerCase();
    const [link] = b.agentCode ? await db.select().from(t.referralLinks).where(eq(t.referralLinks.code, b.agentCode)) : [];
    const [existing] = await db.select().from(t.mailingList).where(eq(t.mailingList.email, email));
    if (existing?.confirmedAt && !existing.unsubscribedAt) return c.json({ ok: true, status: "already_subscribed" });
    const confirm = token(18);
    const unsub = existing?.unsubscribeToken ?? token(18);
    // Spam Act: re-subscribe of a previously confirmed address must clear confirmation and re-send double opt-in.
    await db
      .insert(t.mailingList)
      .values({ email, name: b.name, businessName: b.businessName, source: b.source, agentBusinessId: link?.ownerBusinessId, interests: b.interests, consentText: MAILING_CONSENT, confirmToken: confirm, unsubscribeToken: unsub })
      .onConflictDoUpdate({
        target: t.mailingList.email,
        set: {
          name: b.name,
          businessName: b.businessName,
          consentText: MAILING_CONSENT,
          consentAt: new Date(),
          confirmToken: confirm,
          confirmedAt: null,
          unsubscribedAt: null,
        },
      });
    await sendEmail({
      to: email,
      subject: "Confirm your INKJETPRINT email updates",
      text: `Hi${b.name ? ` ${b.name.split(" ")[0]}` : ""},\n\nTap to confirm you'd like INKJETPRINT news and special offers:\n${env.WEB_URL}/mailing-list/confirm/${confirm}\n\nIf this wasn't you, ignore this email and you won't hear from us.${footer(unsub)}`,
    });
    return c.json({ ok: true, status: "check_email" });
  },
);

growthRoutes.post("/mailing-list/confirm/:token", async (c) => {
  const [r] = await db.update(t.mailingList).set({ confirmedAt: new Date(), confirmToken: null }).where(eq(t.mailingList.confirmToken, c.req.param("token"))).returning();
  if (!r) notFound("This link has already been used or has expired.");
  return c.json({ ok: true, email: r.email });
});

growthRoutes.post("/mailing-list/unsubscribe/:token", async (c) => {
  const [r] = await db.update(t.mailingList).set({ unsubscribedAt: new Date() }).where(eq(t.mailingList.unsubscribeToken, c.req.param("token"))).returning();
  if (!r) notFound("We couldn't find that subscription.");
  return c.json({ ok: true, email: r.email });
});

// ---------------------------- Mailing list: signed in (app / desktop) ----------------------------

growthRoutes.get("/me/mailing-list", async (c) => {
  const a = c.get("actor");
  if (!a.userId) bad("Sign in first.");
  const [u] = await db.select({ email: t.user.email }).from(t.user).where(eq(t.user.id, a.userId));
  const [r] = await db.select().from(t.mailingList).where(eq(t.mailingList.email, u!.email.toLowerCase()));
  return c.json({ subscribed: Boolean(r?.confirmedAt && !r.unsubscribedAt), pending: Boolean(r && !r.confirmedAt && !r.unsubscribedAt), consentText: MAILING_CONSENT, interests: r?.interests ?? [] });
});

growthRoutes.put("/me/mailing-list", zValidator("json", z.object({ subscribed: z.boolean(), source: z.enum(["app", "desktop", "website"]).default("app"), interests: z.array(z.string()).max(10).default([]) })), async (c) => {
  const a = c.get("actor");
  if (!a.userId) bad("Sign in first.");
  const b = c.req.valid("json");
  const [u] = await db.select().from(t.user).where(eq(t.user.id, a.userId));
  const email = u!.email.toLowerCase();
  if (!b.subscribed) {
    await db.update(t.mailingList).set({ unsubscribedAt: new Date() }).where(eq(t.mailingList.email, email));
    return c.json({ subscribed: false });
  }
  // Verified email + tapping the switch is express consent — no second email needed.
  const confirmed = u!.emailVerified ? new Date() : null;
  await db
    .insert(t.mailingList)
    .values({ email, name: u!.name, userId: u!.id, businessId: a.businessId ?? null, source: b.source, interests: b.interests, consentText: MAILING_CONSENT, confirmedAt: confirmed, unsubscribeToken: token(18) })
    .onConflictDoUpdate({ target: t.mailingList.email, set: { userId: u!.id, businessId: a.businessId ?? null, interests: b.interests, consentText: MAILING_CONSENT, consentAt: new Date(), confirmedAt: confirmed, unsubscribedAt: null } });
  return c.json({ subscribed: Boolean(confirmed), pending: !confirmed });
});

// ---------------------------- Agent website kit ----------------------------

/** The agent's embed code and the categories they can show (signed-in approved agent). */
growthRoutes.get("/agents/website-kit", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "agent_leads");
  const [link] = await db.select().from(t.referralLinks).where(and(eq(t.referralLinks.ownerBusinessId, a.businessId), eq(t.referralLinks.kind, "agent")));
  if (!link) bad("Your agent link isn't set up yet. Sign up as an agent — we create the link with your account.");
  const [profile] = await db.select({ status: t.agentProfiles.status }).from(t.agentProfiles).where(eq(t.agentProfiles.businessId, a.businessId));
  if (!profile || profile.status !== "approved") bad("Your agent application needs to be approved before the website kit is active.");
  const src = `${env.WEB_URL}/embed/${link.code}`;
  return c.json({
    code: link.code,
    previewUrl: src,
    iframe: `<iframe src="${src}" title="ANSER coding and marking — INKJETPRINT" style="width:100%;min-height:900px;border:0" loading="lazy"></iframe>`,
    link: `${env.WEB_URL}/r/${link.code}`,
    rules: [
      "No prices anywhere on your site for INKJETPRINT products — customers get their price on the quote.",
      "Use the product photos and wording from the website kit as they are. Don't change model names or warranty wording.",
      "Never state a warranty period for cartridges.",
      "Enquiries come through as your leads. Lead protection starts when INKJETPRINT accepts them.",
    ],
  });
});

/** Public: what an agent's embedded showcase shows. No prices. Attribution via referral code. */
growthRoutes.get("/embed/:code", async (c) => {
  const code = c.req.param("code").toUpperCase();
  const [l] = await db
    .select({ link: t.referralLinks, agent: t.businesses.name, profileStatus: t.agentProfiles.status })
    .from(t.referralLinks)
    .innerJoin(t.businesses, eq(t.businesses.id, t.referralLinks.ownerBusinessId))
    .leftJoin(t.agentProfiles, eq(t.agentProfiles.businessId, t.referralLinks.ownerBusinessId))
    .where(and(eq(t.referralLinks.code, code), eq(t.referralLinks.kind, "agent")));
  if (!l || l.profileStatus !== "approved") notFound("This showcase link isn't active.");
  await db.update(t.referralLinks).set({ clicks: sql`${t.referralLinks.clicks} + 1` }).where(eq(t.referralLinks.id, l.link.id));
  const rows = await db
    .select({ p: t.products, cat: t.categories.name })
    .from(t.products)
    .innerJoin(t.categories, eq(t.categories.id, t.products.categoryId))
    .where(and(eq(t.products.active, true), isNull(t.products.hiddenReason), sql`${t.products.kind} in ('printer','machine','line_project')`))
    .orderBy(asc(t.categories.sortOrder), asc(t.products.sortOrder));
  return c.json({
    agent: l.agent,
    code: l.link.code,
    products: await Promise.all(rows.map(async (r) => ({ slug: r.p.slug, name: r.p.name, category: r.cat, shortDescription: r.p.shortDescription, imageUrl: await imageUrl(r.p.imageKey), warrantyText: r.p.warrantyText }))),
  });
});

/** Public: enquiry from an agent's website. Same lead conflict rules as in-app registration. */
growthRoutes.post(
  "/embed/:code/enquiry",
  zValidator("json", z.object({
    name: z.string().min(2).max(120), businessName: z.string().min(2).max(160), email: z.email(), phone: z.string().max(40).optional(),
    product: z.string().max(160).optional(), message: z.string().max(2000).optional(), privacyConsent: z.literal(true, { error: "Tick the box to agree to the privacy policy." }), marketing: z.boolean().default(false),
    website: z.string().max(200).optional(), // honeypot — bots fill it in; real users leave blank
  })),
  async (c) => {
    if (!(await hit(`enq:${clientIp(c)}`, 5, 3600))) bad("Too many enquiries from here. Call us on 0402 028 140.");
    const b = c.req.valid("json");
    // Silent success for honeypot fills so bots learn nothing.
    if (b.website) return c.json({ ok: true, ref: "OK" });
    const code = c.req.param("code").toUpperCase();
    const [l] = await db
      .select({ link: t.referralLinks, profileStatus: t.agentProfiles.status })
      .from(t.referralLinks)
      .leftJoin(t.agentProfiles, eq(t.agentProfiles.businessId, t.referralLinks.ownerBusinessId))
      .where(and(eq(t.referralLinks.code, code), eq(t.referralLinks.kind, "agent")));
    if (!l || l.profileStatus !== "approved") notFound("This enquiry form isn't active.");
    const { clash, domain } = await findProtectedLeadClash({ email: b.email, exceptAgentBusinessId: l.link.ownerBusinessId });
    const status = clash ? "conflict" : "pending";
    const [lead] = await db
      .insert(t.leads)
      .values({
        agentBusinessId: l.link.ownerBusinessId,
        businessName: b.businessName,
        contactName: b.name,
        email: b.email.toLowerCase(),
        phone: b.phone,
        emailDomain: domain,
        need: [b.product, b.message].filter(Boolean).join(" — ") || null,
        source: "agent_site",
        status,
        conflictWithLeadId: clash?.id,
      })
      .returning();
    if (b.marketing) {
      const email = b.email.toLowerCase();
      const [existing] = await db.select().from(t.mailingList).where(eq(t.mailingList.email, email));
      if (!(existing?.confirmedAt && !existing.unsubscribedAt)) {
        const confirm = token(18);
        const unsub = existing?.unsubscribeToken ?? token(18);
        await db
          .insert(t.mailingList)
          .values({
            email,
            name: b.name,
            businessName: b.businessName,
            source: "agent_site",
            agentBusinessId: l.link.ownerBusinessId,
            consentText: MAILING_CONSENT,
            confirmToken: confirm,
            unsubscribeToken: unsub,
          })
          .onConflictDoUpdate({
            target: t.mailingList.email,
            set: {
              name: b.name,
              businessName: b.businessName,
              agentBusinessId: l.link.ownerBusinessId,
              consentText: MAILING_CONSENT,
              consentAt: new Date(),
              confirmToken: confirm,
              unsubscribedAt: null,
            },
          });
        // Double opt-in for agent-site marketing (decision 54).
        await sendEmail({
          to: email,
          subject: "Confirm your INKJETPRINT email updates",
          text: `Hi ${b.name.split(" ")[0]},\n\nTap to confirm you'd like INKJETPRINT news and special offers:\n${env.WEB_URL}/mailing-list/confirm/${confirm}\n\nIf this wasn't you, ignore this email.${footer(unsub)}`,
        }).catch(() => undefined);
      }
    }
    await notify(await staffUserIds("agents"), "N-ENQ", { business: b.businessName, product: b.product ?? "" }, { fallback: { title: "Website enquiry via agent", text: "{business} — {product}", channels: "Push, email" } });
    if (!clash) {
      const agentUsers = (await db.select({ u: t.members.userId }).from(t.members).where(eq(t.members.businessId, l.link.ownerBusinessId))).map((x) => x.u);
      await notify(agentUsers, "N049", { business: b.businessName });
    }
    return c.json({ ok: true, ref: lead!.id.slice(0, 8).toUpperCase() });
  },
);
