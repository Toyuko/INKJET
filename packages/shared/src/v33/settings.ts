/**
 * App Plan v3.3 — every amount, rate, limit, expiry and level name is an admin setting (hard rule H8).
 * Stored in `settings` under key "v33" and merged over these defaults. Nothing here is a final business
 * decision: decisions 90–116 in the v3.3 update hold the starting values until Robin confirms them.
 */

export interface V33Settings {
  // ---- Points (decision 90–92, brief 3.4)
  pointsPerDollarExGst: number; // 1
  pointValueCents: number; // 2 (1 point = $0.02)
  pointsExpiryMonths: number; // 24
  printerRegistrationPoints: number; // 500
  lineMachinePoints: number; // 200, once per printer

  // ---- Consumables (hard rule H1)
  consumablesRewardMaxPercent: number; // 0.10
  consumablesRewardMaxCartridges: number; // 3

  // ---- Referral ladder (decisions 93–96, brief 4.4)
  referralQualifiedPercent: number; // 0.15 off next non-consumables order
  referralQualifiedMaxDiscountCents: number; // 50_000
  referralQualifiedValidMonths: number; // 6
  referralQualifiedMaxPerSeason: number; // 5
  referralConvertedPrinterPercent: number; // 0.25 off one printer
  referralConvertedPointsPercent: number; // 0.05 of the referred first paid order ex GST
  referralConvertedPointsMaxCents: number; // 100_000 ($1,000 worth of points)
  referralConvertedValidMonths: number; // 6 (validity of the printer voucher — see open question Q7)
  agentSalePointsPercent: number; // 0.02 of each agent paid hardware sale
  agentSalePointsMonths: number; // 24

  // ---- Partner Rate (decision 95, brief 4.5)
  partnerRatePercent: number; // 0.10 off own consumables
  partnerRateActiveWindowMonths: number; // 12

  // ---- Seasons (decision 97)
  seasonLengthMonths: 3 | 4;
  flashDealMinDays: number; // 1
  flashDealMaxDays: number; // 14
  offerReminderDaysBeforeEnd: number; // 3

  // ---- Sellers (decisions 110–116, brief 8)
  sellerCommissionRate: number; // 0.30 (never below sellerCommissionMinRate)
  sellerCommissionMinRate: number; // 0.30
  websiteBonusCommissionRate: number; // 0.02 while the website stays live
  facebookMilestonePoints: number; // 2_500
  goldMilestoneCount: number; // 3
  diamondMilestoneCount: number; // 6
  levelNames: { none: string; gold: string; diamond: string };
  agentConsumablesCreditRate: number; // 0.10 (decision 107 — open, see v3.2 decision 78)
  diamondLeadHeadStartHours: number; // 24
  protectionEvidenceHours: number; // 48
  protectionEnquiryDays: number; // ~90 (v3.1)
  protectionCampaignDays: number; // ~30 (v3.1)
  protectionReminderDaysBefore: number; // 14
  takedownHours: number; // 48
  demoKitOwnershipSales: number; // 10
  demoKitInactivityDays: number; // 90
  partnerCertificationMonths: number; // 24

  // ---- Uploads (brief 9, decision 115)
  aiAutoApprove: boolean; // false
  aiAutoApproveSampleRate: number; // 0.1 (1 in 10 into the weekly human check)
  aiMinConfidence: number; // 0.9
  uploadMaxBytes: number; // 200 MB
  uploadAllowedMime: string[];

  // ---- AI cost controls (brief 10.6, Stage 2 — logging only in 1B)
  aiDailyQuestionsPerUser: number; // 30
  aiMonthlySpendCapCents: number; // 20_000

  // ---- Finance (decision 104, brief 12 — Stage 1C)
  rentToBuyMaxCents: number; // 1_500_000 ex GST
  rentToBuyTermsMonths: number[]; // [12, 24, 36]
  freeTrialDays: number; // 21
  freeTrialPromptDay: number; // 14

  // ---- Backups (brief 11)
  backupRetentionDays: number; // 30
}

