/**
 * Terms and acceptance (brief section 13). A lawyer writes the text (decision 108); the app stores versions and
 * enforces acceptance. Stored in the existing `agreements` / `agreement_acceptances` tables (type = terms set key).
 */

export const TERMS_SETS = {
  app_terms_privacy: { label: "App terms of use and privacy policy", when: "sign_up" },
  customer_account: { label: "Customer account terms", when: "account_approval" },
  rewards_referrals: { label: "Rewards and referral terms", when: "first_reward_or_referral" },
  uploads: { label: "Upload terms", when: "first_upload" },
  materials_use: { label: "Use of INKJETPRINT materials", when: "first_download" },
  seller_agreement: { label: "Seller/agent agreement", when: "role_approval" },
  installer_service_agreement: { label: "Installer and service partner agreement", when: "role_approval" },
  demo_kit_loan: { label: "Demo kit loan agreement", when: "demo_kit_request" },
  printer_warranty: { label: "Printer warranty terms and exclusions", when: "printer_registration" },
  free_trial: { label: "Free trial terms", when: "trial_request" },
  rent_to_buy: { label: "Rent-to-buy agreement", when: "signing" },
  equipment_finance: { label: "Equipment finance terms", when: "finance_application" },
  equipment_listing: { label: "Equipment listing terms", when: "first_listing" },
  ai_notice: { label: "AI assistant notice", when: "first_question" },
} as const;
export type TermsSet = keyof typeof TERMS_SETS;
export type TermsMoment = (typeof TERMS_SETS)[TermsSet]["when"];

export function isTermsSet(k: string): k is TermsSet {
  return Object.prototype.hasOwnProperty.call(TERMS_SETS, k);
}

/** Terms sets that must be accepted before a given action. */
export function termsRequiredFor(moment: TermsMoment): TermsSet[] {
  return (Object.keys(TERMS_SETS) as TermsSet[]).filter((k) => TERMS_SETS[k].when === moment);
}

/**
 * Which terms the user must (re-)accept: any required set whose current version they haven't accepted.
 * A version change forces re-acceptance at the next sign-in (13).
 */
export function termsOutstanding(required: TermsSet[], current: Partial<Record<TermsSet, string>>, accepted: { set: string; version: string }[]): { set: TermsSet; version: string; reaccept: boolean }[] {
  const out: { set: TermsSet; version: string; reaccept: boolean }[] = [];
  for (const set of required) {
    const version = current[set];
    if (!version) continue; // not published yet — nothing to accept
    const mine = accepted.filter((a) => a.set === set);
    if (mine.some((a) => a.version === version)) continue;
    out.push({ set, version, reaccept: mine.length > 0 });
  }
  return out;
}
