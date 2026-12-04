/** Downloads library, Watch tab, gallery, customer video uploads, rewards and referral link. Plan 10.3, 11, 12. */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { addDays, DEFAULT_REWARD_SETTINGS, loyaltyProgress, videoRewardOptions, type DownloadItem, type RewardSettings, type RewardsSummary } from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { requireApproved, requireBusiness, requireCan, requireUser, type AppEnv, type Caller } from "../lib/context";
import { notify, staffUserIds } from "../lib/notify";
import { imageUrl, ownsUploadKey, signedGet } from "../lib/storage";
import { bad, getSetting, notFound, shortCode } from "../lib/util";
import { putObject, watermarkPdf } from "../services/documents";
import { cachedYouTube } from "../services/youtube";

export const libraryRoutes = new Hono<AppEnv>();

const FAMILY_TAGS: [RegExp, string][] = [[/SPH/i, "SPH"], [/X1 Lite/i, "X1_LITE"], [/\bX1\b/i, "X1"], [/\bA1\b/i, "A1"], [/U2/i, "U2_PROS"]];

async function ownedFamilies(a: Caller): Promise<Set<string>> {
  if (!a.businessId) return new Set();
  const rows = await db.select({ f: t.products.modelFamily }).from(t.equipment).innerJoin(t.products, eq(t.products.id, t.equipment.productId)).where(eq(t.equipment.businessId, a.businessId));
  return new Set(rows.map((r) => r.f).filter(Boolean) as string[]);
}

function access(doc: typeof t.documents.$inferSelect, a: Caller, owned: Set<string>): { ok: boolean; reason?: string } {
  if (a.isStaff) return { ok: true };
  switch (doc.audience) {
    case "public":
      return { ok: true };
    case "registered":
      return a.userId ? { ok: true } : { ok: false, reason: "Sign in to open" };
    case "approved":
      return a.approved ? { ok: true } : { ok: false, reason: "For approved customers and agents" };
    case "registered_model": {
      if (!a.approved) return { ok: false, reason: "For registered owners of this model" };
      if (a.role === "agent" || a.role === "distributor") return { ok: true };
      const fams = doc.productTags.flatMap((p) => FAMILY_TAGS.filter(([re]) => re.test(p)).map(([, f]) => f));
      return fams.length === 0 || fams.some((f) => owned.has(f)) ? { ok: true } : { ok: false, reason: "Register this printer model to download" };
    }
    case "agents":
      return a.approved && (a.role === "agent" || a.role === "distributor") ? { ok: true } : { ok: false, reason: "Agents only" };
    default:
      return { ok: false, reason: "Not available" };
  }
}

libraryRoutes.get("/downloads", async (c) => {
  const a = c.get("actor");
  const q = c.req.query("q")?.toLowerCase();
  const section = c.req.query("section");
  const product = c.req.query("product");
  const owned = await ownedFamilies(a);
  const docs = await db.select().from(t.documents).where(eq(t.documents.active, true)).orderBy(t.documents.section, t.documents.title);
  const out: DownloadItem[] = [];
  for (const d of docs) {
    if (d.audience === "staff" && !a.isStaff) continue;
    if (d.audience === "agents" && !(a.role === "agent" || a.role === "distributor" || a.isStaff)) continue; // agents' library is invisible to customers
    if (section && d.section !== section) continue;
    if (product && !d.productTags.some((p) => p.toLowerCase().includes(product.toLowerCase()))) continue;
    if (q && !`${d.title} ${d.productTags.join(" ")}`.toLowerCase().includes(q)) continue;
    const acc = access(d, a, owned);
    out.push({ id: d.id, title: d.title, section: d.section, product: d.productTags[0] ?? null, sizeMb: d.sizeMb ? Number(d.sizeMb) : null, locked: !acc.ok, lockReason: acc.reason, updatedLabel: d.replacedAt ? "Updated" : null, fileType: d.fileName.split(".").pop()?.toUpperCase() ?? "" });
  }
  return c.json(out);
});