export const DEFAULT_V33_SETTINGS: V33Settings = {
  pointsPerDollarExGst: 1,
  pointValueCents: 2,
  pointsExpiryMonths: 24,
  printerRegistrationPoints: 500,
  lineMachinePoints: 200,

  consumablesRewardMaxPercent: 0.1,
  consumablesRewardMaxCartridges: 3,

  referralQualifiedPercent: 0.15,
  referralQualifiedMaxDiscountCents: 50_000,
  referralQualifiedValidMonths: 6,
  referralQualifiedMaxPerSeason: 5,
  referralConvertedPrinterPercent: 0.25,
  referralConvertedPointsPercent: 0.05,
  referralConvertedPointsMaxCents: 100_000,
  referralConvertedValidMonths: 6,
  agentSalePointsPercent: 0.02,
  agentSalePointsMonths: 24,

  partnerRatePercent: 0.1,
  partnerRateActiveWindowMonths: 12,

  seasonLengthMonths: 3,
  flashDealMinDays: 1,
  flashDealMaxDays: 14,
  offerReminderDaysBeforeEnd: 3,

  sellerCommissionRate: 0.3,
  sellerCommissionMinRate: 0.3,
  websiteBonusCommissionRate: 0.02,
  facebookMilestonePoints: 2_500,
  goldMilestoneCount: 3,
  diamondMilestoneCount: 6,
  levelNames: { none: "Seller", gold: "Gold", diamond: "Diamond Distributor" },
  agentConsumablesCreditRate: 0.1,
  diamondLeadHeadStartHours: 24,
  protectionEvidenceHours: 48,
  protectionEnquiryDays: 90,
  protectionCampaignDays: 30,
  protectionReminderDaysBefore: 14,
  takedownHours: 48,
  demoKitOwnershipSales: 10,
  demoKitInactivityDays: 90,
  partnerCertificationMonths: 24,

  aiAutoApprove: false,
  aiAutoApproveSampleRate: 0.1,
  aiMinConfidence: 0.9,
  uploadMaxBytes: 200 * 1024 * 1024,
  uploadAllowedMime: ["video/mp4", "video/quicktime", "image/jpeg", "image/png", "image/heic", "image/webp"],

  aiDailyQuestionsPerUser: 30,
  aiMonthlySpendCapCents: 20_000,

  rentToBuyMaxCents: 1_500_000,
  rentToBuyTermsMonths: [12, 24, 36],
  freeTrialDays: 21,
  freeTrialPromptDay: 14,

  backupRetentionDays: 30,
};

/** Merge a stored (possibly partial / older) settings object over the defaults. */
export function resolveV33Settings(stored: Partial<V33Settings> | null | undefined): V33Settings {
  return { ...DEFAULT_V33_SETTINGS, ...(stored ?? {}), levelNames: { ...DEFAULT_V33_SETTINGS.levelNames, ...(stored?.levelNames ?? {}) } };
}

const RATE_KEYS = [
  "consumablesRewardMaxPercent",
  "referralQualifiedPercent",
  "referralConvertedPrinterPercent",
  "referralConvertedPointsPercent",
  "agentSalePointsPercent",
  "partnerRatePercent",
  "sellerCommissionRate",
  "sellerCommissionMinRate",
  "websiteBonusCommissionRate",
  "agentConsumablesCreditRate",
  "aiAutoApproveSampleRate",
  "aiMinConfidence",
] as const satisfies readonly (keyof V33Settings)[];

/** Errors a staff member sees when saving settings. Empty = valid. */
export function validateV33Settings(s: V33Settings): string[] {
  const errs: string[] = [];
  for (const k of RATE_KEYS) if (!(s[k] >= 0 && s[k] <= 1)) errs.push(`${k} must be between 0 and 1.`);
  if (s.sellerCommissionRate < s.sellerCommissionMinRate) errs.push(`Seller commission can't be below ${Math.round(s.sellerCommissionMinRate * 100)}%.`);
  // H1: the consumables reward cap is a hard ceiling of 10% on up to 3 cartridges; staff may lower it, never raise it.
  if (s.consumablesRewardMaxPercent > 0.1) errs.push("Consumables rewards can't exceed 10% (hard rule H1).");
  if (s.consumablesRewardMaxCartridges > 3) errs.push("Consumables rewards can't cover more than 3 cartridges (hard rule H1).");
  if (s.seasonLengthMonths !== 3 && s.seasonLengthMonths !== 4) errs.push("Season length must be quarterly (3) or every 4 months.");
  if (s.flashDealMinDays < 1 || s.flashDealMaxDays > 14 || s.flashDealMinDays > s.flashDealMaxDays) errs.push("Flash deals run 1–14 days.");
  if (s.pointValueCents <= 0) errs.push("Point value must be above zero.");
  if (s.goldMilestoneCount >= s.diamondMilestoneCount) errs.push("Gold must come before Diamond.");
  for (const n of Object.values(s.levelNames)) if (!n.trim()) errs.push("Level names can't be blank.");
  if (!s.rentToBuyTermsMonths.length) errs.push("Rent-to-buy needs at least one term.");
  return errs;
}
