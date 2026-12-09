/**
 * Referrals (brief section 4): types A/B/C, state machine, qualification checks, reward ladder, Partner Rate,
 * contact consent (H6) and business-only rewards (H5).
 */
import type { V33Settings } from "./settings";
import { FREE_MAIL } from "../validation";
import type { RewardRule, RuleReward } from "./rules";
import { CONDITIONS_VERSION, CONSUMABLES_STACKING_GROUP } from "./rules";

export const REFERRAL_TYPES = ["A", "B", "C"] as const;
export type ReferralType = (typeof REFERRAL_TYPES)[number];

export const REFERRAL_TYPE_LABELS: Record<ReferralType, string> = {
  A: "A business that could buy",
  B: "One of your own suppliers",
  C: "Someone who could sell for INKJETPRINT",
};

export const REFERRAL_STAGES = ["submitted", "qualified", "quote_sent", "first_paid_order", "agent_approved", "agent_paid_sale", "rejected"] as const;
export type ReferralStage = (typeof REFERRAL_STAGES)[number];

const PATHS: Record<ReferralType, ReferralStage[]> = {
  A: ["submitted", "qualified", "quote_sent", "first_paid_order"],
  B: ["submitted", "qualified", "quote_sent", "first_paid_order"],
  C: ["submitted", "qualified", "agent_approved", "agent_paid_sale"],
};

export function referralPath(type: ReferralType): ReferralStage[] {
  return PATHS[type];
}

/**
 * Allowed moves: forward one step along the type's path, or reject before the end. Staff may change the type at any
 * stage (4.1); when they do, the referral keeps its stage if that stage exists on the new path, otherwise it falls
 * back to `qualified` (stages before and including qualified are shared by every path).
 */
export function canMoveReferral(type: ReferralType, from: ReferralStage, to: ReferralStage): boolean {
  if (from === "rejected") return false;
  const path = PATHS[type];
  if (to === "rejected") return from !== path[path.length - 1];
  const i = path.indexOf(from);
  return i >= 0 && path[i + 1] === to;
}

export function stageAfterTypeChange(newType: ReferralType, stage: ReferralStage): ReferralStage {
  if (stage === "rejected") return stage;
  return PATHS[newType].includes(stage) ? stage : "qualified";
}

/** Nothing is rewarded before `qualified` (4.3). */
export function stageIsRewardable(stage: ReferralStage): boolean {
  return stage !== "submitted" && stage !== "rejected";
}

// ---------------------------------------------------------------------------
// H6: contact consent
// ---------------------------------------------------------------------------

export function mayContactReferred(r: { contactConsent: boolean; signedUpViaReferrerLink: boolean }): boolean {
  return r.contactConsent || r.signedUpViaReferrerLink;
}

// ---------------------------------------------------------------------------
// Qualification checks (4.6) — the admin referral queue shows each result
// ---------------------------------------------------------------------------

export interface QualificationInput {
  referred: { abn?: string | null; emailDomain?: string | null; phone?: string | null; isCodingOrMarkingSupplier?: boolean };
  referrer: { abn?: string | null; emailDomain?: string | null };
  abnValid: boolean | null; // null = not checked yet
  /** Existing customer, prospect, open quote or agent-allocated company matched on ABN / email domain / phone. */
  existingMatch: null | { kind: "customer" | "prospect" | "open_quote" | "agent_allocated"; name: string };
  /** An earlier referral of the same business by another account (first by timestamp wins). */
  earlierReferral: null | { id: string; at: string };
  /** Agent protecting this postcode, if any. */
  protectedByAgentId?: string | null;
}

export interface QualificationResult {
  canQualify: boolean;
  blocks: string[];
  warnings: string[];
  routeToAgentId: string | null;
}

const normAbn = (s?: string | null) => (s ?? "").replace(/\s/g, "");
const normDomain = (s?: string | null) => (s ?? "").trim().toLowerCase().replace(/^www\./, "");

export function isSelfReferral(i: Pick<QualificationInput, "referred" | "referrer">): boolean {
  const a = normAbn(i.referred.abn);
  if (a && a === normAbn(i.referrer.abn)) return true;
  const d = normDomain(i.referred.emailDomain);
  return Boolean(d && !FREE_MAIL.has(d) && d === normDomain(i.referrer.emailDomain));
}

export function checkQualification(i: QualificationInput): QualificationResult {
  const blocks: string[] = [];
  const warnings: string[] = [];
  if (i.abnValid === false) blocks.push("ABN didn't validate.");
  if (i.abnValid === null) warnings.push("ABN not checked yet.");
  if (isSelfReferral(i)) blocks.push("Self-referral: same ABN or email domain as the referrer.");
  if (i.referred.isCodingOrMarkingSupplier) blocks.push("Coding and marking suppliers can't be referred.");
  if (i.existingMatch) blocks.push(`Already known to INKJETPRINT (${i.existingMatch.kind.replace("_", " ")}: ${i.existingMatch.name}).`);
  if (i.earlierReferral) blocks.push(`Referred earlier by another account (${i.earlierReferral.at.slice(0, 10)}). First referrer wins.`);
  return { canQualify: blocks.length === 0, blocks, warnings, routeToAgentId: i.protectedByAgentId ?? null };
}

// ---------------------------------------------------------------------------
// Partner Rate (4.5)
// ---------------------------------------------------------------------------

export type PartnerRateStatus = "active" | "paused" | "ended";

