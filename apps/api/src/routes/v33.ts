/**
 * App Plan v3.3 — Stage 1B API (brief section 2):
 *   rewards engine + wallet (3), referrals (4), customer Rewards screen data (7), terms acceptance (13),
 *   upload queue with automatic checks (9), tagged document library + bulk tags + question logging (10.6),
 *   phone-admin quick actions, status page and exports (11).
 *
 * Customer routes mount at /v1/v33/*, admin routes at /v1/admin/v33/*. Business rules live in @ijp/shared (v33/*);
 * this file only loads data, calls them, and writes results. Prices never leave this file except inside the
 * redemption preview, which is gated on see_prices exactly like a protected quote (H2).
 */
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import {
  autoCheckUpload,
  can,
  canMoveReferral,
  checkQualification,
  emailDomain,
  isTermsSet,
  isSafePublicUrl,
  isValidAbn,
  mayContactReferred,
  mentionsRestrictedCompany,
  normaliseLink,
  parseBulkTagCsv,
  planRedemption,
  platformForLink,
  REFERRAL_TYPE_LABELS,
  referralPath,
  resolveV33Settings,
  REWARD_EVENTS,
  rewardOptions,
  routeUpload,
  sampledForHumanCheck,
  stageAfterTypeChange,
  termsOutstanding,
  TERMS_SETS,
  UPLOAD_PURPOSES,
  v33AudienceFromLegacy,
  validateRule,
  validateUploadDecision,
  validateV33Settings,
  DOC_AUDIENCES,
  DOC_COMPANIES,
  DOC_STATUSES,
  DOC_TYPES,
  type ReferralStage,
  type ReferralType,
  type RewardRule,
  type TermsMoment,
  type TermsSet,
  type V33Settings,
} from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { requireAdmin, requireApproved, requireBusiness, requireCan, requireStaff, requireUser, type AppEnv, type Caller } from "../lib/context";
import { enqueue, hit } from "../lib/queue";
import { clientIp } from "../lib/security";
import { ownsUploadKey } from "../lib/storage";
import { audit, bad, getSetting, notFound, shortCode } from "../lib/util";
import { abrConfigured, lookupAbn } from "../services/abn";
import { chooseReward, clawbackInvoice, fireReferralStage, fireRewardEvent, loadV33Settings, rowToRule, seedDefaultRules, V33_SETTINGS_KEY, walletFor } from "../services/rewards-engine";

export const v33Routes = new Hono<AppEnv>();
export const adminV33Routes = new Hono<AppEnv>();

// ---------------------------------------------------------------------------
// Terms gate (13). Text is written by a lawyer (decision 108); until a set is published nothing is required.
// ---------------------------------------------------------------------------

async function currentTermsVersions(): Promise<Partial<Record<TermsSet, { id: string; version: string }>>> {
  const rows = await db.select({ id: t.agreements.id, type: t.agreements.type, version: t.agreements.version, publishedAt: t.agreements.publishedAt }).from(t.agreements).orderBy(desc(t.agreements.publishedAt));
  const out: Partial<Record<TermsSet, { id: string; version: string }>> = {};
  for (const r of rows) if (isTermsSet(r.type) && !out[r.type]) out[r.type] = { id: r.id, version: r.version };
  return out;
}

async function outstandingFor(userId: string, sets: TermsSet[]) {
  const current = await currentTermsVersions();
  const mine = await db.select({ type: t.agreements.type, version: t.agreements.version }).from(t.agreementAcceptances).innerJoin(t.agreements, eq(t.agreements.id, t.agreementAcceptances.agreementId)).where(eq(t.agreementAcceptances.userId, userId));
  const versions = Object.fromEntries(Object.entries(current).map(([k, v]) => [k, v!.version])) as Partial<Record<TermsSet, string>>;
  return termsOutstanding(sets, versions, mine.map((m) => ({ set: m.type, version: m.version })));
}

/** 428 with code "terms_required" — the app shows the terms, records acceptance, then retries. */
async function requireTerms(a: Caller & { userId: string }, ...sets: TermsSet[]) {
  // Fail closed (decision 113): if staff haven't published these terms yet, nobody can have accepted them.
  const current = await currentTermsVersions();
  const unpublished = sets.find((s) => !current[s]);
  if (unpublished) {
    throw new HTTPException(428, { message: `The ${TERMS_SETS[unpublished].label} aren't published yet. Please try again soon or call us on 0402 028 140.`, cause: "terms_required" });
  }
  const out = await outstandingFor(a.userId, sets);
  if (out.length) {
    throw new HTTPException(428, { message: `Please accept the ${TERMS_SETS[out[0]!.set].label} first.`, cause: "terms_required" });
  }
}

v33Routes.get("/v33/terms", async (c) => {
  const rows = await db.select().from(t.agreements).orderBy(desc(t.agreements.publishedAt));
  const seen = new Set<string>();
  const current = rows.filter((r) => isTermsSet(r.type) && !seen.has(r.type) && seen.add(r.type));
  return c.json({ terms: current.map((r) => ({ set: r.type, label: TERMS_SETS[r.type as TermsSet].label, version: r.version, text: r.text, publishedAt: r.publishedAt })) });
});

v33Routes.get("/v33/terms/outstanding", zValidator("query", z.object({ moment: z.string().optional() })), async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const moment = c.req.valid("query").moment as TermsMoment | undefined;
  // Default: everything this user has accepted before (re-acceptance on version change) + sign-up terms.
  const sets = moment ? (Object.keys(TERMS_SETS) as TermsSet[]).filter((k) => TERMS_SETS[k].when === moment) : (Object.keys(TERMS_SETS) as TermsSet[]);
  const out = await outstandingFor(a.userId, sets);
  const signInCheck = moment ? out : out.filter((o) => o.reaccept || TERMS_SETS[o.set].when === "sign_up");
  return c.json({ outstanding: signInCheck.map((o) => ({ ...o, label: TERMS_SETS[o.set].label })) });
});

v33Routes.post(
  "/v33/terms/accept",
  zValidator("json", z.object({ set: z.string(), version: z.string().min(1), name: z.string().min(2).max(120), position: z.string().max(80).optional(), device: z.string().max(200).optional() })),
  async (c) => {
    const a = c.get("actor");
    requireUser(a);
    const b = c.req.valid("json");
    if (!isTermsSet(b.set)) bad("Unknown terms.");
    const current = (await currentTermsVersions())[b.set];
    if (!current || current.version !== b.version) bad("These terms have been updated. Please read the latest version.", "terms_changed");
    await db.insert(t.agreementAcceptances).values({ agreementId: current.id, userId: a.userId, businessId: a.businessId, name: b.name, position: b.position, ip: clientIp(c), device: b.device ?? c.req.header("user-agent")?.slice(0, 200) ?? null });
    return c.json({ ok: true });
  },
);

// ---------------------------------------------------------------------------
// Rewards screen (7)
// ---------------------------------------------------------------------------

const WAYS_TO_EARN = ["register_printers", "add_line_machines", "refer_business", "refer_supplier", "introduce_seller", "upload_video", "list_old_equipment"] as const;

