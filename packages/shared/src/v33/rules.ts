/**
 * v3.3 rewards engine (brief section 3): every reward is a rule —
 *   WHEN event  IF conditions  GIVE reward  WITHIN limits.
 * Staff create, edit, schedule and pause rules in the admin portal. This module is pure: it validates a rule
 * and decides whether it applies. The API writes the result to `reward_ledger` / `vouchers`.
 *
 * The JSON shapes here are the contract proposed to Robin in docs/V33-REWARD-RULE-CONDITIONS.md
 * (brief 17.5). Bump CONDITIONS_VERSION if the shape changes.
 */
import type { V33Settings } from "./settings";

export const CONDITIONS_VERSION = 1 as const;

export const REWARD_EVENTS = [
  "account_approved",
  "printer_registered",
  "older_printer_registered",
  "line_machine_added",
  "invoice_paid",
  "video_approved",
  "referral_stage",
  "seller_milestone",
  "trade_in_or_listing",
  "survey_completed",
  "manual_award",
] as const;
export type RewardEvent = (typeof REWARD_EVENTS)[number];

/** H3: no reward of any kind for a Google review or star rating. Matched loosely so a renamed key can't sneak in. */
export function isForbiddenEvent(key: string): boolean {
  return /review|rating|stars?\b|testimonial/i.test(key);
}
export function isRewardEvent(key: string): key is RewardEvent {
  return !isForbiddenEvent(key) && (REWARD_EVENTS as readonly string[]).includes(key);
}

export const REWARD_TYPES = ["points", "voucher", "credit", "free_item", "partner_rate", "commission_bonus"] as const;
export type RewardType = (typeof REWARD_TYPES)[number];

export const VOUCHER_SCOPES = ["printers", "machines", "spares_accessories", "service_training", "consumables"] as const;
export type VoucherScope = (typeof VOUCHER_SCOPES)[number];
/** Everything points and non-consumables vouchers can be spent on (H1). */
export const NON_CONSUMABLE_SCOPES: VoucherScope[] = ["printers", "machines", "spares_accessories", "service_training"];

export const REFERRAL_STAGE_EVENTS = ["qualified", "first_paid_order", "agent_approved", "agent_paid_sale"] as const;
export type ReferralStageEvent = (typeof REFERRAL_STAGE_EVENTS)[number];

export const AUDIENCES = ["prospect", "approved_customer", "seller"] as const;
export type RuleAudience = (typeof AUDIENCES)[number];

export const CONSUMABLES_STACKING_GROUP = "consumables";

// ---------------------------------------------------------------------------
// Rule shape
// ---------------------------------------------------------------------------

export interface RuleConditions {
  version: typeof CONDITIONS_VERSION;
  who?: {
    audience?: RuleAudience[];
    accountIds?: string[];
    /** Registered printer model families, e.g. "SPH", "X1", "A1", "U2_PROS". */
    printerModels?: string[];
    states?: string[];
    /** Exact postcodes or inclusive ranges "2000-2999". */
    postcodes?: string[];
  };
  when?: { mode: "always" } | { mode: "season"; seasonId: string } | { mode: "offer"; offerId: string };
  /** Filters specific to the event that fired. */
  event?: {
    referralStage?: ReferralStageEvent;
    referralTypes?: ("A" | "B" | "C")[];
    /** Only for `referral_stage` + agent_paid_sale: first sale only, or every sale within N months of the first. */
    agentSale?: { mode: "first" } | { mode: "every"; withinMonths: number };
    sellerMilestoneStep?: 1 | 2 | 3 | 4 | 5 | 6;
    minAmountExGstCents?: number;
  };
}

export interface RuleLimits {
  perAccountPerSeason?: number;
  totalClaims?: number;
  totalBudgetCents?: number;
  firstTimeOnly?: boolean;
  /** "printer": once per printer (e.g. line machine points); "referral": once per referral. */
  oncePer?: "account" | "printer" | "referral";
}

