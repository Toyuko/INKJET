/** Agent commission — plan 14.5. */
import type { ProductKind } from "./pricing";

export interface CommissionLine {
  kind: ProductKind | "voucher" | "trade_in" | "referral_credit" | "freight";
  amountCents: number; // ex GST; negative for discounts
  appliesTo?: string;
  productId?: string | null;
}

/** Eligible = printers, machines and line projects, after vouchers/deals that apply to them. Freight, installation, consumables and credits excluded. */
export function commissionableCents(lines: CommissionLine[]): number {
  const hardware = lines.filter((l) => l.kind === "printer" || l.kind === "machine" || l.kind === "line_project");
  const hardwareIds = new Set(hardware.map((l) => l.productId).filter(Boolean) as string[]);
  const discounts = lines.filter((l) => l.kind === "voucher" && l.appliesTo && hardwareIds.has(l.appliesTo));
  const total = hardware.reduce((s, l) => s + l.amountCents, 0) + discounts.reduce((s, l) => s + l.amountCents, 0);
  return Math.max(0, total);
}

export function commissionCents(lines: CommissionLine[], rate: number): number {
  return Math.round(commissionableCents(lines) * rate);
}

/** Payable after the customer has paid in full AND the 30-day return period has passed. */
export function commissionPayableFrom(paidInFullAt: Date, holdDays = 30): Date {
  return new Date(paidInFullAt.getTime() + holdDays * 864e5);
}

/** Lead protection: first valid registration wins for 90 days, reset by a new trial or quote. */
export function leadProtectedUntil(acceptedAt: Date, lastTrialOrQuoteAt: Date | null, days = 90): Date {
  const base = lastTrialOrQuoteAt && lastTrialOrQuoteAt > acceptedAt ? lastTrialOrQuoteAt : acceptedAt;
  return new Date(base.getTime() + days * 864e5);
}