v33Routes.get("/v33/rewards", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const now = new Date();
  const { settings: s, wallet, partnerRate } = await walletFor(a.businessId, now);
  const vouchers = await db
    .select()
    .from(t.vouchers)
    .where(and(eq(t.vouchers.businessId, a.businessId), eq(t.vouchers.type, "v33"), isNull(t.vouchers.usedOnQuoteId), isNull(t.vouchers.usedOnInvoiceId), isNull(t.vouchers.reversedAt), gt(t.vouchers.expiresAt, now)))
    .orderBy(asc(t.vouchers.expiresAt));
  const choices = await db.select().from(t.rewardClaims).where(and(eq(t.rewardClaims.accountId, a.businessId), eq(t.rewardClaims.status, "awaiting_choice")));
  const ruleNames = choices.length ? await db.select({ id: t.rewardRules.id, name: t.rewardRules.name }).from(t.rewardRules).where(inArray(t.rewardRules.id, choices.map((x) => x.ruleId))) : [];
  const [season] = await db.select().from(t.seasons).where(and(lt(t.seasons.startsAt, now), gt(t.seasons.endsAt, now))).limit(1);
  const offers = await db.select({ id: t.offers.id, name: t.offers.name, shortDescription: t.offers.shortDescription, fullTerms: t.offers.fullTerms, imageKey: t.offers.imageKey, isFlash: t.offers.isFlash, endsAt: t.offers.endsAt }).from(t.offers).where(and(eq(t.offers.status, "live"), lt(t.offers.startsAt, now), gt(t.offers.endsAt, now)));
  // Ways to earn: progress counts (no prices, no amounts owed).
  const n = sql<number>`count(*)::int`;
  const [printers] = await db.select({ n }).from(t.equipment).where(eq(t.equipment.businessId, a.businessId));
  const [machines] = await db.select({ n: sql<number>`count(distinct ${t.lineMachines.printerId})::int` }).from(t.lineMachines).where(eq(t.lineMachines.accountId, a.businessId));
  const refs = await db.select({ type: t.referrals.type }).from(t.referrals).where(eq(t.referrals.referrerAccountId, a.businessId));
  const [videos] = await db.select({ n }).from(t.uploads).where(and(eq(t.uploads.accountId, a.businessId), eq(t.uploads.purpose, "video_reward"), eq(t.uploads.decision, "approved")));
  const [listings] = await db.select({ n }).from(t.tradeIns).where(eq(t.tradeIns.businessId, a.businessId));
  const done: Record<(typeof WAYS_TO_EARN)[number], number> = {
    register_printers: printers?.n ?? 0,
    add_line_machines: machines?.n ?? 0,
    refer_business: refs.filter((r) => r.type === "A").length,
    refer_supplier: refs.filter((r) => r.type === "B").length,
    introduce_seller: refs.filter((r) => r.type === "C").length,
    upload_video: videos?.n ?? 0,
    list_old_equipment: listings?.n ?? 0,
  };
  const [link] = await db.select().from(t.referralLinks).where(and(eq(t.referralLinks.ownerBusinessId, a.businessId), eq(t.referralLinks.kind, "customer")));
  return c.json({
    canSpend: a.approved && can(a, "accept_and_pay"),
    canChoose: a.approved && can(a, "choose_reward"),
    wallet: { points: wallet.availablePoints, pendingPoints: wallet.pendingPoints, valueCents: wallet.valueCents, expiringSoon: wallet.expiringSoon, pointValueCents: s.pointValueCents },
    partnerRate: partnerRate ? { percent: partnerRate.rate, status: partnerRate.status } : null,
    vouchers: vouchers.map((v) => ({ id: v.id, code: v.code, scopes: v.scopes, percent: Number(v.percent) || null, maxCartridges: v.maxCartridges, maxItems: v.maxItems, expiresAt: v.expiresAt })),
    choices: choices.map((ch) => ({ id: ch.id, reward: ruleNames.find((r) => r.id === ch.ruleId)?.name ?? "Reward", options: ch.options.map((o, i) => ({ index: i, ...describeOption(o, s) })) })),
    season: season ? { name: season.name, endsAt: season.endsAt } : null,
    offers,
    waysToEarn: WAYS_TO_EARN.map((k) => ({ key: k, done: done[k] })),
    referralLink: link ? { code: link.code, url: `${env.WEB_URL}/r/${link.code}` } : null,
    // Programme terms shown before a type C referral and in the wallet (4.5). Rates only — never prices (H2).
    programme: { partnerRatePercent: s.partnerRatePercent, partnerRateActiveWindowMonths: s.partnerRateActiveWindowMonths, qualifiedMaxPerSeason: s.referralQualifiedMaxPerSeason, pointsExpiryMonths: s.pointsExpiryMonths },
  });
});

function describeOption(o: ReturnType<typeof rewardOptions>[number], s: V33Settings): { type: string; label: string } {
  const pct = (p?: number) => `${Math.round((p ?? 0) * 100)}%`;
  switch (o.type) {
    case "points":
      return { type: o.type, label: o.points ? `${o.points.toLocaleString("en-AU")} points` : o.percentOfAmount ? `Points worth ${pct(o.percentOfAmount)} of the order${o.maxValueCents ? ` (up to ${Math.floor(o.maxValueCents / s.pointValueCents).toLocaleString("en-AU")} points)` : ""}` : "Points" };
    case "voucher":
      return { type: o.type, label: o.label ? `${pct(o.percent)} ${o.label.toLowerCase()}` : `${pct(o.percent)} off` };
    case "partner_rate":
      return { type: o.type, label: `Partner Rate: ${pct(o.percent)} off your own consumables` };
    case "free_item":
      return { type: o.type, label: o.item };
    case "commission_bonus":
      return { type: o.type, label: `+${pct(o.rate)} hardware commission` };
    case "credit":
      return { type: o.type, label: "Account credit" };
  }
}

v33Routes.post("/v33/rewards/claims/:id/choose", zValidator("json", z.object({ index: z.number().int().min(0).max(5) })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "choose_reward");
  const r = await chooseReward(c.req.param("id"), a.businessId, c.req.valid("json").index, a.userId);
  if (!r.ok) bad(r.message);
  return c.json({ ok: true });
});

/**
 * Redemption preview on a protected quote (3.5): applicable vouchers, Partner Rate and points, best preselected.
 * H2: only for people who may see prices; lines come from the server-side quote snapshot, never the client.
 */
v33Routes.get("/v33/quotes/:id/redemption", async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "see_prices");
  const [q] = await db.select().from(t.quotes).where(and(eq(t.quotes.id, c.req.param("id")), eq(t.quotes.businessId, a.businessId)));
  if (!q?.lines) notFound("Quote not ready yet.");
  const productIds = q.lines.map((l) => l.productId).filter((x): x is string => Boolean(x));
  const prods = productIds.length ? await db.select({ id: t.products.id, isCartridge: t.products.isCartridge }).from(t.products).where(inArray(t.products.id, productIds)) : [];
  const PRODUCT_KINDS = new Set(["printer", "consumable", "accessory", "spare_part", "machine", "line_project", "service", "software"]);
  const lines = q.lines
    .filter((l) => l.productId && PRODUCT_KINDS.has(l.kind))
    .map((l) => ({ productId: l.productId!, name: l.description, kind: l.kind as "printer", unitCents: l.unitCents, qty: l.qty, isCartridge: prods.find((p) => p.id === l.productId)?.isCartridge ?? false }));
  const now = new Date();
  const { settings: s, wallet, partnerRate } = await walletFor(a.businessId, now);
  const vs = await db.select().from(t.vouchers).where(and(eq(t.vouchers.businessId, a.businessId), eq(t.vouchers.type, "v33"), isNull(t.vouchers.usedOnQuoteId), isNull(t.vouchers.reversedAt), gt(t.vouchers.expiresAt, now)));
  const plan = planRedemption(
    {
      lines,
      vouchers: vs.map((v) => ({ id: v.id, code: v.code ?? v.id.slice(0, 8), source: v.source, scopes: (v.scopes ?? []) as never, percent: Number(v.percent) || null, amountCents: v.amountCents, maxDiscountCents: v.maxDiscountCents, minOrderCents: v.minOrderCents, maxCartridges: v.maxCartridges, maxItems: v.maxItems, expiresAt: v.expiresAt.toISOString(), stackingGroup: v.stackingGroup })),
      partnerRate: partnerRate?.status === "active" ? partnerRate.rate : 0,
      availablePoints: wallet.availablePoints,
      canPurchase: can(a, "accept_and_pay"),
    },
    s,
    now,
  );
  return c.json(plan);
});

