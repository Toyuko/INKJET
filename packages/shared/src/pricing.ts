/**
 * Pricing rules — plan sections 04.1, 05 and 12.5.
 * Pure functions, integer cents, ex GST. The API runs these on the server ONLY;
 * apps never receive price data unless the viewer is allowed to see it.
 */
import type { Role } from "./roles";

export const PRICE_DISPLAY_MODES = ["hidden", "price_on_request", "rrp_only", "rrp_and_your_price"] as const;
export type PriceDisplayMode = (typeof PRICE_DISPLAY_MODES)[number];

export const PRODUCT_KINDS = [
  "printer",
  "consumable",
  "accessory",
  "spare_part",
  "machine",
  "line_project",
  "service",
  "software",
] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

/** Map the workbook's "Type" column to a pricing kind. */
export function kindFromWorkbookType(type: string): ProductKind {
  const t = type.toLowerCase();
  if (t.includes("registerable")) return "printer";
  if (t.includes("consumable")) return "consumable";
  if (t.includes("spare")) return "spare_part";
  if (t.includes("accessory")) return "accessory";
  if (t.includes("line project")) return "line_project";
  if (t.includes("machine") || t.includes("package")) return "machine";
  if (t.includes("service")) return "service";
  if (t.includes("software")) return "software";
  return "accessory";
}

/** What a viewer is shown for one product. Never a number unless the viewer may see it. */
export type PriceView =
  | { kind: "none"; action: "sign_in" | "request_quote" }
  | { kind: "request_quote" }
  | { kind: "get_my_price" }
  | { kind: "rrp"; rrpCents: number }
  | { kind: "rrp_and_yours"; rrpCents: number; yourCents: number }
  | { kind: "rrp_and_commission"; rrpCents: number; commissionCents: number | null; note: string }
  | { kind: "rrp_and_buy"; rrpCents: number; buyCents: number };

export interface ViewerForPrice {
  role: Role;
  approved: boolean;
  pricePermission: boolean;
}

export function priceViewFor(
  viewer: ViewerForPrice,
  mode: PriceDisplayMode,
  kind: ProductKind,
  prices: { rrpCents: number | null; yourCents: number | null; buyCents?: number | null; agentRate?: number },
): PriceView {
  const { role, approved, pricePermission } = viewer;
  if (role === "public" || role === "awaiting_approval" || !approved) {
    return { kind: "none", action: role === "public" ? "sign_in" : "request_quote" };
  }
  if (role === "operator" && !pricePermission) return { kind: "none", action: "request_quote" };
  if (mode === "hidden" || prices.rrpCents == null) return { kind: "request_quote" };

  if (role === "agent") {
    if (kind === "consumable") {
      return { kind: "rrp_and_commission", rrpCents: prices.rrpCents, commissionCents: null, note: "No commission on consumables" };
    }
    const rate = prices.agentRate ?? 0.3;
    const commissionable = kind === "printer" || kind === "machine" || kind === "line_project";
    return {
      kind: "rrp_and_commission",
      rrpCents: prices.rrpCents,
      commissionCents: commissionable ? Math.round(prices.rrpCents * rate) : null,
      note: commissionable ? `Estimated ${Math.round(rate * 100)}% commission, ex GST, after discounts` : "No commission on this item",
    };
  }
  if (role === "distributor" && prices.buyCents != null) {
    return { kind: "rrp_and_buy", rrpCents: prices.rrpCents, buyCents: prices.buyCents };
  }
  if (!pricePermission && role !== "owner" && role !== "staff" && role !== "admin") return { kind: "none", action: "request_quote" };

  switch (mode) {
    case "price_on_request":
      return { kind: "get_my_price" };
    case "rrp_only":
      return { kind: "rrp", rrpCents: prices.rrpCents };
    case "rrp_and_your_price":
      return prices.yourCents != null && prices.yourCents < prices.rrpCents
        ? { kind: "rrp_and_yours", rrpCents: prices.rrpCents, yourCents: prices.yourCents }
        : { kind: "rrp", rrpCents: prices.rrpCents };
  }
}

