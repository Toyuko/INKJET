/**
 * Redemption (brief 3.5): on quote request or acceptance, show the vouchers and points that apply, preselect the
 * best, one tap to apply. Every discount is written to the Xero quote/invoice as its own line naming the reward.
 *
 * H1 is enforced here a second time (rule validation is the first): at most one consumables reward per order, the
 * consumables voucher is capped at the setting (max 10%, max 3 cartridges), and points never touch consumables.
 * Pricing itself still runs server-side only (H2): callers pass server-resolved unit prices.
 */
import type { V33Settings } from "./settings";
import { CONSUMABLES_STACKING_GROUP, type VoucherScope } from "./rules";

export type ProductKindForScope = "printer" | "consumable" | "accessory" | "spare_part" | "machine" | "line_project" | "service" | "software";

export function scopeForKind(kind: ProductKindForScope): VoucherScope {
  switch (kind) {
    case "printer":
      return "printers";
    case "machine":
    case "line_project":
      return "machines";
    case "accessory":
    case "spare_part":
      return "spares_accessories";
    case "service":
    case "software":
      return "service_training";
    case "consumable":
      return "consumables";
  }
}

export interface RedeemLine {
  productId: string;
  name: string;
  kind: ProductKindForScope;
  unitCents: number; // ex GST, server-resolved
  qty: number;
  isCartridge?: boolean;
}

export interface WalletVoucher {
  id: string;
  code: string; // e.g. R-1042, shown on the Xero line
  source: string; // referral | video | season | manual …
  scopes: VoucherScope[];
  percent?: number | null;
  amountCents?: number | null;
  maxDiscountCents?: number | null;
  minOrderCents?: number | null;
  maxCartridges?: number | null;
  maxItems?: number | null;
  expiresAt: string;
  stackingGroup?: string | null;
}

export interface DiscountLine {
  rewardId: string;
  description: string;
  amountCents: number; // positive number; the quote line is negative
  stackingGroup: string;
}

const lineTotal = (l: RedeemLine) => l.unitCents * l.qty;

export function voucherLabel(source: string, code: string): string {
  const name = source === "referral" ? "Referral voucher" : source === "video" ? "Video reward" : source === "season" ? "Season offer" : source === "partner_rate" ? "Partner Rate" : "Reward voucher";
  return `${name} ${code}`;
}

/** Discount a single voucher would give on these lines, or null with the reason it doesn't apply. */
export function voucherDiscount(v: WalletVoucher, lines: RedeemLine[], s: V33Settings, now: Date = new Date()): { cents: number } | { cents: 0; reason: string } {
  if (new Date(v.expiresAt) <= now) return { cents: 0, reason: "expired" };
  const inScope = lines.filter((l) => v.scopes.includes(scopeForKind(l.kind)));
  if (!inScope.length) return { cents: 0, reason: "nothing_in_scope" };
  const orderTotal = lines.reduce((n, l) => n + lineTotal(l), 0);
  if (v.minOrderCents && orderTotal < v.minOrderCents) return { cents: 0, reason: "below_min_order" };

  let base: number;
  if (v.scopes.includes("consumables")) {
    // H1: % on up to N cartridges (highest unit price first), never more than the hard cap.
    const pct = Math.min(v.percent ?? 0, s.consumablesRewardMaxPercent);
    const maxCarts = Math.min(v.maxCartridges ?? s.consumablesRewardMaxCartridges, s.consumablesRewardMaxCartridges);
    const units = inScope.filter((l) => l.isCartridge).flatMap((l) => Array.from({ length: l.qty }, () => l.unitCents)).sort((a, b) => b - a).slice(0, maxCarts);
    if (!units.length) return { cents: 0, reason: "no_cartridge" };
    const cents = Math.floor(units.reduce((n, u) => n + u, 0) * pct);
    return { cents: v.maxDiscountCents ? Math.min(cents, v.maxDiscountCents) : cents };
  }
  if (v.maxItems) {
    const units = inScope.flatMap((l) => Array.from({ length: l.qty }, () => l.unitCents)).sort((a, b) => b - a).slice(0, v.maxItems);
    base = units.reduce((n, u) => n + u, 0);
  } else base = inScope.reduce((n, l) => n + lineTotal(l), 0);

  let cents = v.amountCents ? Math.min(v.amountCents, base) : Math.floor(base * (v.percent ?? 0));
  if (v.maxDiscountCents) cents = Math.min(cents, v.maxDiscountCents);
  return { cents };
}