// ---------------------------------------------------------------------------
// Referrals (4)
// ---------------------------------------------------------------------------

const referralIn = z.object({
  type: z.enum(["A", "B", "C"]),
  businessName: z.string().trim().min(2).max(160),
  contactName: z.string().trim().max(120).optional(),
  email: z.email().optional(),
  phone: z.string().trim().max(30).optional(),
  abn: z.string().trim().max(20).optional(),
  note: z.string().trim().max(1000).optional(),
  contactConsent: z.boolean(),
  source: z.enum(["form", "my_line", "my_suppliers"]).default("form"),
  supplierId: z.uuid().optional(),
});

v33Routes.post("/v33/referrals", zValidator("json", referralIn), async (c) => {
  const a = c.get("actor");
  requireBusiness(a); // H5: a referral belongs to the business account
  if (!(await hit(`ref:${a.businessId}`, 30, 86400))) bad("That's a lot of referrals today. Try again tomorrow.");
  await requireTerms(a, "rewards_referrals");
  const b = c.req.valid("json");
  if (!b.email && !b.phone) bad("Add a phone number or email.");
  const abn = b.abn?.replace(/\s/g, "") || null;
  if (abn && !isValidAbn(abn)) bad("That ABN isn't valid.");
  const [r] = await db
    .insert(t.referrals)
    .values({
      code: `R-${shortCode(5)}`,
      referrerAccountId: a.businessId,
      referrerUserId: a.userId,
      type: b.type,
      businessName: b.businessName,
      contactName: b.contactName,
      email: b.email?.toLowerCase(),
      emailDomain: b.email ? emailDomain(b.email) : null,
      phone: b.phone,
      abn,
      note: b.note,
      contactConsent: b.contactConsent,
      source: b.source,
      supplierId: b.supplierId,
      stageDates: { submitted: new Date().toISOString() },
    })
    .returning();
  if (b.supplierId) await db.update(t.suppliers).set({ referralId: r!.id }).where(and(eq(t.suppliers.id, b.supplierId), eq(t.suppliers.accountId, a.businessId)));
  await audit(a.userId, "referral_submitted", "referral", r!.id, null, { type: b.type, consent: b.contactConsent });
  // H6: without consent we never contact them — the app shows the referrer's own link to send instead.
  const [link] = await db.select().from(t.referralLinks).where(and(eq(t.referralLinks.ownerBusinessId, a.businessId), eq(t.referralLinks.kind, "customer")));
  return c.json({ id: r!.id, code: r!.code, stage: r!.stage, message: "Thanks! We'll check the details and let you know.", shareLink: b.contactConsent ? null : link ? `${env.WEB_URL}/r/${link.code}` : null }, 201);
});

v33Routes.get("/v33/referrals", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const rows = await db.select().from(t.referrals).where(eq(t.referrals.referrerAccountId, a.businessId)).orderBy(desc(t.referrals.createdAt)).limit(200);
  return c.json({
    types: REFERRAL_TYPE_LABELS,
    referrals: rows.map((r) => ({ id: r.id, code: r.code, type: r.type, businessName: r.businessName, stage: r.stage, path: referralPath(r.type as ReferralType), stageDates: r.stageDates, createdAt: r.createdAt })),
  });
});

// ---------------------------------------------------------------------------
// Upload queue (9)
// ---------------------------------------------------------------------------

v33Routes.post(
  "/v33/uploads",
  zValidator("json", z.object({ type: z.enum(["video", "photo", "post_link"]), purpose: z.enum(UPLOAD_PURPOSES), fileKey: z.string().max(400).optional(), link: z.url().optional(), mime: z.string().max(80).optional(), sizeBytes: z.number().int().nonnegative().optional(), sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(), printerId: z.uuid().optional(), milestoneStep: z.number().int().min(1).max(6).optional() })),
  async (c) => {
    const a = c.get("actor");
    requireUser(a);
    if (!(await hit(`upl:${a.userId}`, 40, 86400))) bad("Too many uploads today. Try again tomorrow.");
    await requireTerms(a, "uploads");
    const b = c.req.valid("json");
    if (b.type !== "post_link" && (!b.fileKey || !ownsUploadKey(b.fileKey, a.userId))) bad("Upload the file again.");
    if (b.type === "post_link" && !b.link) bad("Paste the link to your post.");
    if (b.printerId && a.businessId) {
      const [eqp] = await db.select({ id: t.equipment.id }).from(t.equipment).where(and(eq(t.equipment.id, b.printerId), eq(t.equipment.businessId, a.businessId)));
      if (!eqp) bad("That printer isn't on your account.");
    }
    const s = await loadV33Settings();
    const linkNorm = b.link ? normaliseLink(b.link) : null;
    const known = await db.select({ sha: t.uploads.sha256, link: t.uploads.linkNormalised }).from(t.uploads).where(or(b.sha256 ? eq(t.uploads.sha256, b.sha256) : sql`false`, linkNorm ? eq(t.uploads.linkNormalised, linkNorm) : sql`false`));
    let linkStatus: number | null = null;
    if (b.link && !isSafePublicUrl(b.link)) bad("Use the public https link to your post.");
    if (b.link) {
      try {
        // "Post link opens": HEAD (GET if refused), 5 s timeout, redirects NOT followed (a 3xx counts as opening).
        // Only the status code is kept — the response body is never read or returned (SSRF guard + isSafePublicUrl).
        let res = await fetch(b.link, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000) });
        if (res.status === 405 || res.status === 403) res = await fetch(b.link, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(5000) });
        await res.body?.cancel();
        linkStatus = res.status;
      } catch (e) {
        console.warn("[uploads] link check failed", e instanceof Error ? e.message : e);
        linkStatus = null; // unknown — a person checks it
      }
    }
    const check = autoCheckUpload({ type: b.type, mime: b.mime, sizeBytes: b.sizeBytes, sha256: b.sha256, link: b.link, knownHashes: new Set(known.map((k) => k.sha).filter((x): x is string => Boolean(x))), knownLinks: new Set(known.map((k) => k.link).filter((x): x is string => Boolean(x))), linkStatus }, s);
    // Stage 1B: no AI result yet, so routeUpload always returns human_review (and H7 forbids anything else here).
    const route = routeUpload({ purpose: b.purpose, rewardIsPointsOnly: false, autoCheck: check, ai: null }, s);
    const [u] = await db
      .insert(t.uploads)
      .values({ uploaderId: a.userId, accountId: a.businessId, type: b.type, purpose: b.purpose, platform: b.link ? platformForLink(b.link) : null, fileKey: b.fileKey, link: b.link, linkNormalised: linkNorm, mime: b.mime, sizeBytes: b.sizeBytes, sha256: b.sha256, printerId: b.printerId, milestoneStep: b.milestoneStep, autoCheckResult: check, route })
      .returning();
    return c.json({ id: u!.id, decision: "pending", problems: check.problems, help: "Need help getting it right? Call 0402 028 140." }, 201);
  },
);

