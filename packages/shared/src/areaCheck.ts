/**
 * Area-check priority stub (v3.1 §14.12).
 *
 * Agent 04 owns the quote-pipeline hook call site.
 * Agent 01 owns `area_checks` schema; Agent 07 owns match rules / agent reply UX.
 * Until those land, this stub always returns house → proceed (no auto-block).
 * Do NOT invent allocation tables or alternate engines here.
 */

export const AREA_CHECK_PRIORITY = [
  "allocation",
  "lead",
  "existing_customer",
  "pin",
  "campaign",
  "house",
] as const;

export type AreaCheckMatchKind = (typeof AREA_CHECK_PRIORITY)[number];

export type AreaCheckDecision = "handed_over" | "not_a_match" | "house" | "override" | "pending_agent";

export interface AreaCheckInput {
  source: "quote" | "get_my_price" | "rfq" | "trial" | "sample" | "staff";
  businessId?: string | null;
  postcode?: string | null;
  abn?: string | null;
  /** Product kinds on the request — allocated hardware/machine/service must not auto-quote. */
  lineKinds?: string[];
}

export interface AreaCheckResult {
  /** True only for the historical no-data stub. Real lookups set false. */
  stub: boolean;
  match: AreaCheckMatchKind;
  decision: AreaCheckDecision;
  /** When true, quoteRoute must be forced to review (never auto). */
  forceReview: boolean;
  /** When false, do not create a customer-facing quote — queue for agent/staff. */
  proceed: boolean;
  reasons: string[];
  agentBusinessId?: string | null;
  /** Staff-facing warning. Allocation copy is specified: "Allocated to [agent] — do not quote". */
  staffWarning?: string | null;
}

export interface AreaMatch {
  kind: Exclude<AreaCheckMatchKind, "house">;
  agentBusinessId: string;
  agentName: string;
}

/**
 * Placeholder gate called before quote create / get-my-price.
 * Always house/proceed today. Real implementation replaces this body once
 * `area_checks` + allocations/pins/campaigns exist — keep the call site.
 */
export function areaCheckStub(_input: AreaCheckInput): AreaCheckResult {
  return {
    stub: true,
    match: "house",
    decision: "house",
    forceReview: false,
    proceed: true,
    reasons: [],
    agentBusinessId: null,
    staffWarning: null,
  };
}

/**
 * Real priority resolver. Callers supply matches already loaded from the database.
 * First hit in AREA_CHECK_PRIORITY wins. No match → house enquiry (staff may proceed).
 * Allocation forces review and the do-not-quote warning. It does not invent customer PII.
 */
export function resolveAreaCheck(_input: AreaCheckInput, matches: AreaMatch[]): AreaCheckResult {
  for (const kind of AREA_CHECK_PRIORITY) {
    if (kind === "house") break;
    const hit = matches.find((m) => m.kind === kind);
    if (!hit) continue;
    const staffWarning =
      kind === "allocation"
        ? `Allocated to ${hit.agentName} — do not quote`
        : `Area match (${kind}): ${hit.agentName}`;
    return {
      stub: false,
      match: kind,
      decision: "pending_agent",
      forceReview: true,
      proceed: true,
      reasons: [staffWarning],
      agentBusinessId: hit.agentBusinessId,
      staffWarning,
    };
  }
  return {
    stub: false,
    match: "house",
    decision: "house",
    forceReview: false,
    proceed: true,
    reasons: [],
    agentBusinessId: null,
    staffWarning: null,
  };
}

/** Integer basis-point money. 3000 bps = 30%. No binary floating point. */
export function bpsOfCents(amountCents: number, bps: number): number {
  if (!Number.isInteger(amountCents) || !Number.isInteger(bps)) {
    throw new Error("Money math requires integer cents and integer basis points");
  }
  const sign = amountCents < 0 ? -1 : 1;
  const abs = Math.abs(amountCents);
  return sign * Math.floor((abs * bps + 5_000) / 10_000);
}

export const HARDWARE_COMMISSION_BPS = 3_000;
export const CONSUMABLES_CREDIT_BPS = 1_000;
export const MIN_PAYOUT_CENTS = 10_000;
export const MAX_ACTIVE_PINS = 25;
export const PIN_PROTECTION_DAYS = 90;
export const MAX_CAMPAIGN_POSTCODES = 30;

export function hardwareCommissionCents(exGstCentsAfterDiscount: number): number {
  return bpsOfCents(Math.max(0, exGstCentsAfterDiscount), HARDWARE_COMMISSION_BPS);
}

export function consumablesCreditCents(exGstCentsAfterDiscount: number): number {
  return bpsOfCents(Math.max(0, exGstCentsAfterDiscount), CONSUMABLES_CREDIT_BPS);
}

export function pinExpiresAt(from: Date, days = PIN_PROTECTION_DAYS): Date {
  return new Date(from.getTime() + days * 86_400_000);
}

export function campaignQuarter(d: Date): string {
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `${d.getUTCFullYear()}-Q${q}`;
}

/** AU postcode: 4 digits. No street, name, phone, or email. */
export function normalisePostcode(raw: string): string | null {
  const p = raw.trim();
  return /^\d{4}$/.test(p) ? p : null;
}