export function partnerRateDiscount(rate: number, lines: RedeemLine[]): number {
  const consumables = lines.filter((l) => l.kind === "consumable").reduce((n, l) => n + lineTotal(l), 0);
  return Math.floor(consumables * rate);
}

export interface RedemptionPlan {
  /** Everything that could apply, best first, with its discount. */
  candidates: (DiscountLine & { preselected: boolean })[];
  /** The preselected set: at most one per stacking group, one consumables reward in total. */
  applied: DiscountLine[];
  /** Points that may still be spent on the non-consumables remainder (only by a purchaser). */
  maxPoints: number;
  pointsValueCents: number;
}

/**
 * Builds the redemption shown on the quote. Vouchers without a stacking group each count as their own group
 * except that only ONE voucher can be used per order outside the consumables group (see open question Q8).
 */
export function planRedemption(
  input: { lines: RedeemLine[]; vouchers: WalletVoucher[]; partnerRate: number; availablePoints: number; canPurchase: boolean },
  s: V33Settings,
  now: Date = new Date(),
): RedemptionPlan {
  const cands: DiscountLine[] = [];
  for (const v of input.vouchers) {
    const d = voucherDiscount(v, input.lines, s, now);
    if (d.cents > 0) {
      const consumables = v.scopes.includes("consumables");
      cands.push({ rewardId: v.id, description: voucherLabel(v.source, v.code), amountCents: d.cents, stackingGroup: consumables ? CONSUMABLES_STACKING_GROUP : v.stackingGroup ?? "voucher" });
    }
  }
  if (input.partnerRate > 0) {
    const cents = partnerRateDiscount(input.partnerRate, input.lines);
    if (cents > 0) cands.push({ rewardId: "partner_rate", description: `Partner Rate ${Math.round(input.partnerRate * 100)}%`, amountCents: cents, stackingGroup: CONSUMABLES_STACKING_GROUP });
  }
  cands.sort((a, b) => b.amountCents - a.amountCents);
  const applied: DiscountLine[] = [];
  const used = new Set<string>();
  for (const c of cands) {
    if (used.has(c.stackingGroup)) continue;
    used.add(c.stackingGroup);
    applied.push(c);
  }
  const nonConsumables = input.lines.filter((l) => l.kind !== "consumable").reduce((n, l) => n + lineTotal(l), 0);
  const nonConsDiscount = applied.filter((a) => a.stackingGroup !== CONSUMABLES_STACKING_GROUP).reduce((n, a) => n + a.amountCents, 0);
  const remaining = Math.max(0, nonConsumables - nonConsDiscount);
  const maxPoints = input.canPurchase ? Math.max(0, Math.min(input.availablePoints, Math.floor(remaining / s.pointValueCents))) : 0;
  return {
    candidates: cands.map((c) => ({ ...c, preselected: applied.includes(c) })),
    applied,
    maxPoints,
    pointsValueCents: maxPoints * s.pointValueCents,
  };
}

/** H1 final guard used before anything is written to Xero: throws if the discount set breaks the consumables rule. */
export function assertConsumablesRule(applied: DiscountLine[], lines: RedeemLine[], pointsCentsOnConsumables: number, s: V33Settings): void {
  const cons = applied.filter((a) => a.stackingGroup === CONSUMABLES_STACKING_GROUP);
  if (cons.length > 1) throw new Error("Only one consumables reward can be used on an order.");
  if (pointsCentsOnConsumables > 0) throw new Error("Points can't be spent on ink or cartridges.");
  if (cons[0] && cons[0].rewardId !== "partner_rate") {
    const carts = lines.filter((l) => l.kind === "consumable" && l.isCartridge).flatMap((l) => Array.from({ length: l.qty }, () => l.unitCents)).sort((a, b) => b - a).slice(0, s.consumablesRewardMaxCartridges);
    const cap = Math.floor(carts.reduce((n, u) => n + u, 0) * s.consumablesRewardMaxPercent);
    if (cons[0].amountCents > cap) throw new Error("Consumables reward is above the 10% / 3 cartridge limit.");
  }
}