v33Routes.get("/v33/uploads", async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const rows = await db.select({ id: t.uploads.id, type: t.uploads.type, purpose: t.uploads.purpose, link: t.uploads.link, decision: t.uploads.decision, reason: t.uploads.reason, problems: t.uploads.autoCheckResult, createdAt: t.uploads.createdAt }).from(t.uploads).where(eq(t.uploads.uploaderId, a.userId)).orderBy(desc(t.uploads.createdAt)).limit(100);
  return c.json({ uploads: rows });
});

// ---------------------------------------------------------------------------
// My line (5.1): the machine a registered printer is fitted to. Fires line_machine_added (once per printer).
// ---------------------------------------------------------------------------

export const MACHINE_TYPES = ["vffs_bagger", "flow_wrapper", "thermoformer", "tray_sealer", "filler", "labeller", "carton_taper", "conveyor", "other"] as const;

async function ownPrinter(a: Caller & { businessId: string }, id: string) {
  const [e] = await db.select({ id: t.equipment.id }).from(t.equipment).where(and(eq(t.equipment.id, id), eq(t.equipment.businessId, a.businessId)));
  if (!e) notFound("That printer isn't on your account.");
  return e;
}

v33Routes.get("/v33/printers/:id/line-machine", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const e = await ownPrinter(a, c.req.param("id"));
  const rows = await db.select().from(t.lineMachines).where(and(eq(t.lineMachines.printerId, e.id), eq(t.lineMachines.accountId, a.businessId))).orderBy(desc(t.lineMachines.createdAt));
  return c.json({ machineTypes: MACHINE_TYPES, machines: rows });
});

v33Routes.post(
  "/v33/printers/:id/line-machine",
  zValidator("json", z.object({ machineType: z.enum(MACHINE_TYPES), brand: z.string().trim().max(80).optional(), model: z.string().trim().max(80).optional(), supplierName: z.string().trim().max(120).optional(), supplierContact: z.string().trim().max(120).optional(), bracket: z.string().trim().max(120).optional(), photocell: z.string().trim().max(120).optional(), encoder: z.string().trim().max(120).optional(), photoKey: z.string().max(400).optional() })),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    const e = await ownPrinter(a, c.req.param("id"));
    const b = c.req.valid("json");
    if (b.photoKey && !ownsUploadKey(b.photoKey, a.userId)) bad("Upload the photo again.");
    const [cat] = b.brand && b.model ? await db.select({ id: t.machineCatalogue.id }).from(t.machineCatalogue).where(and(eq(t.machineCatalogue.brand, b.brand), eq(t.machineCatalogue.model, b.model))) : [];
    const [row] = await db.insert(t.lineMachines).values({ accountId: a.businessId, printerId: e.id, catalogueId: cat?.id ?? null, ...b }).returning();
    // Limit "once per printer" is on the seeded rule, so adding a second machine to the same printer earns nothing.
    await enqueue("rewards", { kind: "v33_event", event: "line_machine_added", accountId: a.businessId, sourceRef: row!.id, targetRef: e.id }, { jobId: `v33-line-${row!.id}` });
    return c.json(row, 201);
  },
);

// ---------------------------------------------------------------------------
// Search and question logging (10.6 — Stage 1B logs every search; Stage 2 adds answers)
// ---------------------------------------------------------------------------

function accessLevelOf(a: Caller): "public" | "customer" | "seller" | "staff" {
  if (a.isStaff) return "staff";
  if (a.role === "agent" || a.role === "distributor") return "seller";
  return a.approved ? "customer" : "public";
}

v33Routes.post("/v33/search-log", zValidator("json", z.object({ q: z.string().trim().min(1).max(500), place: z.string().max(40).optional(), kind: z.enum(["search", "question"]).default("search"), resultCount: z.number().int().nonnegative().optional() })), async (c) => {
  const a = c.get("actor");
  if (!(await hit(`qlog:${a.userId ?? clientIp(c)}`, 300, 3600))) return c.json({ ok: true, logged: false });
  const b = c.req.valid("json");
  await db.insert(t.aiQuestions).values({ userId: a.userId, accountId: a.businessId, accessLevel: accessLevelOf(a), kind: b.kind, place: b.place, question: b.q, answered: (b.resultCount ?? 0) > 0 });
  return c.json({ ok: true, logged: true });
});

// ===========================================================================
// Admin (/v1/admin/v33/*) — staff only; every write is audited.
// ===========================================================================

adminV33Routes.use("/v33/*", async (c, next) => {
  requireStaff(c.get("actor"));
  return next();
});

async function restrictedTerms(): Promise<string[]> {
  return (await getSetting<string[] | null>("ef_restricted_terms", null)) ?? [];
}

// ---- Settings (H8)

adminV33Routes.get("/v33/settings", async (c) => c.json(await loadV33Settings()));

adminV33Routes.put("/v33/settings", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const raw = (await c.req.json()) as Partial<V33Settings>;
  const merged = resolveV33Settings({ ...(await getSetting<Partial<V33Settings> | null>(V33_SETTINGS_KEY, null)), ...raw });
  const errs = validateV33Settings(merged);
  if (errs.length) bad(errs.join(" "));
  const before = await getSetting(V33_SETTINGS_KEY, null);
  await db.insert(t.settings).values({ key: V33_SETTINGS_KEY, value: merged, updatedByUserId: a.userId }).onConflictDoUpdate({ target: t.settings.key, set: { value: merged, updatedByUserId: a.userId, updatedAt: new Date() } });
  await audit(a.userId, "settings_update", "settings", V33_SETTINGS_KEY, before, merged);
  return c.json(merged);
});

// ---- Rules (3)

const ruleIn = z.object({
  name: z.string().trim().min(2).max(120),
  event: z.string(),
  conditions: z.record(z.string(), z.unknown()),
  reward: z.record(z.string(), z.unknown()),
  limits: z.record(z.string(), z.unknown()).default({}),
  stackingGroup: z.string().trim().max(40).nullable().default(null),
  seasonId: z.uuid().nullable().optional(),
  offerId: z.uuid().nullable().optional(),
  startsAt: z.iso.datetime().nullable().optional(),
  endsAt: z.iso.datetime().nullable().optional(),
});

async function checkRule(b: z.infer<typeof ruleIn>): Promise<RewardRule> {
  const rule = { id: "", name: b.name, event: b.event as RewardRule["event"], conditions: b.conditions as unknown as RewardRule["conditions"], reward: b.reward as unknown as RewardRule["reward"], limits: b.limits as RewardRule["limits"], stackingGroup: b.stackingGroup, status: "draft" as const, startsAt: b.startsAt ?? null, endsAt: b.endsAt ?? null };
  if (!("give" in rule.reward) && !("choice" in rule.reward)) bad('Reward must be { "give": … } or { "choice": [ … ] }.');
  const errs = validateRule(rule, await loadV33Settings());
  const hit4 = mentionsRestrictedCompany(`${b.name} ${JSON.stringify(b.reward)}`, await restrictedTerms());
  if (hit4) errs.push(`Customer-facing text can't mention "${hit4}" (hard rule H4).`);
  if (errs.length) bad(errs.join(" "));
  return rule;
}

