/**
 * Rewards — plan section 12 and the "Rewards & Vouchers" tab. Every value is an admin-editable default.
 */
import type { VoucherType } from "./pricing";

export interface RewardSettings {
  videoInkPercent: number; // 0.15
  videoInkHighQualityPercent: number; // 0.20
  videoCartridgePercent: number; // 0.30
  videoPrinterPercent: number; // 0.25
  videoInkValidDays: number; // 90
  videoPrinterValidMonths: number; // 6
  videoPerPrinterPerQuarter: number; // 1
  videoPerBusinessPerYear: number; // 4
  loyaltyThreshold: number; // 15 (admin 12–20)
  loyaltyPercent: number; // 0.30
  loyaltyValidMonths: number; // 12
  loyaltyRedemptionsPerQuarter: number; // 1
  xlCartridgeWeight: number; // 4
  referralCreditCents: number; // 20000
  referralValidMonths: number; // 12
  agentCommissionRate: number; // 0.30
  leadProtectionDays: number; // 90
  commissionHoldDays: number; // 30
  autoQuoteLimitCents: number; // 500000
  cardLimitCents: number; // 1000000
  marketingPushesPerWeek: number; // 2
  quoteRateLimitPerDay: number; // 10
}

export const DEFAULT_REWARD_SETTINGS: RewardSettings = {
  videoInkPercent: 0.15,
  videoInkHighQualityPercent: 0.2,
  videoCartridgePercent: 0.3,
  videoPrinterPercent: 0.25,
  videoInkValidDays: 90,
  videoPrinterValidMonths: 6,
  videoPerPrinterPerQuarter: 1,
  videoPerBusinessPerYear: 4,
  loyaltyThreshold: 15,
  loyaltyPercent: 0.3,
  loyaltyValidMonths: 12,
  loyaltyRedemptionsPerQuarter: 1,
  xlCartridgeWeight: 4,
  referralCreditCents: 20_000,
  referralValidMonths: 12,
  agentCommissionRate: 0.3,
  leadProtectionDays: 90,
  commissionHoldDays: 30,
  autoQuoteLimitCents: 500_000,
  cardLimitCents: 1_000_000,
  marketingPushesPerWeek: 2,
  quoteRateLimitPerDay: 10,
};

export function validateRewardSettings(s: RewardSettings): string[] {
  const errs: string[] = [];
  if (s.loyaltyThreshold < 12 || s.loyaltyThreshold > 20) errs.push("Loyalty threshold must be between 12 and 20 cartridges.");
  for (const k of ["videoInkPercent", "videoInkHighQualityPercent", "videoCartridgePercent", "videoPrinterPercent", "loyaltyPercent", "agentCommissionRate"] as const) {
    if (s[k] <= 0 || s[k] >= 1) errs.push(`${k} must be between 0 and 1.`);
  }
  return errs;
}

// ---------------------------------------------------------------------------
// Cartridge loyalty: every N paid cartridges = 30% off one ANSER printer
// ---------------------------------------------------------------------------

/** Cartridge units for one invoice line. D-A01-1XL 160 mL counts as 4. Wiper cloths and inks in bottles don't count. */
export function cartridgeUnits(line: { isCartridge: boolean; isXl: boolean; qty: number }, s: RewardSettings = DEFAULT_REWARD_SETTINGS): number {
  if (!line.isCartridge) return 0;
  return line.qty * (line.isXl ? s.xlCartridgeWeight : 1);
}

export interface LoyaltyState {
  units: number; // running total, never reset (credit notes subtract)
  vouchersIssued: number;
}

/** Returns the new state and how many new vouchers to issue after a paid invoice or credit note. */
export function applyLoyalty(state: LoyaltyState, deltaUnits: number, s: RewardSettings = DEFAULT_REWARD_SETTINGS): { state: LoyaltyState; newVouchers: number; reversedVouchers: number } {
  const units = Math.max(0, state.units + deltaUnits);
  const earned = Math.floor(units / s.loyaltyThreshold);
  const newVouchers = Math.max(0, earned - state.vouchersIssued);
  const reversedVouchers = Math.max(0, state.vouchersIssued - earned);
  return { state: { units, vouchersIssued: earned }, newVouchers, reversedVouchers };
}

export function loyaltyProgress(state: LoyaltyState, s: RewardSettings = DEFAULT_REWARD_SETTINGS) {
  const into = state.units % s.loyaltyThreshold;
  const remaining = s.loyaltyThreshold - into;
  return {
    into,
    threshold: s.loyaltyThreshold,
    remaining,
    label: `${into} of ${s.loyaltyThreshold} — ${remaining} more cartridge${remaining === 1 ? "" : "s"} to unlock ${Math.round(s.loyaltyPercent * 100)}% off a printer`,
  };
}

export function quarterKey(d: Date): string {
  return `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
}

/** One loyalty printer voucher per calendar quarter. */
export function canRedeemLoyalty(lastRedemptionQuarter: string | null, now = new Date()): boolean {
  return lastRedemptionQuarter !== quarterKey(now);
}

// ---------------------------------------------------------------------------
// Video reward: staff approve, customer picks ONE voucher
// ---------------------------------------------------------------------------

export interface VideoRewardOption {
  type: Extract<VoucherType, "video_ink" | "video_cartridge" | "video_printer">;
  percent: number;
  label: string;
  validDays: number;
}

export function videoRewardOptions(highQuality: boolean, s: RewardSettings = DEFAULT_REWARD_SETTINGS): VideoRewardOption[] {
  const inkPct = highQuality ? s.videoInkHighQualityPercent : s.videoInkPercent;
  return [
    { type: "video_ink", percent: inkPct, label: `${Math.round(inkPct * 100)}% off your next ink order`, validDays: s.videoInkValidDays },
    { type: "video_cartridge", percent: s.videoCartridgePercent, label: `${Math.round(s.videoCartridgePercent * 100)}% off one cartridge`, validDays: s.videoInkValidDays },
    { type: "video_printer", percent: s.videoPrinterPercent, label: `${Math.round(s.videoPrinterPercent * 100)}% off a new ANSER printer`, validDays: s.videoPrinterValidMonths * 30 },
  ];
}

export function videoRewardAllowed(
  history: { printerId: string; rewardedAt: Date }[],
  printerId: string,
  now = new Date(),
  s: RewardSettings = DEFAULT_REWARD_SETTINGS,
): { ok: true } | { ok: false; reason: string } {
  const q = quarterKey(now);
  const samePrinterThisQuarter = history.filter((h) => h.printerId === printerId && quarterKey(h.rewardedAt) === q).length;
  if (samePrinterThisQuarter >= s.videoPerPrinterPerQuarter) return { ok: false, reason: "This printer already has a rewarded video this quarter." };
  const yearAgo = new Date(now.getTime() - 365 * 864e5);
  const lastYear = history.filter((h) => h.rewardedAt > yearAgo).length;
  if (lastYear >= s.videoPerBusinessPerYear) return { ok: false, reason: `Up to ${s.videoPerBusinessPerYear} rewarded videos per business per year.` };
  return { ok: true };
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 864e5);
}
export function addMonths(d: Date, months: number): Date {
  const n = new Date(d);
  n.setUTCMonth(n.getUTCMonth() + months);
  return n;
}

// ---------------------------------------------------------------------------
// Referral credit
// ---------------------------------------------------------------------------

export function referralEligible(referrerAbn: string | null, newAbn: string | null): boolean {
  if (!referrerAbn || !newAbn) return true;
  return referrerAbn.replace(/\s/g, "") !== newAbn.replace(/\s/g, "");
}