export type RewardSpec =
  | {
      type: "points";
      /** Fixed points, or a share of the event amount ex GST converted at the point value, or per-dollar earn. */
      points?: number;
      percentOfAmount?: number;
      perDollar?: number;
      maxValueCents?: number;
    }
  | {
      type: "voucher";
      /** One or more scopes. Consumables must be the only scope when present (H1). */
      scopes: VoucherScope[];
      percent?: number;
      amountCents?: number;
      maxDiscountCents?: number;
      minOrderCents?: number;
      validMonths?: number;
      /** Consumables only: how many cartridges the % applies to (H1 max 3). */
      maxCartridges?: number;
      /** Printer scope: applies to one printer only. */
      maxItems?: number;
      singleUse: true;
      label?: string;
    }
  | { type: "credit"; amountCents: number; validMonths?: number }
  | { type: "free_item"; item: string; productId?: string }
  | { type: "partner_rate"; percent: number }
  | { type: "commission_bonus"; rate: number; whileCondition: "website_live" };

/** A rule gives one reward, or lets the account choose one of several ("referrer's choice"). */
export type RuleReward = { give: RewardSpec } | { choice: RewardSpec[] };

export type RuleStatus = "draft" | "scheduled" | "live" | "paused" | "ended";

export interface RewardRule {
  id: string;
  key?: string | null;
  name: string;
  event: RewardEvent;
  conditions: RuleConditions;
  reward: RuleReward;
  limits: RuleLimits;
  stackingGroup: string | null;
  status: RuleStatus;
  startsAt?: string | null;
  endsAt?: string | null;
}

export function rewardOptions(r: RuleReward): RewardSpec[] {
  return "give" in r ? [r.give] : r.choice;
}

// ---------------------------------------------------------------------------
// Validation (run on every admin save — the screen shows these messages as-is)
// ---------------------------------------------------------------------------

/** Events allowed to give a consumables reward (H1): the video reward and the referral reward. */
const CONSUMABLES_EVENTS: RewardEvent[] = ["video_approved", "referral_stage"];

export function validateRewardSpec(spec: RewardSpec, event: RewardEvent, stackingGroup: string | null, s: V33Settings, conditions?: RuleConditions): string[] {
  const errs: string[] = [];
  const isPct = (n: number | undefined) => n === undefined || (n > 0 && n <= 1);
  switch (spec.type) {
    case "points":
      if (spec.points === undefined && spec.percentOfAmount === undefined && spec.perDollar === undefined) errs.push("Points rules need a fixed number, a % of the amount, or points per dollar.");
      if (spec.points !== undefined && (!Number.isInteger(spec.points) || spec.points <= 0)) errs.push("Points must be a whole number above zero.");
      if (!isPct(spec.percentOfAmount)) errs.push("Points % must be between 0 and 100%.");
      break;
    case "voucher":
      if (!spec.scopes?.length || !spec.scopes.every((x) => (VOUCHER_SCOPES as readonly string[]).includes(x))) errs.push("Pick a voucher scope.");
      if (spec.scopes?.includes("consumables") && spec.scopes.length > 1) errs.push("A consumables voucher can't cover other products (hard rule H1).");
      if ((spec.percent === undefined) === (spec.amountCents === undefined)) errs.push("A voucher is either % off or $ off.");
      if (!isPct(spec.percent)) errs.push("Voucher % must be between 0 and 100%.");
      if (!spec.validMonths || spec.validMonths <= 0) errs.push("Set how many months the voucher lasts.");
      if (spec.scopes?.includes("consumables")) {
        // H1 (a): only the video or referral reward, max 10% on up to 3 cartridges, in the consumables stacking group.
        if (!CONSUMABLES_EVENTS.includes(event)) errs.push("Consumables vouchers are only allowed for the video reward or the referral reward (hard rule H1).");
        if (event === "referral_stage" && conditions?.event?.referralStage && conditions.event.referralStage !== "qualified") errs.push("The consumables referral reward is only for a qualified referral (hard rule H1).");
        if (spec.amountCents !== undefined) errs.push("Consumables vouchers must be % off (hard rule H1).");
        if ((spec.percent ?? 0) > s.consumablesRewardMaxPercent) errs.push(`Consumables vouchers can't exceed ${Math.round(s.consumablesRewardMaxPercent * 100)}% (hard rule H1).`);
        if (!spec.maxCartridges || spec.maxCartridges > s.consumablesRewardMaxCartridges) errs.push(`Consumables vouchers cover up to ${s.consumablesRewardMaxCartridges} cartridges (hard rule H1).`);
        if (stackingGroup !== CONSUMABLES_STACKING_GROUP) errs.push(`Consumables rewards must use the "${CONSUMABLES_STACKING_GROUP}" stacking group (hard rule H1).`);
      }
      break;
    case "credit":
      if (!Number.isInteger(spec.amountCents) || spec.amountCents <= 0) errs.push("Credit must be a positive amount.");
      break;
    case "free_item":
      if (!spec.item.trim()) errs.push("Name the free item.");
      break;
    case "partner_rate":
      // H1 (b): the Partner Rate is the only other consumables discount.
      if (event !== "referral_stage") errs.push("The Partner Rate is only given for a type C referral's first agent paid sale.");
      if (!isPct(spec.percent)) errs.push("Partner Rate % must be between 0 and 100%.");
      if (stackingGroup !== CONSUMABLES_STACKING_GROUP) errs.push(`The Partner Rate must use the "${CONSUMABLES_STACKING_GROUP}" stacking group (hard rule H1).`);
      break;
    case "commission_bonus":
      if (event !== "seller_milestone") errs.push("Commission bonuses come from seller milestones.");
      if (!(spec.rate > 0 && spec.rate < 1)) errs.push("Commission bonus must be between 0 and 100%.");
      break;
  }
  return errs;
}