adminV33Routes.get("/v33/rules", async (c) => {
  const rows = await db.select().from(t.rewardRules).orderBy(asc(t.rewardRules.event), asc(t.rewardRules.name));
  const stats = await db.select({ ruleId: t.rewardClaims.ruleId, claims: sql<number>`count(*)::int`, valueCents: sql<number>`coalesce(sum(${t.rewardClaims.valueCents}),0)::int` }).from(t.rewardClaims).where(ne(t.rewardClaims.status, "reversed")).groupBy(t.rewardClaims.ruleId);
  return c.json({ events: REWARD_EVENTS, rules: rows.map((r) => ({ ...r, stats: stats.find((x) => x.ruleId === r.id) ?? { claims: 0, valueCents: 0 } })) });
});

adminV33Routes.post("/v33/rules/seed", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  return c.json({ added: await seedDefaultRules(a.userId) });
});

adminV33Routes.post("/v33/rules", zValidator("json", ruleIn), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "rewards");
  const b = c.req.valid("json");
  const rule = await checkRule(b);
  const [row] = await db
    .insert(t.rewardRules)
    .values({ name: b.name, event: rule.event, conditions: rule.conditions, rewardType: rewardOptions(rule.reward)[0]!.type, reward: rule.reward, limits: rule.limits, stackingGroup: b.stackingGroup, seasonId: b.seasonId ?? null, offerId: b.offerId ?? null, startsAt: b.startsAt ? new Date(b.startsAt) : null, endsAt: b.endsAt ? new Date(b.endsAt) : null, status: "draft", createdByUserId: a.userId, updatedByUserId: a.userId })
    .returning();
  await audit(a.userId, "rule_create", "reward_rules", row!.id, null, row);
  return c.json(row, 201);
});

adminV33Routes.patch("/v33/rules/:id", zValidator("json", ruleIn), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "rewards");
  const [before] = await db.select().from(t.rewardRules).where(eq(t.rewardRules.id, c.req.param("id")));
  if (!before) notFound("Rule not found.");
  const b = c.req.valid("json");
  const rule = await checkRule(b);
  const [row] = await db
    .update(t.rewardRules)
    .set({ name: b.name, event: rule.event, conditions: rule.conditions, rewardType: rewardOptions(rule.reward)[0]!.type, reward: rule.reward, limits: rule.limits, stackingGroup: b.stackingGroup, seasonId: b.seasonId ?? null, offerId: b.offerId ?? null, startsAt: b.startsAt ? new Date(b.startsAt) : null, endsAt: b.endsAt ? new Date(b.endsAt) : null, updatedByUserId: a.userId, updatedAt: new Date() })
    .where(eq(t.rewardRules.id, before.id))
    .returning();
  await audit(a.userId, "rule_update", "reward_rules", before.id, before, row);
  return c.json(row);
});

adminV33Routes.post("/v33/rules/:id/status", zValidator("json", z.object({ status: z.enum(["draft", "scheduled", "live", "paused", "ended"]) })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "rewards");
  const [before] = await db.select().from(t.rewardRules).where(eq(t.rewardRules.id, c.req.param("id")));
  if (!before) notFound("Rule not found.");
  const status = c.req.valid("json").status;
  if (status === "live") {
    // Re-validate against the current settings before anything goes live (settings may have changed since save).
    const errs = validateRule(rowToRule(before), await loadV33Settings());
    if (errs.length) bad(errs.join(" "));
  }
  const [row] = await db.update(t.rewardRules).set({ status, updatedByUserId: a.userId, updatedAt: new Date() }).where(eq(t.rewardRules.id, before.id)).returning();
  await audit(a.userId, "rule_status", "reward_rules", before.id, { status: before.status }, { status });
  return c.json(row);
});

// ---- Wallet corrections, manual awards, clawback (H9: all ledger rows)

/**
 * Staff award by hand, with a reason (event manual_award). Either a direct points row (award or correction), or
 * fire the live manual_award rules (e.g. a voucher template) — never both, so nothing is given twice.
 */
adminV33Routes.post("/v33/rewards/manual", zValidator("json", z.object({ accountId: z.uuid(), points: z.number().int().refine((n) => n !== 0, "Points can't be zero.").optional(), fireManualAwardRules: z.boolean().default(false), reason: z.string().trim().min(3).max(300) })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "rewards");
  const b = c.req.valid("json");
  const [biz] = await db.select({ id: t.businesses.id }).from(t.businesses).where(eq(t.businesses.id, b.accountId));
  if (!biz) notFound("Account not found.");
  if (b.fireManualAwardRules) {
    if (b.points !== undefined) bad("Give points directly or fire the manual award rules, not both.");
    const result = await fireRewardEvent({ event: "manual_award", accountId: b.accountId, sourceRef: `manual:${crypto.randomUUID()}`, actorUserId: a.userId });
    await audit(a.userId, "manual_award_rules", "businesses", b.accountId, null, { reason: b.reason, result });
    return c.json(result, 201);
  }
  if (b.points === undefined) bad("Enter the points to award or correct.");
  const s = await loadV33Settings();
  const expires = new Date();
  expires.setUTCMonth(expires.getUTCMonth() + s.pointsExpiryMonths);
  const [row] = await db.insert(t.rewardLedger).values({ accountId: b.accountId, sourceEvent: b.points > 0 ? "manual_award" : "correction", sourceRef: null, points: b.points, status: b.points > 0 ? "available" : "used", expiresAt: b.points > 0 ? expires : null, reason: b.reason, actorUserId: a.userId }).returning();
  await audit(a.userId, b.points > 0 ? "points_award" : "points_correction", "reward_ledger", row!.id, null, b);
  return c.json(row, 201);
});

adminV33Routes.post("/v33/rewards/clawback", zValidator("json", z.object({ xeroInvoiceId: z.string().min(3).max(80), reason: z.string().trim().min(3).max(300) })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "rewards");
  const b = c.req.valid("json");
  return c.json(await clawbackInvoice(b.xeroInvoiceId, b.reason, a.userId));
});

adminV33Routes.get("/v33/rewards/claims", zValidator("query", z.object({ status: z.string().optional(), accountId: z.uuid().optional() })), async (c) => {
  const q = c.req.valid("query");
  const rows = await db
    .select({ claim: t.rewardClaims, rule: t.rewardRules.name, business: t.businesses.name })
    .from(t.rewardClaims)
    .innerJoin(t.rewardRules, eq(t.rewardRules.id, t.rewardClaims.ruleId))
    .innerJoin(t.businesses, eq(t.businesses.id, t.rewardClaims.accountId))
    .where(and(q.status ? eq(t.rewardClaims.status, q.status) : undefined, q.accountId ? eq(t.rewardClaims.accountId, q.accountId) : undefined))
    .orderBy(desc(t.rewardClaims.createdAt))
    .limit(200);
  return c.json({ claims: rows });
});

adminV33Routes.get("/v33/wallets/:accountId", async (c) => {
  const w = await walletFor(c.req.param("accountId"));
  return c.json({ wallet: w.wallet, partnerRate: w.partnerRate, ledger: w.rows.slice(0, 200) });
});

// ---- Referral queue (4.6)

