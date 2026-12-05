/**
 * Catalogue, share links, ABN lookup and error codes. NEVER returns a price (sign-off test "Price privacy").
 * Prices come only from POST /v1/prices.
 */
import { Hono } from "hono";
import { and, asc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { BRAND, lookupU2Code, sphLights, type ProductCard, type ProductDetail } from "@ijp/shared";
import { db, t } from "../db";
import type { AppEnv } from "../lib/context";
import { clientIp } from "../lib/security";
import { imageUrl } from "../lib/storage";
import { hit } from "../lib/queue";
import { bad, notFound } from "../lib/util";
import { AbrNotConfiguredError, abrConfigured, lookupAbn } from "../services/abn";
import { env } from "../env";

export const publicRoutes = new Hono<AppEnv>();

async function card(p: typeof t.products.$inferSelect, category: string): Promise<ProductCard> {
  return {
    id: p.id, slug: p.slug, name: p.name, category, kind: p.kind, shortDescription: p.shortDescription,
    imageUrl: await imageUrl(p.imageKey), priceDisplayMode: p.priceDisplayMode, registerable: p.registerable, trialEligible: p.trialEligible,
  };
}

publicRoutes.get("/catalogue/categories", async (c) => {
  const rows = await db
    .select({ id: t.categories.id, slug: t.categories.slug, name: t.categories.name, bannerKey: t.categories.bannerKey, n: sql<number>`count(${t.products.id})::int` })
    .from(t.categories)
    .leftJoin(t.products, and(eq(t.products.categoryId, t.categories.id), eq(t.products.active, true), isNull(t.products.hiddenReason)))
    .groupBy(t.categories.id)
    .orderBy(asc(t.categories.sortOrder));
  const spare = await db.select({ n: sql<number>`count(*)::int` }).from(t.spareParts).where(eq(t.spareParts.active, true));
  return c.json(
    await Promise.all(
      rows
        .map((r) => ({ ...r, n: r.slug === "spare-parts" ? spare[0]?.n ?? 0 : r.n }))
        .filter((r) => r.n > 0 || r.slug === "request-any-machine")
        .map(async (r) => ({ id: r.id, slug: r.slug, name: r.name, bannerUrl: await imageUrl(r.bannerKey), productCount: r.n })),
    ),
  );
});

publicRoutes.get("/catalogue/products", async (c) => {
  const category = c.req.query("category");
  const q = c.req.query("q")?.trim();
  const conds = [eq(t.products.active, true), isNull(t.products.hiddenReason)];
  if (category) conds.push(eq(t.categories.slug, category));
  if (q) conds.push(or(ilike(t.products.name, `%${q}%`), ilike(t.products.shortDescription, `%${q}%`), ilike(t.products.keySpecs, `%${q}%`))!);
  const rows = await db.select({ p: t.products, cat: t.categories.name }).from(t.products).innerJoin(t.categories, eq(t.categories.id, t.products.categoryId)).where(and(...conds)).orderBy(asc(t.categories.sortOrder), asc(t.products.sortOrder));
  return c.json(await Promise.all(rows.map((r) => card(r.p, r.cat))));
});

publicRoutes.get("/catalogue/products/:slug", async (c) => {
  const [r] = await db
    .select({ p: t.products, cat: t.categories.name })
    .from(t.products)
    .innerJoin(t.categories, eq(t.categories.id, t.products.categoryId))
    .where(and(or(eq(t.products.slug, c.req.param("slug")), sql`${t.products.id}::text = ${c.req.param("slug")}`), eq(t.products.active, true)));
  if (!r || r.p.hiddenReason) notFound("Product not found");
  const p = r.p;
  const media = await db.select().from(t.productMedia).where(eq(t.productMedia.productId, p.id)).orderBy(asc(t.productMedia.sortOrder));
  const vids = await db.select().from(t.videos).where(and(sql`${p.name} = any(${t.videos.productTags})`, eq(t.videos.status, "published"), or(eq(t.videos.audience, "everyone"), eq(t.videos.audience, "approved"))!));
  const brochure = p.brochureKey ? (await db.select({ id: t.documents.id, title: t.documents.title }).from(t.documents).where(eq(t.documents.storageKey, p.brochureKey)))[0] ?? null : null;
  const detail: ProductDetail = {
    ...(await card(p, r.cat)),
    keySpecs: p.keySpecs.split("·").map((s) => s.trim()).filter(Boolean),
    compatibleWith: p.compatibleWith.split(";").map((s) => s.trim()).filter(Boolean),
    warrantyText: p.kind === "consumable" ? null : p.warrantyText, // never a cartridge warranty period
    dangerousGoods: p.dgFlag,
    brochure,
    videos: vids.filter((v) => v.audience === "everyone").map((v) => ({ id: v.id, title: v.title, youtubeId: v.youtubeId })),
    gallery: (await Promise.all(media.filter((m) => m.kind === "image").map((m) => imageUrl(m.key)))).filter(Boolean) as string[],
    stockStatus: p.stockStatus,
    leadTime: p.leadTime,
    shareUrl: `${env.WEB_URL}/p/${p.slug}`,
  };
  return c.json(detail);
});

publicRoutes.get("/catalogue/spare-parts", async (c) => {
  const model = c.req.query("model");
  const rows = await db.select().from(t.spareParts).where(eq(t.spareParts.active, true)).orderBy(asc(t.spareParts.section), asc(t.spareParts.partNumber));
  const filtered = model ? rows.filter((r) => r.fits.some((f) => f.toLowerCase().includes(model.toLowerCase()))) : rows;
  return c.json(
    await Promise.all(
      filtered.map(async (s) => ({ partNumber: s.partNumber, name: s.name, section: s.section, description: s.description, fits: s.fits, imageUrl: await imageUrl(s.imageKey), thumbUrl: await imageUrl(s.thumbKey ?? s.imageKey) })),
    ),
  );
});

publicRoutes.get("/catalogue/compatibility", async (c) => c.json(await db.select().from(t.compatibility)));

publicRoutes.get("/errors/u2/:code", (c) => {
  const hitRow = lookupU2Code(c.req.param("code"));
  return hitRow ? c.json(hitRow) : c.json({ message: "We don't have that code. Send us a photo of the screen and we'll help." }, 404);
});
publicRoutes.get("/errors/sph", (c) => c.json(sphLights()));

/** ABN check at sign-up — rate limited per trusted platform IP (not client X-Forwarded-For). */
publicRoutes.get("/abn/:abn", async (c) => {
  if (!(await hit(`abn:${clientIp(c)}`, 30, 3600))) bad("Too many lookups. Try again in an hour.");
  if (!abrConfigured()) {
    return c.json({ message: "ABN Lookup isn't available yet. You can still register — we'll confirm your ABN when we approve your account.", code: "abr_not_configured" }, 503);
  }
  try {
    const r = await lookupAbn(c.req.param("abn"));
    return r ? c.json(r) : c.json({ message: "That ABN isn't valid or wasn't found." }, 404);
  } catch (e) {
    if (e instanceof AbrNotConfiguredError) {
      return c.json({ message: "ABN Lookup isn't available yet. You can still register — we'll confirm your ABN when we approve your account.", code: "abr_not_configured" }, 503);
    }
    throw e;
  }
});

/** Public share links (brochure, product, referral). No prices, ever. */
publicRoutes.get("/share/:code", async (c) => {
  const [l] = await db.select().from(t.shareLinks).where(eq(t.shareLinks.code, c.req.param("code")));
  if (!l || (l.expiresAt && l.expiresAt < new Date())) notFound("This link has expired.");
  await db.update(t.shareLinks).set({ opens: sql`${t.shareLinks.opens} + 1` }).where(eq(t.shareLinks.id, l.id));
  return c.json({ targetType: l.targetType, targetId: l.targetId });
});

publicRoutes.get("/r/:code", async (c) => {
  const code = c.req.param("code").toUpperCase();
  const [l] = await db.select({ id: t.referralLinks.id, kind: t.referralLinks.kind, owner: t.businesses.name, event: t.referralLinks.eventName }).from(t.referralLinks).innerJoin(t.businesses, eq(t.businesses.id, t.referralLinks.ownerBusinessId)).where(eq(t.referralLinks.code, code));
  if (!l) notFound("Link not found");
  await db.update(t.referralLinks).set({ clicks: sql`${t.referralLinks.clicks} + 1` }).where(eq(t.referralLinks.id, l.id));
  return c.json({ referredBy: l.owner, kind: l.kind, event: l.event, code });
});

publicRoutes.get("/brand", (c) => c.json({ name: BRAND.name, tagline: BRAND.tagline, colours: BRAND.colours }));
