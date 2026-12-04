/**
 * The server-side pricing engine — the ONLY place price tables are read (plan 04.1, 05.3).
 * Catalogue, downloads, share links, team and gallery routes never import this file.
 */
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import {
  areaCheckStub, buildQuote, canRedeemLoyalty, freightFor, priceViewFor, quoteRoute, resolveQuoteRoute, resolveUnitPrice, DEFAULT_REWARD_SETTINGS,
  type BuiltQuote, type PriceResponse, type ProductKind, type QuoteLineInput, type RewardSettings, type Voucher, type VoucherType,
} from "@ijp/shared";
import { db, t } from "../db";
import type { Caller } from "../lib/context";
import { bad, getSetting } from "../lib/util";

async function priceContext(businessId: string | null) {
  if (!businessId) return { group: null, contracts: [], breaks: [] };
  const [biz] = await db.select({ priceGroupId: t.businesses.priceGroupId }).from(t.businesses).where(eq(t.businesses.id, businessId));
  const group = biz?.priceGroupId ? (await db.select().from(t.priceGroups).where(eq(t.priceGroups.id, biz.priceGroupId)))[0] ?? null : null;
  const contracts = await db.select().from(t.contractPrices).where(eq(t.contractPrices.businessId, businessId));
  return {
    group: group ? { percentOff: group.percentOff != null ? Number(group.percentOff) : undefined, fixedCentsByProduct: group.fixedCentsByProduct ?? undefined } : null,
    contracts: contracts.map((c) => ({ productId: c.productId, unitCents: c.unitCents, startsOn: c.startsOn, endsOn: c.endsOn })),
    breaks: await db.select().from(t.quantityBreaks),
  };
}

/** What each product shows this caller. Numbers only reach callers allowed to see them. */
export async function priceViews(actor: Caller, productIds: string[]): Promise<PriceResponse[]> {
  if (!productIds.length) return [];
  const products = await db
    .select({ id: t.products.id, kind: t.products.kind, mode: t.products.priceDisplayMode, rrp: t.priceList.rrpCents, buy: t.priceList.distributorBuyCents })
    .from(t.products)
    .leftJoin(t.priceList, eq(t.priceList.productId, t.products.id))
    .where(inArray(t.products.id, productIds));
  const viewer = { role: actor.role, approved: actor.approved, pricePermission: actor.settings.pricePermission };
  const mayRead = actor.approved && actor.role !== "public" && actor.role !== "awaiting_approval";
  const ctx = mayRead ? await priceContext(actor.businessId) : { group: null, contracts: [], breaks: [] };
  const rewards = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
  return products.map((p) => {
    if (!mayRead) return { productId: p.id, view: priceViewFor(viewer, p.mode, p.kind as ProductKind, { rrpCents: null, yourCents: null }) };
    const your = p.rrp != null ? resolveUnitPrice({ productId: p.id, qty: 1, rrpCents: p.rrp, group: ctx.group, contracts: ctx.contracts, breaks: ctx.breaks }).unitCents : null;
    return {
      productId: p.id,
      view: priceViewFor(viewer, p.mode, p.kind as ProductKind, { rrpCents: p.rrp ?? null, yourCents: your, buyCents: p.buy, agentRate: rewards.agentCommissionRate }),
    };
  });
}

export interface PriceQuoteInput {
  businessId: string;
  items: { productId: string; qty: number }[];
  voucherIds?: string[];
  tradeInId?: string | null;
  useReferralCredit?: boolean;
  postcode?: string | null;
  isExport?: boolean;
  source: Parameters<typeof quoteRoute>[0]["source"];
  accountApproved: boolean;
}

export interface PricedQuote {
  built: BuiltQuote | null; // null when an item has no RRP yet — staff price it
  route: "auto" | "review";
  reasons: string[];
  lineInputs: QuoteLineInput[];
}