adminV33Routes.get("/v33/referrals", zValidator("query", z.object({ stage: z.string().optional() })), async (c) => {
  const stage = c.req.valid("query").stage;
  const rows = await db
    .select({ r: t.referrals, referrer: t.businesses.name })
    .from(t.referrals)
    .innerJoin(t.businesses, eq(t.businesses.id, t.referrals.referrerAccountId))
    .where(stage ? eq(t.referrals.stage, stage) : undefined)
    .orderBy(desc(t.referrals.createdAt))
    .limit(200);
  return c.json({ referrals: rows.map(({ r, referrer }) => ({ ...r, referrer, mayContact: mayContactReferred({ contactConsent: r.contactConsent, signedUpViaReferrerLink: r.signedUpViaLink }) })) });
});

async function qualificationFor(r: typeof t.referrals.$inferSelect) {
  const [referrer] = await db.select().from(t.businesses).where(eq(t.businesses.id, r.referrerAccountId));
  const referrerDomains = await db.select({ email: t.user.email }).from(t.members).innerJoin(t.user, eq(t.user.id, t.members.userId)).where(eq(t.members.businessId, r.referrerAccountId)).limit(5);
  let abnValid: boolean | null = r.abnValid;
  if (r.abn && abnValid === null && abrConfigured()) {
    try {
      const res = await lookupAbn(r.abn);
      abnValid = Boolean(res?.active);
      await db.update(t.referrals).set({ abnValid }).where(eq(t.referrals.id, r.id));
    } catch (e) {
      console.warn("[referrals] ABN lookup failed", e instanceof Error ? e.message : e);
    }
  }
  // Existing customer / prospect / open quote / agent-allocated (v3.1 14.7) — ABN, email domain or phone.
  let existingMatch: { kind: "customer" | "prospect" | "open_quote" | "agent_allocated"; name: string } | null = null;
  if (r.abn) {
    const [b] = await db.select().from(t.businesses).where(eq(t.businesses.abn, r.abn));
    if (b) {
      const [openQ] = await db.select({ id: t.quotes.id }).from(t.quotes).where(and(eq(t.quotes.businessId, b.id), inArray(t.quotes.status, ["requested", "draft", "sent", "viewed"]))).limit(1);
      existingMatch = { kind: openQ ? "open_quote" : b.accessLevel === "approved" ? "customer" : "prospect", name: b.name };
    }
    const [alloc] = existingMatch ? [] : await db.select({ name: t.agentAllocations.businessName }).from(t.agentAllocations).where(and(eq(t.agentAllocations.abn, r.abn), inArray(t.agentAllocations.status, ["nominated", "approved"])));
    if (alloc) existingMatch = { kind: "agent_allocated", name: alloc.name };
  }
  if (!existingMatch && (r.abn || r.emailDomain || r.phone)) {
    const [lead] = await db
      .select({ name: t.leads.businessName })
      .from(t.leads)
      .where(or(r.abn ? eq(t.leads.abn, r.abn) : sql`false`, r.emailDomain ? eq(t.leads.emailDomain, r.emailDomain) : sql`false`, r.phone ? eq(t.leads.phone, r.phone) : sql`false`))
      .limit(1);
    if (lead) existingMatch = { kind: "prospect", name: lead.name };
  }
  const [earlier] = await db
    .select({ id: t.referrals.id, at: t.referrals.createdAt })
    .from(t.referrals)
    .where(and(ne(t.referrals.id, r.id), ne(t.referrals.referrerAccountId, r.referrerAccountId), ne(t.referrals.stage, "rejected"), lt(t.referrals.createdAt, r.createdAt), or(r.abn ? eq(t.referrals.abn, r.abn) : sql`false`, r.emailDomain ? eq(t.referrals.emailDomain, r.emailDomain) : sql`false`, r.phone ? eq(t.referrals.phone, r.phone) : sql`false`)))
    .orderBy(asc(t.referrals.createdAt))
    .limit(1);
  const [protectedLead] = r.abn || r.emailDomain ? await db.select({ agent: t.leads.agentBusinessId }).from(t.leads).where(and(gt(t.leads.protectedUntil, new Date()), or(r.abn ? eq(t.leads.abn, r.abn) : sql`false`, r.emailDomain ? eq(t.leads.emailDomain, r.emailDomain) : sql`false`))).limit(1) : [];
  return checkQualification({
    referred: { abn: r.abn, emailDomain: r.emailDomain, phone: r.phone },
    referrer: { abn: referrer?.abn, emailDomain: referrerDomains.map((x) => emailDomain(x.email)).find(Boolean) ?? null },
    abnValid: r.abn ? abnValid : null,
    existingMatch,
    earlierReferral: earlier ? { id: earlier.id, at: earlier.at.toISOString() } : null,
    protectedByAgentId: protectedLead?.agent ?? null,
  });
}

adminV33Routes.get("/v33/referrals/:id/checks", async (c) => {
  const [r] = await db.select().from(t.referrals).where(eq(t.referrals.id, c.req.param("id")));
  if (!r) notFound("Referral not found.");
  return c.json(await qualificationFor(r));
});

adminV33Routes.post(
  "/v33/referrals/:id/stage",
  zValidator("json", z.object({ to: z.enum(["qualified", "quote_sent", "first_paid_order", "agent_approved", "agent_paid_sale", "rejected"]), reason: z.string().trim().max(300).optional(), codingOrMarkingSupplier: z.boolean().optional(), amountExGstCents: z.number().int().nonnegative().optional(), referredBusinessId: z.uuid().optional(), referredAgentBusinessId: z.uuid().optional() })),
  async (c) => {
    const a = c.get("actor");
    requireStaff(a, "rewards");
    const [r] = await db.select().from(t.referrals).where(eq(t.referrals.id, c.req.param("id")));
    if (!r) notFound("Referral not found.");
    const b = c.req.valid("json");
    const type = r.type as ReferralType;
    if (!canMoveReferral(type, r.stage as ReferralStage, b.to)) bad(`A type ${type} referral can't move from ${r.stage} to ${b.to}.`);
    if (b.to === "rejected" && !b.reason) bad("Give a reason.");
    let checks: Awaited<ReturnType<typeof qualificationFor>> | null = null;
    if (b.to === "qualified") {
      checks = await qualificationFor(r);
      if (b.codingOrMarkingSupplier) checks = { ...checks, canQualify: false, blocks: [...checks.blocks, "Coding and marking suppliers can't be referred."] };
      if (!checks.canQualify) bad(checks.blocks.join(" "));
    }
    // The paid-sale / paid-order stages normally move automatically from the Xero webhook (H10).
    if ((b.to === "first_paid_order" || b.to === "agent_paid_sale") && !b.reason) bad("These stages move automatically when Xero marks the invoice paid. Add a reason to move it by hand.");
    const now = new Date();
    const [row] = await db
      .update(t.referrals)
      .set({
        stage: b.to,
        stageDates: { ...r.stageDates, [b.to]: now.toISOString() },
        qualifiedByUserId: b.to === "qualified" ? a.userId : r.qualifiedByUserId,
        rejectedReason: b.to === "rejected" ? b.reason : r.rejectedReason,
        checks: checks ? { blocks: checks.blocks, warnings: checks.warnings } : r.checks,
        assignedAgentId: checks?.routeToAgentId ?? r.assignedAgentId,
        referredBusinessId: b.referredBusinessId ?? r.referredBusinessId,
        referredAgentBusinessId: b.referredAgentBusinessId ?? r.referredAgentBusinessId,
        updatedAt: now,
      })
      .where(and(eq(t.referrals.id, r.id), eq(t.referrals.stage, r.stage))) // optimistic guard (neon-http has no tx)
      .returning();
    if (!row) bad("Someone else just updated this referral. Refresh and try again.");
    await audit(a.userId, "referral_stage", "referral", r.id, { stage: r.stage }, { stage: b.to, reason: b.reason });
    const result = b.to === "rejected" || b.to === "quote_sent" ? null : await fireReferralStage(row, b.to, { amountExGstCents: b.amountExGstCents, actorUserId: a.userId, invoicePaid: true });
    return c.json({ referral: row, reward: result, routedToAgentId: checks?.routeToAgentId ?? null });
  },
);