export function validateRule(rule: Pick<RewardRule, "name" | "event" | "conditions" | "reward" | "limits" | "stackingGroup" | "startsAt" | "endsAt">, s: V33Settings): string[] {
  const errs: string[] = [];
  if (!rule.name?.trim()) errs.push("Give the rule a name.");
  if (isForbiddenEvent(rule.event)) errs.push("Reviews and star ratings can never be rewarded (hard rule H3).");
  else if (!isRewardEvent(rule.event)) errs.push("Pick an event from the list.");
  if (rule.conditions?.version !== CONDITIONS_VERSION) errs.push(`Conditions must be version ${CONDITIONS_VERSION}.`);
  const opts = rule.reward ? rewardOptions(rule.reward) : [];
  if (!opts.length) errs.push("Add a reward.");
  for (const o of opts) errs.push(...validateRewardSpec(o, rule.event, rule.stackingGroup, s, rule.conditions));
  if (rule.event === "referral_stage" && !rule.conditions?.event?.referralStage) errs.push("Pick the referral stage that triggers this rule.");
  if (rule.startsAt && rule.endsAt && rule.startsAt >= rule.endsAt) errs.push("The end date must be after the start date.");
  const l = rule.limits ?? {};
  for (const [k, v] of Object.entries(l)) if (typeof v === "number" && (!Number.isFinite(v) || v < 0)) errs.push(`Limit ${k} can't be negative.`);
  for (const pc of rule.conditions?.who?.postcodes ?? []) if (!/^\d{4}(-\d{4})?$/.test(pc)) errs.push(`Postcode "${pc}" should be 4 digits or a range like 2000-2999.`);
  return [...new Set(errs)];
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

export interface EventContext {
  event: RewardEvent;
  accountId: string;
  audience: RuleAudience;
  state?: string | null;
  postcode?: string | null;
  printerModels?: string[];
  /** Season / offers live right now. */
  activeSeasonId?: string | null;
  liveOfferIds?: string[];
  referralStage?: ReferralStageEvent;
  referralType?: "A" | "B" | "C";
  /** For agent_paid_sale: is this the agent's first paid sale, and months since the first. */
  agentSaleIndex?: number;
  monthsSinceFirstAgentSale?: number;
  sellerMilestoneStep?: number;
  amountExGstCents?: number;
}

export function postcodeMatches(postcode: string | null | undefined, patterns: string[]): boolean {
  if (!postcode) return false;
  const n = Number(postcode);
  return patterns.some((p) => {
    const [a, b] = p.split("-");
    return b ? n >= Number(a) && n <= Number(b) : p === postcode;
  });
}

/** Does the rule's WHEN + IF match this event? Limits are checked separately (they need counts from the DB). */
export function ruleMatches(rule: RewardRule, ctx: EventContext, now: Date = new Date()): boolean {
  if (rule.status !== "live") return false;
  if (rule.event !== ctx.event || isForbiddenEvent(rule.event)) return false;
  if (rule.startsAt && new Date(rule.startsAt) > now) return false;
  if (rule.endsAt && new Date(rule.endsAt) <= now) return false;
  const c = rule.conditions;
  const w = c.who;
  if (w?.audience?.length && !w.audience.includes(ctx.audience)) return false;
  if (w?.accountIds?.length && !w.accountIds.includes(ctx.accountId)) return false;
  if (w?.printerModels?.length && !w.printerModels.some((m) => ctx.printerModels?.includes(m))) return false;
  if (w?.states?.length && !(ctx.state && w.states.includes(ctx.state))) return false;
  if (w?.postcodes?.length && !postcodeMatches(ctx.postcode, w.postcodes)) return false;
  if (c.when?.mode === "season" && c.when.seasonId !== ctx.activeSeasonId) return false;
  if (c.when?.mode === "offer" && !ctx.liveOfferIds?.includes(c.when.offerId)) return false;
  const e = c.event;
  if (e?.referralStage && e.referralStage !== ctx.referralStage) return false;
  if (e?.referralTypes?.length && !(ctx.referralType && e.referralTypes.includes(ctx.referralType))) return false;
  if (e?.agentSale) {
    if (e.agentSale.mode === "first" && ctx.agentSaleIndex !== 1) return false;
    if (e.agentSale.mode === "every" && (ctx.monthsSinceFirstAgentSale === undefined || ctx.monthsSinceFirstAgentSale >= e.agentSale.withinMonths)) return false;
  }
  if (e?.sellerMilestoneStep && e.sellerMilestoneStep !== ctx.sellerMilestoneStep) return false;
  if (e?.minAmountExGstCents && (ctx.amountExGstCents ?? 0) < e.minAmountExGstCents) return false;
  return true;
}

export interface ClaimCounts {
  accountThisSeason: number;
  accountEver: number;
  total: number;
  totalSpentCents: number;
  /** Claims already made against the same printer / referral (for oncePer). */
  sameTarget: number;
}

export function withinLimits(limits: RuleLimits, counts: ClaimCounts, nextValueCents = 0): { ok: true } | { ok: false; reason: string } {
  if (limits.firstTimeOnly && counts.accountEver > 0) return { ok: false, reason: "first_time_only" };
  if (limits.oncePer && limits.oncePer !== "account" && counts.sameTarget > 0) return { ok: false, reason: `once_per_${limits.oncePer}` };
  if (limits.oncePer === "account" && counts.accountEver > 0) return { ok: false, reason: "once_per_account" };
  if (limits.perAccountPerSeason !== undefined && counts.accountThisSeason >= limits.perAccountPerSeason) return { ok: false, reason: "per_account_per_season" };
  if (limits.totalClaims !== undefined && counts.total >= limits.totalClaims) return { ok: false, reason: "total_claims" };
  if (limits.totalBudgetCents !== undefined && counts.totalSpentCents + nextValueCents > limits.totalBudgetCents) return { ok: false, reason: "total_budget" };
  return { ok: true };
}

/** Points from a reward spec for an event amount (ex GST, cents). Fixed points win if set. */
export function pointsFromSpec(spec: Extract<RewardSpec, { type: "points" }>, amountExGstCents: number, s: V33Settings): number {
  if (spec.points !== undefined) return spec.points;
  if (spec.perDollar !== undefined) return Math.floor((amountExGstCents / 100) * spec.perDollar);
  if (spec.percentOfAmount !== undefined) {
    let valueCents = Math.floor(amountExGstCents * spec.percentOfAmount);
    if (spec.maxValueCents !== undefined) valueCents = Math.min(valueCents, spec.maxValueCents);
    return Math.floor(valueCents / s.pointValueCents);
  }
  return 0;
}

/** Approximate $ value of a reward, used for budget limits and the offer report. */
export function rewardValueCents(spec: RewardSpec, amountExGstCents: number, s: V33Settings): number {
  switch (spec.type) {
    case "points":
      return pointsFromSpec(spec, amountExGstCents, s) * s.pointValueCents;
    case "credit":
      return spec.amountCents;
    case "voucher":
      return spec.amountCents ?? spec.maxDiscountCents ?? 0;
    default:
      return 0;
  }
}