export function partnerRateStatus(input: { agentLastPaidSaleAt: string | null; accountClosed: boolean }, s: V33Settings, now: Date = new Date()): PartnerRateStatus {
  if (input.accountClosed) return "ended";
  if (!input.agentLastPaidSaleAt) return "paused";
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - s.partnerRateActiveWindowMonths);
  return new Date(input.agentLastPaidSaleAt) >= cutoff ? "active" : "paused";
}

/** One Partner Rate per account, however many agents were referred. Staff may raise the rate; it never drops below the setting. */
export function effectivePartnerRate(rows: { rate: number; status: PartnerRateStatus }[]): number {
  const active = rows.filter((r) => r.status === "active");
  return active.length ? Math.max(...active.map((r) => r.rate)) : 0;
}

// ---------------------------------------------------------------------------
// Default rules: the reward ladder (4.4) and the other starting values as engine rules.
// Seeded as `live` from the current settings; staff edit them afterwards in admin.
// ---------------------------------------------------------------------------

type SeedRule = Omit<RewardRule, "id">;

export function defaultV33Rules(s: V33Settings): SeedRule[] {
  const base = { conditions: { version: CONDITIONS_VERSION }, limits: {}, stackingGroup: null, status: "live" as const };
  const qualifiedChoice: RuleReward = {
    choice: [
      { type: "voucher", scopes: ["printers", "machines", "spares_accessories", "service_training"], percent: s.referralQualifiedPercent, maxDiscountCents: s.referralQualifiedMaxDiscountCents, validMonths: s.referralQualifiedValidMonths, singleUse: true, label: "Off your next non-consumables order" },
      { type: "voucher", scopes: ["consumables"], percent: s.consumablesRewardMaxPercent, maxCartridges: s.consumablesRewardMaxCartridges, validMonths: s.referralQualifiedValidMonths, singleUse: true, label: "Off up to 3 cartridges on your next order" },
    ],
  };
  return [
    { ...base, key: "points_paid_invoice", name: "Points on paid invoices", event: "invoice_paid", reward: { give: { type: "points", perDollar: s.pointsPerDollarExGst } } },
    { ...base, key: "points_printer_registered", name: "Printer registration points", event: "printer_registered", reward: { give: { type: "points", points: s.printerRegistrationPoints } }, limits: { oncePer: "printer" } },
    { ...base, key: "points_older_printer_registered", name: "Older printer registration points", event: "older_printer_registered", reward: { give: { type: "points", points: s.printerRegistrationPoints } }, limits: { oncePer: "printer" } },
    { ...base, key: "points_line_machine", name: "Line machine recorded", event: "line_machine_added", reward: { give: { type: "points", points: s.lineMachinePoints } }, limits: { oncePer: "printer" } },
    {
      ...base,
      key: "referral_qualified",
      name: "Referral qualified (A, B, C)",
      event: "referral_stage",
      conditions: { version: CONDITIONS_VERSION, event: { referralStage: "qualified" } },
      reward: qualifiedChoice,
      limits: { perAccountPerSeason: s.referralQualifiedMaxPerSeason, oncePer: "referral" },
      // The choice holds a consumables option, so the rule sits in the consumables stacking group (H1).
      stackingGroup: CONSUMABLES_STACKING_GROUP,
    },
    {
      ...base,
      key: "referral_first_paid_order",
      name: "Referral converts (A, B)",
      event: "referral_stage",
      conditions: { version: CONDITIONS_VERSION, event: { referralStage: "first_paid_order", referralTypes: ["A", "B"] } },
      reward: {
        choice: [
          { type: "voucher", scopes: ["printers"], percent: s.referralConvertedPrinterPercent, maxItems: 1, validMonths: s.referralConvertedValidMonths, singleUse: true, label: "Off one printer" },
          { type: "points", percentOfAmount: s.referralConvertedPointsPercent, maxValueCents: s.referralConvertedPointsMaxCents },
        ],
      },
      limits: { oncePer: "referral" },
    },
    {
      ...base,
      key: "referral_agent_first_sale",
      name: "Agent referral: Partner Rate",
      event: "referral_stage",
      conditions: { version: CONDITIONS_VERSION, event: { referralStage: "agent_paid_sale", referralTypes: ["C"], agentSale: { mode: "first" } } },
      reward: { give: { type: "partner_rate", percent: s.partnerRatePercent } },
      limits: { oncePer: "account" },
      stackingGroup: CONSUMABLES_STACKING_GROUP,
    },
    {
      ...base,
      key: "referral_agent_sale_points",
      name: "Agent referral: points on every agent hardware sale",
      event: "referral_stage",
      conditions: { version: CONDITIONS_VERSION, event: { referralStage: "agent_paid_sale", referralTypes: ["C"], agentSale: { mode: "every", withinMonths: s.agentSalePointsMonths } } },
      reward: { give: { type: "points", percentOfAmount: s.agentSalePointsPercent } },
    },
    { ...base, key: "seller_website", name: "Seller milestone 1: website", event: "seller_milestone", conditions: { version: CONDITIONS_VERSION, event: { sellerMilestoneStep: 1 } }, reward: { give: { type: "commission_bonus", rate: s.websiteBonusCommissionRate, whileCondition: "website_live" } } },
    { ...base, key: "seller_facebook", name: "Seller milestone 2: Facebook", event: "seller_milestone", conditions: { version: CONDITIONS_VERSION, event: { sellerMilestoneStep: 2 } }, reward: { give: { type: "points", points: s.facebookMilestonePoints } } },
    { ...base, key: "seller_tiktok", name: "Seller milestone 3: TikTok", event: "seller_milestone", conditions: { version: CONDITIONS_VERSION, event: { sellerMilestoneStep: 3 } }, reward: { give: { type: "free_item", item: "Free cartridge (advertising incentive)" } } },
  ];
}