// ---------------------------------------------------------------------------
// Unit price resolution: contract price > quantity break > price group > RRP
// ---------------------------------------------------------------------------

export interface PriceGroupRule {
  percentOff?: number; // 0..1
  fixedCentsByProduct?: Record<string, number>;
}
export interface ContractPrice {
  productId: string;
  unitCents: number;
  startsOn?: string | null; // ISO date
  endsOn?: string | null;
}
export interface QuantityBreak {
  productId: string;
  minQty: number;
  unitCents: number;
}

export interface UnitPriceInput {
  productId: string;
  qty: number;
  rrpCents: number;
  group?: PriceGroupRule | null;
  contracts?: ContractPrice[];
  breaks?: QuantityBreak[];
  today?: string; // ISO date, for tests
}

export function resolveUnitPrice(i: UnitPriceInput): { unitCents: number; basis: "contract" | "quantity_break" | "price_group" | "rrp" } {
  const today = i.today ?? new Date().toISOString().slice(0, 10);
  const contract = (i.contracts ?? []).find(
    (c) => c.productId === i.productId && (!c.startsOn || c.startsOn <= today) && (!c.endsOn || c.endsOn >= today),
  );
  if (contract) return { unitCents: contract.unitCents, basis: "contract" };

  const brk = (i.breaks ?? [])
    .filter((b) => b.productId === i.productId && i.qty >= b.minQty)
    .sort((a, b) => b.minQty - a.minQty)[0];
  const groupFixed = i.group?.fixedCentsByProduct?.[i.productId];
  const groupPct = i.group?.percentOff != null ? Math.round(i.rrpCents * (1 - i.group.percentOff)) : undefined;
  const groupPrice = groupFixed ?? groupPct;

  if (brk && (groupPrice == null || brk.unitCents <= groupPrice)) return { unitCents: brk.unitCents, basis: "quantity_break" };
  if (groupPrice != null) return { unitCents: Math.min(groupPrice, i.rrpCents), basis: "price_group" };
  return { unitCents: i.rrpCents, basis: "rrp" };
}

// ---------------------------------------------------------------------------
// Quote building with vouchers, trade-in, referral credit, freight and GST
// ---------------------------------------------------------------------------

export const VOUCHER_TYPES = [
  "video_ink", // 15% (or 20%) off one consumables order
  "video_cartridge", // 30% off ONE cartridge, qty 1
  "video_printer", // 25% off one new ANSER printer
  "loyalty_printer", // 30% off one ANSER printer
  "deal", // app-only deal on printer / machine / package — never consumables
] as const;
export type VoucherType = (typeof VOUCHER_TYPES)[number];

export interface Voucher {
  id: string;
  type: VoucherType;
  percent: number; // 0..1
  /** For deals: product ids the deal applies to. Empty = any printer or machine. */
  productIds?: string[];
  expiresAt: string;
}

export interface QuoteLineInput {
  productId: string;
  name: string;
  kind: ProductKind;
  qty: number;
  unitCents: number;
  xeroItemCode?: string | null;
  dg?: boolean;
  /** Counts toward cartridge loyalty (XL = 4 handled in rewards.ts). */
  isCartridge?: boolean;
}

export type AdjustmentKind = "voucher" | "trade_in" | "referral_credit" | "freight";

export interface QuoteLine {
  productId: string | null;
  description: string;
  qty: number;
  unitCents: number; // negative for adjustments
  amountCents: number;
  kind: ProductKind | AdjustmentKind;
  appliesTo?: string; // product id the adjustment relates to
  sourceId?: string; // voucher id, trade-in id, credit id
  xeroAccount?: "sales" | "voucher_video" | "voucher_loyalty" | "voucher_deal" | "trade_in" | "referral_credit" | "freight";
}