libraryRoutes.post("/downloads/:id/link", async (c) => {
  const a = c.get("actor");
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, c.req.param("id")));
  if (!d || !d.active) notFound();
  const acc = access(d, a, await ownedFamilies(a));
  if (!acc.ok) bad(acc.reason ?? "Not available");
  if (d.containsPrices && !(a.role === "agent" || a.role === "distributor" || a.isStaff)) bad("Not available");
  let key = d.storageKey;
  if (d.watermark && d.fileName.toLowerCase().endsWith(".pdf") && a.userId && !a.isStaff) {
    const stamp = `${a.name ?? a.email} · ${a.businessName ?? ""} · ${new Date().toLocaleDateString("en-AU")} · INKJETPRINT confidential`;
    const wm = await watermarkPdf(d.storageKey, stamp);
    key = `watermarked/${a.userId}/${d.id}.pdf`;
    await putObject(key, wm, "application/pdf");
  }
  await db.insert(t.downloadLogs).values({ userId: a.userId, documentId: d.id, ip: c.req.header("x-forwarded-for")?.split(",")[0], device: c.req.header("user-agent")?.slice(0, 120) });
  const big = Number(d.sizeMb ?? 0) > 200;
  return c.json({ url: await signedGet(key, { seconds: big ? 60 * 60 * 24 : env.SIGNED_URL_SECONDS, downloadName: d.fileName }), fileName: d.fileName, resumable: big });
});

/** Share a brochure or product link (no prices, ever). */
libraryRoutes.post("/share", zValidator("json", z.object({ targetType: z.enum(["product", "document", "video"]), targetId: z.string() })), async (c) => {
  const a = c.get("actor");
  requireUser(a);
  const code = shortCode(9);
  await db.insert(t.shareLinks).values({ code, ownerUserId: a.userId, ownerBusinessId: a.businessId, ...c.req.valid("json"), expiresAt: addDays(new Date(), 90) });
  return c.json({ url: `${env.WEB_URL}/s/${code}` });
});

// ---------------------------- Watch tab and gallery -----------------------

libraryRoutes.get("/watch", async (c) => {
  const a = c.get("actor");
  const hosted = await db.select().from(t.videos).where(and(eq(t.videos.status, "published"), eq(t.videos.source, "hosted"), sql`${t.videos.audience} in ('everyone','approved')`)).orderBy(t.videos.code);
  const visible = hosted.filter((v) => v.audience === "everyone" || a.approved);
  return c.json({
    youtube: await cachedYouTube(),
    branded: await Promise.all(visible.slice(0, 60).map(async (v) => ({ id: v.id, title: v.title, url: await signedGet(v.storageKey!, { seconds: 3600 }), poster: await imageUrl(v.posterKey), products: v.productTags }))),
  });
});

libraryRoutes.get("/gallery", async (c) => {
  const rows = await db.select().from(t.galleryItems).where(eq(t.galleryItems.permission, "public")).orderBy(desc(t.galleryItems.createdAt)).limit(200);
  return c.json(await Promise.all(rows.map(async (g) => ({ ...g, url: await imageUrl(g.mediaKey) }))));
});

/** Customer uploads a video of their printer running (reward on approval). */
libraryRoutes.post(
  "/videos",
  zValidator("json", z.object({ storageKey: z.string(), equipmentId: z.uuid().optional(), product: z.string().optional(), lineSpeed: z.string().optional(), permissionLevel: z.enum(["internal", "anonymous_public", "public_with_name", "case_study"]), consentPeopleShown: z.literal(true) })),
  async (c) => {
    const a = c.get("actor");
    requireApproved(a);
    requireCan(a, "upload_video");
    const b = c.req.valid("json");
    if (!ownsUploadKey(b.storageKey, a.userId)) bad("Upload the video again.");
    const [v] = await db.insert(t.videos).values({ source: "upload", storageKey: b.storageKey, title: `${a.businessName} — ${b.product ?? "printer"} running`, audience: "staff", status: "pending", permissionLevel: b.permissionLevel, uploadedByUserId: a.userId, businessId: a.businessId, equipmentId: b.equipmentId, productTags: b.product ? [b.product] : [] }).returning();
    await notify(await staffUserIds("videos"), "N-VIDEO", { business: a.businessName }, { fallback: { title: "Video to review", text: "{business} uploaded a video.", channels: "Push" } });
    return c.json({ id: v!.id, status: "pending" }, 201);
  },
);