adminV33Routes.post("/v33/referrals/:id/type", zValidator("json", z.object({ type: z.enum(["A", "B", "C"]) })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "rewards");
  const [r] = await db.select().from(t.referrals).where(eq(t.referrals.id, c.req.param("id")));
  if (!r) notFound("Referral not found.");
  const type = c.req.valid("json").type;
  const stage = stageAfterTypeChange(type, r.stage as ReferralStage);
  const [row] = await db.update(t.referrals).set({ type, stage, updatedAt: new Date() }).where(eq(t.referrals.id, r.id)).returning();
  await audit(a.userId, "referral_type", "referral", r.id, { type: r.type, stage: r.stage }, { type, stage });
  return c.json(row);
});

// ---- Trade-in / listing completed (event trade_in_or_listing)

adminV33Routes.post("/v33/trade-ins/:id/complete", zValidator("json", z.object({ note: z.string().trim().max(300).optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "approvals");
  const [row] = await db.update(t.tradeIns).set({ status: "done" }).where(and(eq(t.tradeIns.id, c.req.param("id")), ne(t.tradeIns.status, "done"), ne(t.tradeIns.status, "declined"))).returning();
  if (!row) bad("This trade-in is already finished or was declined.");
  await audit(a.userId, "trade_in_complete", "trade_in", row.id, null, c.req.valid("json"));
  await enqueue("rewards", { kind: "v33_event", event: "trade_in_or_listing", accountId: row.businessId, sourceRef: row.id, targetRef: row.id }, { jobId: `v33-tradein-${row.id}` });
  return c.json(row);
});

// ---- Upload review (9, H7: only a person rejects, with a reason)

adminV33Routes.get("/v33/uploads", zValidator("query", z.object({ decision: z.enum(["pending", "approved", "rejected"]).default("pending") })), async (c) => {
  const rows = await db.select().from(t.uploads).where(eq(t.uploads.decision, c.req.valid("query").decision)).orderBy(asc(t.uploads.createdAt)).limit(200);
  return c.json({ uploads: rows });
});

adminV33Routes.post("/v33/uploads/:id/decision", zValidator("json", z.object({ decision: z.enum(["approved", "rejected"]), reason: z.string().trim().max(500).optional() })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "videos");
  const [u] = await db.select().from(t.uploads).where(eq(t.uploads.id, c.req.param("id")));
  if (!u) notFound("Upload not found.");
  const b = c.req.valid("json");
  const err = validateUploadDecision(b.decision, { kind: "staff", userId: a.userId }, b.reason, u.purpose as (typeof UPLOAD_PURPOSES)[number]);
  if (err) bad(err);
  const [row] = await db.update(t.uploads).set({ decision: b.decision, reason: b.reason ?? null, reviewerId: a.userId, decidedAt: new Date(), sampledForCheck: sampledForHumanCheck(u.id, await loadV33Settings()) && u.route === "auto_approve" }).where(and(eq(t.uploads.id, u.id), eq(t.uploads.decision, "pending"))).returning();
  if (!row) bad("This upload has already been decided.");
  await audit(a.userId, `upload_${b.decision}`, "upload", u.id, null, b);
  // An approved customer video fires the engine (points / consumables voucher rules on video_approved).
  if (b.decision === "approved" && u.purpose === "video_reward" && u.accountId) {
    await fireRewardEvent({ event: "video_approved", accountId: u.accountId, sourceRef: u.id, targetRef: u.printerId, actorUserId: a.userId });
  }
  return c.json(row);
});

// ---- Terms publishing and acceptance export (13)

adminV33Routes.post("/v33/terms", zValidator("json", z.object({ set: z.string(), version: z.string().trim().min(1).max(30), text: z.string().min(20) })), async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const b = c.req.valid("json");
  if (!isTermsSet(b.set)) bad("Unknown terms set.");
  const hit4 = mentionsRestrictedCompany(b.text, await restrictedTerms());
  if (hit4) bad(`Terms shown to customers can't mention "${hit4}" (hard rule H4).`);
  const [row] = await db.insert(t.agreements).values({ type: b.set, version: b.version, text: b.text }).onConflictDoNothing().returning();
  if (!row) bad("That version already exists. Use a new version number.");
  await audit(a.userId, "terms_publish", "agreements", row.id, null, { set: b.set, version: b.version });
  return c.json(row, 201);
});

adminV33Routes.get("/v33/terms/acceptances", zValidator("query", z.object({ set: z.string().optional(), format: z.enum(["json", "csv"]).default("json") })), async (c) => {
  const q = c.req.valid("query");
  const rows = await db
    .select({ set: t.agreements.type, version: t.agreements.version, userId: t.agreementAcceptances.userId, email: t.user.email, name: t.agreementAcceptances.name, businessId: t.agreementAcceptances.businessId, device: t.agreementAcceptances.device, ip: t.agreementAcceptances.ip, acceptedAt: t.agreementAcceptances.acceptedAt })
    .from(t.agreementAcceptances)
    .innerJoin(t.agreements, eq(t.agreements.id, t.agreementAcceptances.agreementId))
    .leftJoin(t.user, eq(t.user.id, t.agreementAcceptances.userId))
    .where(q.set ? eq(t.agreements.type, q.set) : undefined)
    .orderBy(desc(t.agreementAcceptances.acceptedAt))
    .limit(10_000);
  if (q.format === "csv") return csvResponse(c, "terms-acceptances.csv", rows);
  return c.json({ acceptances: rows });
});

// ---- Document tags + bulk tags (10.5) — Stage 1B builds the library; nothing is indexed until Stage 2

const tagsIn = z.object({ company: z.enum(DOC_COMPANIES), aiAudience: z.enum(DOC_AUDIENCES).nullable().optional(), docType: z.enum(DOC_TYPES), docStatus: z.enum(DOC_STATUSES), modelTags: z.array(z.string().max(40)).max(20).optional() });

function tagError(company: string, audience: string | null | undefined, legacyAudience: string): string | null {
  const effective = audience ?? v33AudienceFromLegacy(legacyAudience);
  return company === "EF" && effective !== "staff" ? "Ernest Fleming documents are staff-only (hard rule H4)." : null;
}