export class PricingRuleError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export interface BuildQuoteInput {
  lines: QuoteLineInput[];
  vouchers?: Voucher[];
  tradeIn?: { id: string; allowanceCents: number; appliesToProductId: string } | null;
  referralCreditCents?: number;
  referralCreditIds?: string[];
  freightCents?: number;
  gstRate?: number; // 0.1 for AU; 0 for export
  today?: string;
}

export interface BuiltQuote {
  lines: QuoteLine[];
  subtotalCents: number;
  gstCents: number;
  totalCents: number;
}

const PERCENT_VOUCHERS: VoucherType[] = ["video_printer", "loyalty_printer", "deal"];

/** Build the quote lines in the fixed order from plan 12.5: price → % voucher → trade-in → referral credit → freight → GST. */
export function buildQuote(input: BuildQuoteInput): BuiltQuote {
  const today = input.today ?? new Date().toISOString().slice(0, 10);
  const out: QuoteLine[] = [];
  for (const l of input.lines) {
    if (l.qty <= 0 || !Number.isInteger(l.qty)) throw new PricingRuleError("bad_qty", `Quantity must be a whole number for ${l.name}`);
    out.push({
      productId: l.productId,
      description: l.name,
      qty: l.qty,
      unitCents: l.unitCents,
      amountCents: l.unitCents * l.qty,
      kind: l.kind,
      xeroAccount: "sales",
    });
  }

  const vouchers = input.vouchers ?? [];
  for (const v of vouchers) {
    if (v.expiresAt.slice(0, 10) < today) throw new PricingRuleError("voucher_expired", "This voucher has expired.");
  }

  // Consumable vouchers: only video_ink or video_cartridge, at most one of them.
  const consumableVouchers = vouchers.filter((v) => v.type === "video_ink" || v.type === "video_cartridge");
  if (consumableVouchers.length > 1) throw new PricingRuleError("one_consumable_voucher", "Only one ink voucher can be used on an order.");
  const cv = consumableVouchers[0];
  if (cv) {
    const consumables = input.lines.filter((l) => l.kind === "consumable");
    if (consumables.length === 0) throw new PricingRuleError("no_consumables", "This voucher only applies to ink and cartridges.");
    if (cv.type === "video_ink") {
      const base = consumables.reduce((s, l) => s + l.unitCents * l.qty, 0);
      const amt = Math.round(base * cv.percent);
      out.push({ productId: null, description: `Video reward — ${Math.round(cv.percent * 100)}% off this ink order`, qty: 1, unitCents: -amt, amountCents: -amt, kind: "voucher", sourceId: cv.id, xeroAccount: "voucher_video" });
    } else {
      const cart = consumables.filter((l) => l.isCartridge).sort((a, b) => b.unitCents - a.unitCents)[0];
      if (!cart) throw new PricingRuleError("no_cartridge", "The single cartridge voucher needs a cartridge on the order.");
      const amt = Math.round(cart.unitCents * cv.percent); // quantity 1 only
      out.push({ productId: null, description: `Video reward — ${Math.round(cv.percent * 100)}% off one ${cart.name}`, qty: 1, unitCents: -amt, amountCents: -amt, kind: "voucher", appliesTo: cart.productId, sourceId: cv.id, xeroAccount: "voucher_video" });
    }
  }

  // Printer / machine % vouchers: ONE per printer, never on consumables.
  const pct = vouchers.filter((v) => PERCENT_VOUCHERS.includes(v.type));
  const printerLines = input.lines.filter((l) => l.kind === "printer" || l.kind === "machine" || l.kind === "line_project");
  const usedFor = new Set<string>();
  for (const v of pct) {
    if ((v.type === "video_printer" || v.type === "loyalty_printer")) {
      const target = printerLines.find((l) => l.kind === "printer" && !usedFor.has(l.productId));
      if (!target) {
        if (printerLines.some((l) => l.kind === "printer")) throw new PricingRuleError("one_percent_voucher", "Only one percentage voucher can be used on each printer.");
        throw new PricingRuleError("no_printer", "This voucher applies to an ANSER printer.");
      }
      usedFor.add(target.productId);
      const amt = Math.round(target.unitCents * v.percent); // one printer (unit), not the whole quantity
      out.push({ productId: null, description: `${v.type === "loyalty_printer" ? "Cartridge loyalty" : "Video reward"} — ${Math.round(v.percent * 100)}% off one ${target.name}`, qty: 1, unitCents: -amt, amountCents: -amt, kind: "voucher", appliesTo: target.productId, sourceId: v.id, xeroAccount: v.type === "loyalty_printer" ? "voucher_loyalty" : "voucher_video" });
    } else {
      const target = printerLines.find((l) => (!v.productIds?.length || v.productIds.includes(l.productId)) && !usedFor.has(l.productId));
      if (!target) throw new PricingRuleError("deal_not_applicable", "This deal doesn't apply to anything on this quote, or the item already has a voucher.");
      usedFor.add(target.productId);
      const amt = Math.round(target.unitCents * target.qty * v.percent);
      out.push({ productId: null, description: `App deal — ${Math.round(v.percent * 100)}% off ${target.name}`, qty: 1, unitCents: -amt, amountCents: -amt, kind: "voucher", appliesTo: target.productId, sourceId: v.id, xeroAccount: "voucher_deal" });
    }
  }

  if (input.tradeIn) {
    const target = printerLines.find((l) => l.productId === input.tradeIn!.appliesToProductId);
    if (!target) throw new PricingRuleError("trade_in_target", "A trade-in must be against a new printer or machine on this quote.");
    const a = input.tradeIn.allowanceCents;
    out.push({ productId: null, description: "Trade-in allowance (subject to inspection)", qty: 1, unitCents: -a, amountCents: -a, kind: "trade_in", appliesTo: target.productId, sourceId: input.tradeIn.id, xeroAccount: "trade_in" });
  }

  if (input.referralCreditCents && input.referralCreditCents > 0) {
    const nonConsumable = out
      .filter((l) => l.kind !== "consumable" && (l.kind !== "voucher" || !consumableVouchers.some((c) => c.id === l.sourceId)))
      .reduce((s, l) => s + l.amountCents, 0);
    const usable = Math.max(0, Math.min(input.referralCreditCents, nonConsumable));
    if (usable > 0) {
      out.push({ productId: null, description: "Referral credit (not usable on ink or cartridges)", qty: 1, unitCents: -usable, amountCents: -usable, kind: "referral_credit", sourceId: input.referralCreditIds?.join(","), xeroAccount: "referral_credit" });
    }
  }

  if (input.freightCents && input.freightCents > 0) {
    out.push({ productId: null, description: "Freight", qty: 1, unitCents: input.freightCents, amountCents: input.freightCents, kind: "freight", xeroAccount: "freight" });
  }

  const subtotalCents = out.reduce((s, l) => s + l.amountCents, 0);
  if (subtotalCents < 0) throw new PricingRuleError("negative_total", "Discounts can't be more than the quote value.");
  const gstCents = Math.round(subtotalCents * (input.gstRate ?? 0.1));
  return { lines: out, subtotalCents, gstCents, totalCents: subtotalCents + gstCents };
}

