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
  /** Stub until schema + service exist (Agents 01/07). */
  stub: true;
  match: AreaCheckMatchKind;
  decision: AreaCheckDecision;
  /** When true, quoteRoute must be forced to review (never auto). */
  forceReview: boolean;
  /** When false, do not create a customer-facing quote — queue for agent/staff. */
  proceed: boolean;
  reasons: string[];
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
  };
}