export async function priceQuote(i: PriceQuoteInput): Promise<PricedQuote> {
  if (!i.items.length) bad("Add at least one item.");
  const ids = i.items.map((x) => x.productId);
  const rows = await db
    .select({ p: t.products, rrp: t.priceList.rrpCents })
    .from(t.products)
    .leftJoin(t.priceList, eq(t.priceList.productId, t.products.id))
    .where(inArray(t.products.id, ids));
  const ctx = await priceContext(i.businessId);
  const reasons: string[] = [];
  const lineInputs: QuoteLineInput[] = [];
  let missingPrice = false;
  for (const it of i.items) {
    const r = rows.find((x) => x.p.id === it.productId);
    if (!r || !r.p.active) bad("One of the items isn't available.");
    if (r.rrp == null) missingPrice = true;
    const unit = r.rrp != null ? resolveUnitPrice({ productId: r.p.id, qty: it.qty, rrpCents: r.rrp, group: ctx.group, contracts: ctx.contracts, breaks: ctx.breaks }).unitCents : 0;
    lineInputs.push({ productId: r.p.id, name: r.p.name, kind: r.p.kind as ProductKind, qty: it.qty, unitCents: unit, xeroItemCode: r.p.xeroItemCode, dg: r.p.dgFlag, isCartridge: r.p.isCartridge });
  }
  if (missingPrice) reasons.push("Price not set for an item — staff to price it");

  // Vouchers: must belong to this business, unused, not reversed, not expired.
  const vrows = i.voucherIds?.length
    ? await db.select().from(t.vouchers).where(and(inArray(t.vouchers.id, i.voucherIds), eq(t.vouchers.businessId, i.businessId), isNull(t.vouchers.usedOnQuoteId), isNull(t.vouchers.reversedAt), gt(t.vouchers.expiresAt, new Date())))
    : [];
  if ((i.voucherIds?.length ?? 0) !== vrows.length) bad("A voucher can't be used (used, expired or not yours).");
  if (vrows.some((v) => v.type === "loyalty_printer")) {
    const [lc] = await db.select().from(t.loyaltyCounters).where(eq(t.loyaltyCounters.businessId, i.businessId));
    if (!canRedeemLoyalty(lc?.lastRedemptionQuarter ?? null)) bad("One cartridge loyalty voucher can be redeemed per quarter. Bank this one for next quarter.");
  }
  const vouchers: Voucher[] = vrows.map((v) => ({ id: v.id, type: v.type as VoucherType, percent: Number(v.percent), productIds: v.productIds ?? undefined, expiresAt: v.expiresAt.toISOString() }));

  // Trade-in allowance (admin-valued) only once staff have valued it.
  let tradeIn: { id: string; allowanceCents: number; appliesToProductId: string } | null = null;
  if (i.tradeInId) {
    const [ti] = await db.select().from(t.tradeIns).where(and(eq(t.tradeIns.id, i.tradeInId), eq(t.tradeIns.businessId, i.businessId)));
    if (!ti) bad("Trade-in not found.");
    const printer = lineInputs.find((l) => l.kind === "printer" || l.kind === "machine");
    if (ti.offerCents != null && printer) tradeIn = { id: ti.id, allowanceCents: ti.offerCents, appliesToProductId: printer.productId };
    reasons.push("Trade-in");
  }

  // Referral credit (never on consumables — enforced in buildQuote).
  let credit = 0;
  const creditIds: string[] = [];
  if (i.useReferralCredit) {
    const credits = await db.select().from(t.creditLedger).where(and(eq(t.creditLedger.businessId, i.businessId), isNull(t.creditLedger.appliedQuoteId), isNull(t.creditLedger.reversedAt)));
    for (const c of credits) {
      if (c.expiresAt && c.expiresAt < new Date()) continue;
      credit += c.amountCents;
      creditIds.push(c.id);
    }
  }

  // Freight from the admin table; no rule → staff review.
  let freight = 0;
  if (i.postcode) {
    const rules = await db.select().from(t.freightRules);
    const sizeClass = rows.some((r) => r.p.sizeClass === "pallet") ? "pallet" : rows.some((r) => r.p.sizeClass === "carton") ? "carton" : "parcel";
    const goods = lineInputs.reduce((s, l) => s + l.unitCents * l.qty, 0);
    const f = freightFor(rules, i.postcode, sizeClass, goods);
    if (f == null) reasons.push("Freight to be quoted");
    else freight = f;
  }

  const built = missingPrice ? null : buildQuote({ lines: lineInputs, vouchers, tradeIn, referralCreditCents: credit, referralCreditIds: creditIds, freightCents: freight, gstRate: i.isExport ? 0 : 0.1 });

  // v3.1 area-check gate (stub until Agents 01/07 ship area_checks + allocations). Keep this call site.
  const area = areaCheckStub({
    source: i.source === "get_my_price" ? "get_my_price" : "quote",
    businessId: i.businessId,
    postcode: i.postcode,
    lineKinds: lineInputs.map((l) => l.kind),
  });
  if (!area.proceed) bad("This request needs an INKJETPRINT agent check before we can quote. We'll be in touch.");
  if (area.forceReview) reasons.push(...(area.reasons.length ? area.reasons : ["Area check requires staff review"]));

  const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.quotes).where(eq(t.quotes.businessId, i.businessId));
  const rewards = await getSetting<RewardSettings>("rewards", DEFAULT_REWARD_SETTINGS);
  const r = quoteRoute({
    accountApproved: i.accountApproved,
    isFirstQuote: n === 0,
    lineKinds: lineInputs.map((l) => l.kind),
    anyDangerousGoods: lineInputs.some((l) => l.dg),
    subtotalCents: built?.subtotalCents ?? 0,
    voucherCount: vouchers.length,
    hasTradeIn: Boolean(i.tradeInId),
    isExport: Boolean(i.isExport),
    autoLimitCents: rewards.autoQuoteLimitCents,
    source: i.source,
    flagged: area.forceReview,
  });
  // Auto is only allowed when the pure router and every staff reason are empty.
  const routed = resolveQuoteRoute(r, reasons);
  return { built, route: routed.route, reasons: routed.reasons, lineInputs };
}