/** A promo code, deal or credit can never touch a consumable line (plan 05.3). */
export function assertNoConsumableDiscount(kind: ProductKind, voucherType: VoucherType | "promo" | "credit"): void {
  if (kind === "consumable" && voucherType !== "video_ink" && voucherType !== "video_cartridge") {
    throw new PricingRuleError("no_consumable_discounts", "No discounts apply to ink or cartridges, except a video reward ink voucher.");
  }
}

// ---------------------------------------------------------------------------
// Automatic vs reviewed quotes (plan 05.2)
// ---------------------------------------------------------------------------

export interface RouteInput {
  accountApproved: boolean;
  isFirstQuote: boolean;
  lineKinds: ProductKind[];
  anyDangerousGoods: boolean;
  subtotalCents: number;
  voucherCount: number;
  hasTradeIn: boolean;
  isExport: boolean;
  autoLimitCents: number; // default 500000 = $5,000 ex GST
  source: "catalogue" | "get_my_price" | "reorder" | "team_request" | "rfq" | "trial" | "agent" | "sample" | "trade_in" | "po_upload";
  flagged?: boolean;
}

export function quoteRoute(i: RouteInput): { route: "auto" | "review"; reasons: string[] } {
  const reasons: string[] = [];
  if (!i.accountApproved) reasons.push("Account not approved yet");
  if (i.isFirstQuote) reasons.push("First quote for this account");
  // Auto path is deliberately narrow: under limit, approved account, no special freight/vouchers/trade-ins.
  if (i.subtotalCents > i.autoLimitCents) reasons.push("Over the automatic quote limit");
  if (i.lineKinds.some((k) => !["consumable", "accessory", "printer"].includes(k))) reasons.push("Includes machines, parts, services or projects");
  if (i.anyDangerousGoods) reasons.push("Dangerous goods freight");
  if (i.voucherCount > 1) reasons.push("More than one voucher");
  if (i.hasTradeIn) reasons.push("Trade-in");
  if (i.isExport) reasons.push("NZ or export");
  if (["rfq", "trial", "sample", "trade_in", "po_upload", "team_request"].includes(i.source)) reasons.push("Always reviewed for this request type");
  if (i.flagged) reasons.push("Flagged for review");
  return { route: reasons.length ? "review" : "auto", reasons };
}