adminV33Routes.patch("/v33/documents/:id/tags", zValidator("json", tagsIn), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "documents");
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, c.req.param("id")));
  if (!d) notFound("Document not found.");
  const b = c.req.valid("json");
  const err = tagError(b.company, b.aiAudience, d.audience);
  if (err) bad(err);
  if (b.docStatus === "approved" && (b.docType === "price_list" || d.containsPrices)) bad("Price lists and documents with prices can be stored but never approved for the assistant.");
  const [row] = await db.update(t.documents).set({ company: b.company, aiAudience: b.aiAudience ?? null, docType: b.docType, docStatus: b.docStatus, modelTags: b.modelTags ?? d.modelTags, updatedAt: new Date() }).where(eq(t.documents.id, d.id)).returning();
  await audit(a.userId, "document_tags", "documents", d.id, { company: d.company, aiAudience: d.aiAudience, docType: d.docType, docStatus: d.docStatus }, b);
  return c.json(row);
});

/** Bulk upload step 2: files are uploaded to the library as usual; this CSV tags them by file name. */
adminV33Routes.post("/v33/documents/bulk-tags", zValidator("json", z.object({ csv: z.string().min(10).max(2_000_000), dryRun: z.boolean().default(true) })), async (c) => {
  const a = c.get("actor");
  requireStaff(a, "documents");
  const b = c.req.valid("json");
  const { rows, errors } = parseBulkTagCsv(b.csv);
  const docs = rows.length ? await db.select().from(t.documents).where(inArray(t.documents.fileName, rows.map((r) => r.file))) : [];
  const missing = rows.filter((r) => !docs.some((d) => d.fileName === r.file)).map((r) => r.file);
  const blocked: string[] = [];
  const applied: string[] = [];
  for (const r of rows) {
    const d = docs.find((x) => x.fileName === r.file);
    if (!d) continue;
    if (r.status === "approved" && (r.docType === "price_list" || d.containsPrices)) {
      blocked.push(`${r.file}: price documents can't be approved for the assistant.`);
      continue;
    }
    if (!b.dryRun) {
      await db.update(t.documents).set({ company: r.company, aiAudience: r.audience, docType: r.docType, docStatus: r.status, modelTags: r.model.length ? r.model : d.modelTags, title: r.title || d.title, updatedAt: new Date() }).where(eq(t.documents.id, d.id));
    }
    applied.push(r.file);
  }
  if (!b.dryRun) await audit(a.userId, "document_bulk_tags", "documents", null, null, { applied: applied.length, errors: errors.length });
  return c.json({ dryRun: b.dryRun, applied, missing, blocked, errors });
});

// ---- Question log report (10.6)

adminV33Routes.get("/v33/questions", zValidator("query", z.object({ days: z.coerce.number().int().min(1).max(365).default(30) })), async (c) => {
  const since = new Date(Date.now() - c.req.valid("query").days * 864e5);
  const top = await db.select({ question: sql<string>`lower(${t.aiQuestions.question})`, n: sql<number>`count(*)::int` }).from(t.aiQuestions).where(gte(t.aiQuestions.createdAt, since)).groupBy(sql`lower(${t.aiQuestions.question})`).orderBy(desc(sql`count(*)`)).limit(50);
  const unanswered = await db.select({ question: sql<string>`lower(${t.aiQuestions.question})`, n: sql<number>`count(*)::int` }).from(t.aiQuestions).where(and(gte(t.aiQuestions.createdAt, since), eq(t.aiQuestions.answered, false))).groupBy(sql`lower(${t.aiQuestions.question})`).orderBy(desc(sql`count(*)`)).limit(50);
  const [cost] = await db.select({ micro: sql<number>`coalesce(sum(${t.aiQuestions.costMicroCents}),0)::int` }).from(t.aiQuestions).where(gte(t.aiQuestions.createdAt, new Date(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)));
  return c.json({ top, unanswered, aiCostThisMonthCents: Math.round((cost?.micro ?? 0) / 1_000_000) });
});

// ---- Status page and exports (11)

adminV33Routes.get("/v33/status", async (c) => {
  const backup = await getSetting<{ at: string; ok: boolean; note?: string } | null>("backup_status", null);
  const xeroSync = await getSetting<{ at: number } | null>("xero_last_sync", null);
  const [cost] = await db.select({ micro: sql<number>`coalesce(sum(${t.aiQuestions.costMicroCents}),0)::int` }).from(t.aiQuestions).where(gte(t.aiQuestions.createdAt, new Date(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)));
  const admins = await db.select({ n: sql<number>`count(*)::int` }).from(t.staff).where(eq(t.staff.role, "admin"));
  const n = sql<number>`count(*)::int`;
  const [pendingUploads] = await db.select({ n }).from(t.uploads).where(eq(t.uploads.decision, "pending"));
  const [pendingReferrals] = await db.select({ n }).from(t.referrals).where(eq(t.referrals.stage, "submitted"));
  const [choices] = await db.select({ n }).from(t.rewardClaims).where(eq(t.rewardClaims.status, "awaiting_choice"));
  return c.json({
    lastBackup: backup,
    lastXeroSync: xeroSync ? new Date(xeroSync.at).toISOString() : null,
    aiCostThisMonthCents: Math.round((cost?.micro ?? 0) / 1_000_000),
    fullAdminCount: admins[0]?.n ?? 0,
    // Brief 11: at least two full-admin accounts (Robin + one backup).
    warnings: [...((admins[0]?.n ?? 0) < 2 ? ["Only one full admin — name a backup admin (decision 101)."] : []), ...(!backup ? ["No backup recorded yet."] : [])],
    queues: { pendingUploads: pendingUploads?.n ?? 0, pendingReferrals: pendingReferrals?.n ?? 0, rewardsAwaitingChoice: choices?.n ?? 0 },
    failedJobs: null, // BullMQ / Cloudflare Queues failure counts are not exposed to the API yet (open question Q11)
  });
});

function csvEscape(v: unknown): string {
  if (v == null) return "";
  const s = v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  // Neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csvResponse(c: { body: (b: string, s: 200, h: Record<string, string>) => Response }, name: string, rows: Record<string, unknown>[]): Response {
  const cols = rows.length ? Object.keys(rows[0]!) : [];
  const body = [cols.join(","), ...rows.map((r) => cols.map((k) => csvEscape(r[k])).join(","))].join("\n");
  return c.body(body, 200, { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"` });
}

adminV33Routes.get("/v33/export/:what", async (c) => {
  const a = c.get("actor");
  requireAdmin(a);
  const what = c.req.param("what");
  let rows: Record<string, unknown>[];
  if (what === "customers") rows = await db.select({ id: t.businesses.id, name: t.businesses.name, abn: t.businesses.abn, type: t.businesses.type, accessLevel: t.businesses.accessLevel, state: t.businesses.state, createdAt: t.businesses.createdAt }).from(t.businesses).where(isNull(t.businesses.deletedAt));
  else if (what === "orders") rows = await db.select({ id: t.orders.id, businessId: t.orders.businessId, status: t.orders.status, xeroInvoiceNumber: t.orders.xeroInvoiceNumber, paidAt: t.orders.paidAt, createdAt: t.orders.createdAt }).from(t.orders);
  else if (what === "rewards") rows = await db.select().from(t.rewardLedger).orderBy(asc(t.rewardLedger.createdAt));
  else if (what === "documents") rows = await db.select({ id: t.documents.id, title: t.documents.title, fileName: t.documents.fileName, storageKey: t.documents.storageKey, audience: t.documents.audience, company: t.documents.company, aiAudience: t.documents.aiAudience, docType: t.documents.docType, docStatus: t.documents.docStatus }).from(t.documents);
  else if (what === "referrals") rows = await db.select().from(t.referrals);
  else return notFound("Export not found.");
  await audit(a.userId, "export", what, null);
  return csvResponse(c, `${what}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
});

