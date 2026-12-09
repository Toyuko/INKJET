/**
 * Sellers, levels and EDC (brief section 8) — pure rules. Most of the screens are Stage 1C; the rules live here now so
 * the hard-rule tests (H7, H8, H10) cover them from day one.
 */
import type { V33Settings } from "./settings";

export const PARTNER_ROLES = ["seller", "installer", "service_partner"] as const;
export type PartnerRole = (typeof PARTNER_ROLES)[number];

export type MilestoneStep = 1 | 2 | 3 | 4 | 5 | 6;
export const MILESTONES: Record<MilestoneStep, string> = {
  1: "Website",
  2: "Facebook",
  3: "TikTok",
  4: "Printer sale 1",
  5: "Printer sale 2",
  6: "Printer sale 3",
};

export interface MilestoneRow {
  step: MilestoneStep;
  doneAt: string | null;
  verifiedBy: string | null; // staff user id — never "ai" (H7)
}

/** Steps 4–6 come from paid printer sales (counted when the customer pays — H10). */
export function salesMilestonesDone(paidPrinterSales: number): MilestoneStep[] {
  return ([4, 5, 6] as MilestoneStep[]).filter((s, i) => paidPrinterSales > i);
}

export function milestoneProgress(rows: MilestoneRow[], paidPrinterSales: number): { done: number; steps: MilestoneStep[] } {
  const verified = rows.filter((r) => r.step <= 3 && r.doneAt && r.verifiedBy && r.verifiedBy !== "ai").map((r) => r.step);
  const steps = [...new Set([...verified, ...salesMilestonesDone(paidPrinterSales)])].sort() as MilestoneStep[];
  return { done: steps.length, steps };
}

export type SellerLevel = "none" | "gold" | "diamond";

/**
 * Gold = steps 1–3 verified. Diamond Distributor = all 6 AND INKJETPRINT has authorised the EDC code.
 * The EDC code is never issued automatically (8.3, H7): 6/6 without authorisation stays Gold ("ready for EDC").
 */
export function sellerLevel(rows: MilestoneRow[], paidPrinterSales: number, edcAuthorisedBy: string | null): { level: SellerLevel; readyForEdc: boolean; done: number } {
  const p = milestoneProgress(rows, paidPrinterSales);
  const gold = [1, 2, 3].every((s) => p.steps.includes(s as MilestoneStep));
  const all = p.done === 6;
  const authorised = Boolean(edcAuthorisedBy && edcAuthorisedBy !== "ai");
  if (all && authorised) return { level: "diamond", readyForEdc: false, done: p.done };
  return { level: gold ? "gold" : "none", readyForEdc: all, done: p.done };
}

export function levelName(level: SellerLevel, s: V33Settings): string {
  return s.levelNames[level];
}

/** 30% (never below the minimum) + 2% while the website milestone stays live. */
export function hardwareCommissionRate(input: { baseRate: number; websiteLive: boolean }, s: V33Settings): number {
  const base = Math.max(input.baseRate, s.sellerCommissionMinRate);
  return base + (input.websiteLive ? s.websiteBonusCommissionRate : 0);
}

/** H10: commission is earned only from a paid customer invoice, never for signing up other sellers (8.12). */
export function commissionAvailable(input: { invoicePaid: boolean; source: "end_customer_sale" | "seller_signup" }): boolean {
  return input.invoicePaid && input.source === "end_customer_sale";
}

/** Lead offers (8.5): Gold and Diamond only; Diamond sees offers in their area 24h before Gold. */
export function canSeeLeadOffer(level: SellerLevel, offeredAt: Date, now: Date, s: V33Settings): boolean {
  if (level === "none") return false;
  if (level === "diamond") return true;
  return now.getTime() - offeredAt.getTime() >= s.diamondLeadHeadStartHours * 3600_000;
}

/** Protection evidence (8.7): tracked link, or an enquiry pin logged within 48h of contact. */
export function protectionEvidenceValid(input: { viaTrackedLink: boolean; contactAt?: Date | null; pinLoggedAt?: Date | null; hasBusinessName: boolean; hasAbn: boolean }, s: V33Settings): boolean {
  if (input.viaTrackedLink) return true;
  if (!input.contactAt || !input.pinLoggedAt || !input.hasBusinessName || !input.hasAbn) return false;
  const h = (input.pinLoggedAt.getTime() - input.contactAt.getTime()) / 3600_000;
  return h >= 0 && h <= s.protectionEvidenceHours;
}

/** Protection lapses with no logged activity for the period; reminder N days before. Activity extends from the last activity. */
export function protectionState(input: { kind: "enquiry" | "campaign"; lastActivityAt: Date }, s: V33Settings, now: Date = new Date()): { status: "active" | "remind" | "lapsed"; expiresAt: Date } {
  const days = input.kind === "enquiry" ? s.protectionEnquiryDays : s.protectionCampaignDays;
  const expiresAt = new Date(input.lastActivityAt.getTime() + days * 864e5);
  if (now >= expiresAt) return { status: "lapsed", expiresAt };
  if (expiresAt.getTime() - now.getTime() <= s.protectionReminderDaysBefore * 864e5) return { status: "remind", expiresAt };
  return { status: "active", expiresAt };
}

/** Takedown (8.11): 48h to confirm; overdue → hold payouts and suspend protection. */
export function takedownOverdue(sentAt: Date, confirmedAt: Date | null, s: V33Settings, now: Date = new Date()): boolean {
  return !confirmedAt && now.getTime() - sentAt.getTime() > s.takedownHours * 3600_000;
}

/** Demo kit (8.10). */
export function demoKitState(input: { paidPrinterSales: number; lastActivityAt: Date }, s: V33Settings, now: Date = new Date()): "on_loan" | "owned" | "return_due" {
  if (input.paidPrinterSales >= s.demoKitOwnershipSales) return "owned";
  if (now.getTime() - input.lastActivityAt.getTime() > s.demoKitInactivityDays * 864e5) return "return_due";
  return "on_loan";
}

/** Installer / service certification (8.8, decision 103). */
export function certificationValid(certifiedAt: Date | null, s: V33Settings, now: Date = new Date()): boolean {
  if (!certifiedAt) return false;
  const exp = new Date(certifiedAt);
  exp.setUTCMonth(exp.getUTCMonth() + s.partnerCertificationMonths);
  return now < exp;
}

/** Ads and app state the commission rate but never promise an income amount (8.2.5). */
export function promisesIncome(text: string): boolean {
  return /\$\s?\d[\d,]*(\.\d+)?\s*(k\b|\+)?\s*(\/|per|a|each)?\s*(week|wk|month|mth|year|yr|day)\b|earn up to \$|make \$\d/i.test(text);
}