/** True only when the pure router and every extra staff reason are empty — used by the API pricing service. */
export function resolveQuoteRoute(router: { route: "auto" | "review"; reasons: string[] }, extraReasons: string[]): { route: "auto" | "review"; reasons: string[] } {
  const reasons = [...new Set([...router.reasons, ...extraReasons])];
  return { route: reasons.length ? "review" : "auto", reasons };
}

// ---------------------------------------------------------------------------
// Freight (admin table: zone × size class, free over threshold, DG → review)
// ---------------------------------------------------------------------------

export interface FreightRule {
  zone: string;
  sizeClass: string;
  rateCents: number;
  freeOverCents?: number | null;
}

export function postcodeZone(postcode: string): string {
  const p = Number(postcode);
  if (p >= 2000 && p <= 2234) return "SYD_METRO";
  if ((p >= 2235 && p <= 2999) || (p >= 2600 && p <= 2618)) return "NSW_ACT";
  if (p >= 3000 && p <= 3207) return "MEL_METRO";
  if (p >= 3208 && p <= 3999) return "VIC";
  if (p >= 4000 && p <= 4207) return "BNE_METRO";
  if (p >= 4208 && p <= 4999) return "QLD";
  if (p >= 5000 && p <= 5999) return "SA";
  if (p >= 6000 && p <= 6999) return "WA";
  if (p >= 7000 && p <= 7999) return "TAS";
  if (p >= 800 && p <= 999) return "NT";
  return "OTHER";
}

export function freightFor(rules: FreightRule[], postcode: string, sizeClass: string, goodsCents: number): number | null {
  const zone = postcodeZone(postcode);
  const rule = rules.find((r) => r.zone === zone && r.sizeClass === sizeClass) ?? rules.find((r) => r.zone === "OTHER" && r.sizeClass === sizeClass);
  if (!rule) return null; // staff review
  if (rule.freeOverCents != null && goodsCents >= rule.freeOverCents) return 0;
  return rule.rateCents;
}

export function formatAud(cents: number): string {
  const neg = cents < 0;
  const v = Math.abs(cents) / 100;
  return `${neg ? "−" : ""}$${v.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