// ---------------------------- Rewards ------------------------------------

libraryRoutes.get("/rewards", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const s = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
  const [lc] = await db.select().from(t.loyaltyCounters).where(eq(t.loyaltyCounters.businessId, a.businessId));
  const vs = await db.select().from(t.vouchers).where(and(eq(t.vouchers.businessId, a.businessId), isNull(t.vouchers.usedOnQuoteId), isNull(t.vouchers.reversedAt), gt(t.vouchers.expiresAt, new Date())));
  const credits = await db.select().from(t.creditLedger).where(and(eq(t.creditLedger.businessId, a.businessId), isNull(t.creditLedger.appliedQuoteId), isNull(t.creditLedger.reversedAt)));
  const [link] = await db.select().from(t.referralLinks).where(and(eq(t.referralLinks.ownerBusinessId, a.businessId), eq(t.referralLinks.kind, a.role === "agent" ? "agent" : "customer")));
  const pending = await db.select({ id: t.videos.id, title: t.videos.title, highQuality: t.videos.highQuality }).from(t.videos).where(and(eq(t.videos.businessId, a.businessId), eq(t.videos.status, "approved"), isNull(t.videos.rewardVoucherId)));
  const label = (type: string, pct: number) => ({ video_ink: `${Math.round(pct * 100)}% off your next ink order`, video_cartridge: `${Math.round(pct * 100)}% off one cartridge`, video_printer: `${Math.round(pct * 100)}% off a new ANSER printer`, loyalty_printer: `${Math.round(pct * 100)}% off any one ANSER printer`, deal: `${Math.round(pct * 100)}% app deal` })[type] ?? type;
  const summary: RewardsSummary & { pendingVideoRewards: unknown[] } = {
    loyalty: loyaltyProgress({ units: lc?.units ?? 0, vouchersIssued: lc?.vouchersIssued ?? 0 }, s),
    vouchers: vs.map((v) => ({ id: v.id, type: v.type, label: label(v.type, Number(v.percent)), expiresAt: v.expiresAt.toISOString() })),
    creditCents: credits.filter((x) => !x.expiresAt || x.expiresAt > new Date()).reduce((n, x) => n + x.amountCents, 0),
    referral: { code: link?.code ?? "", url: link ? `${env.WEB_URL}/r/${link.code}` : "", signups: link?.signups ?? 0 },
    pendingVideoRewards: pending.map((p) => ({ videoId: p.id, title: p.title, options: videoRewardOptions(p.highQuality, s) })),
  };
  return c.json(summary);
});

/** After staff approve a video, the customer picks ONE voucher. */
libraryRoutes.post("/rewards/video/:videoId/choose", zValidator("json", z.object({ type: z.enum(["video_ink", "video_cartridge", "video_printer"]) })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  requireCan(a, "choose_reward");
  const [v] = await db.select().from(t.videos).where(and(eq(t.videos.id, c.req.param("videoId")), eq(t.videos.businessId, a.businessId), eq(t.videos.status, "approved"), isNull(t.videos.rewardVoucherId)));
  if (!v) bad("This reward has already been chosen or isn't ready.");
  const s = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
  const opt = videoRewardOptions(v.highQuality, s).find((o) => o.type === c.req.valid("json").type)!;
  const [voucher] = await db.insert(t.vouchers).values({ businessId: a.businessId, type: opt.type, percent: String(opt.percent), source: "video", sourceId: v.id, expiresAt: addDays(new Date(), opt.validDays) }).returning();
  await db.update(t.videos).set({ rewardVoucherId: voucher!.id }).where(eq(t.videos.id, v.id));
  return c.json({ voucherId: voucher!.id, label: opt.label, expiresAt: voucher!.expiresAt });
});
