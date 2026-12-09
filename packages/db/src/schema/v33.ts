/**
 * App Plan v3.3 additive tables (brief section 14). Nothing here replaces a v3.0–v3.2 table:
 *  - terms use the existing `agreements` / `agreement_acceptances` (+ `device` column),
 *  - documents use the existing `documents` table (+ company / doc_type / doc_status / ai_audience),
 *  - vouchers use the existing `vouchers` table (+ scope, $ amount, caps, rule link),
 *  - `audit_log` and `settings` are reused as-is.
 * Stage 2 (`doc_chunks` with pgvector embeddings) is deliberately NOT here until Robin approves the Stage 2 quote.
 */
import { boolean, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { RewardSpec, RuleConditions, RuleLimits, RuleReward } from "@ijp/shared";
import { user } from "./auth";
import { businesses } from "./core";
import { equipment } from "./equipment";
import { quotes } from "./sales";

const ts = (n: string) => timestamp(n, { withTimezone: true });

// ---------------------------- Rewards engine (3) ----------------------------

export const seasons = pgTable("seasons", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(), // "Summer 2027"
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const offers = pgTable("offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  seasonId: uuid("season_id").references(() => seasons.id),
  isFlash: boolean("is_flash").notNull().default(false),
  name: text("name").notNull(),
  imageKey: text("image_key"),
  shortDescription: text("short_description"),
  fullTerms: text("full_terms"),
  ruleId: uuid("rule_id"),
  audience: jsonb("audience").$type<RuleConditions["who"]>().notNull().default({}),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  claimLimit: integer("claim_limit"),
  stackingGroup: text("stacking_group"),
  notifyAtLaunch: boolean("notify_at_launch").notNull().default(false),
  notifyBeforeEnd: boolean("notify_before_end").notNull().default(false),
  /** draft | scheduled | live | ended */
  status: text("status").notNull().default("draft"),
  approvedByUserId: text("approved_by_user_id").references(() => user.id),
  approvedAt: ts("approved_at"),
  report: jsonb("report").$type<{ views?: number; claims?: number; quoteRequests?: number; paidOrders?: number; discountCents?: number; netSalesCents?: number }>().notNull().default({}),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const rewardRules = pgTable(
  "reward_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stable key for seeded rules (e.g. "referral_qualified"); null for staff-created rules. */
    key: text("key"),
    name: text("name").notNull(),
    event: text("event").notNull(),
    conditions: jsonb("conditions").$type<RuleConditions>().notNull(),
    /** First option's type, for filtering in admin. */
    rewardType: text("reward_type").notNull(),
    reward: jsonb("reward").$type<RuleReward>().notNull(),
    limits: jsonb("limits").$type<RuleLimits>().notNull().default({}),
    stackingGroup: text("stacking_group"),
    seasonId: uuid("season_id").references(() => seasons.id),
    offerId: uuid("offer_id").references(() => offers.id),
    /** draft | scheduled | live | paused | ended */
    status: text("status").notNull().default("draft"),
    startsAt: ts("starts_at"),
    endsAt: ts("ends_at"),
    createdByUserId: text("created_by_user_id").references(() => user.id),
    updatedByUserId: text("updated_by_user_id").references(() => user.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("reward_rules_key").on(t.key), index("reward_rules_event_status").on(t.event, t.status)],
);

/**
 * H9: the wallet. Balance = SUM(points) — never stored. Corrections, spends, clawbacks and expiries are rows.
 * H10: invoice-linked earn rows start `pending` and become `available` when Xero marks the invoice paid.
 */
export const rewardLedger = pgTable(
  "reward_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    ruleId: uuid("rule_id").references(() => rewardRules.id),
    sourceEvent: text("source_event").notNull(),
    /** xero invoice id, referral id, printer id … — clawback and idempotency key with source_event. */
    sourceRef: text("source_ref"),
    points: integer("points").notNull(),
    /** pending | available | used | reversed | expired */
    status: text("status").notNull(),
    reversesEntryId: uuid("reverses_entry_id"),
    expiresAt: ts("expires_at"),
    usedOnQuoteId: uuid("used_on_quote_id").references(() => quotes.id),
    reason: text("reason"),
    actorUserId: text("actor_user_id"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("reward_ledger_account").on(t.accountId), index("reward_ledger_source").on(t.sourceEvent, t.sourceRef)],
);

/**
 * Every time a rule gives something: used for limits (per season, total, budget, once per target) and the offer
 * report. Choice rewards ("referrer's choice") wait in `awaiting_choice` until a purchaser picks an option.
 */
export const rewardClaims = pgTable(
  "reward_claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ruleId: uuid("rule_id").notNull().references(() => rewardRules.id),
    accountId: uuid("account_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    seasonKey: text("season_key").notNull(),
    targetRef: text("target_ref"),
    sourceEvent: text("source_event").notNull(),
    sourceRef: text("source_ref"),
    amountExGstCents: integer("amount_ex_gst_cents"),
    options: jsonb("options").$type<RewardSpec[]>().notNull(),
    chosenIndex: integer("chosen_index"),
    valueCents: integer("value_cents").notNull().default(0),
    /** awaiting_choice | issued | reversed */
    status: text("status").notNull(),
    ledgerEntryId: uuid("ledger_entry_id"),
    voucherId: uuid("voucher_id"),
    /** Linked Xero invoice (H10/H9): rewards from it stay pending until paid and are clawed back if credited. */
    xeroInvoiceId: text("xero_invoice_id"),
    choseByUserId: text("chose_by_user_id"),
    createdAt: ts("created_at").notNull().defaultNow(),
    issuedAt: ts("issued_at"),
  },
  (t) => [
    index("reward_claims_rule_account").on(t.ruleId, t.accountId),
    // Idempotency: the same event can't fire the same rule twice.
    uniqueIndex("reward_claims_once").on(t.ruleId, t.accountId, t.sourceEvent, t.sourceRef),
  ],
);

// ---------------------------- Referrals (4) ----------------------------

export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** R-1042 — shown to the referrer and on the Xero reward line. */
    code: text("code").notNull().unique(),
    referrerAccountId: uuid("referrer_account_id").notNull().references(() => businesses.id),
    referrerUserId: text("referrer_user_id").references(() => user.id),
    type: text("type").notNull(), // A | B | C
    businessName: text("business_name").notNull(),
    contactName: text("contact_name"),
    email: text("email"),
    emailDomain: text("email_domain"),
    phone: text("phone"),
    abn: text("abn"),
    abnValid: boolean("abn_valid"),
    note: text("note"),
    /** H6: never contact unless ticked, or the business signed up through the referrer's link. */
    contactConsent: boolean("contact_consent").notNull().default(false),
    signedUpViaLink: boolean("signed_up_via_link").notNull().default(false),
    referredBusinessId: uuid("referred_business_id").references(() => businesses.id),
    referredAgentBusinessId: uuid("referred_agent_business_id").references(() => businesses.id),
    source: text("source").notNull().default("form"), // link | form | my_line | my_suppliers
    supplierId: uuid("supplier_id"),
    stage: text("stage").notNull().default("submitted"),
    stageDates: jsonb("stage_dates").$type<Record<string, string>>().notNull().default({}),
    assignedAgentId: uuid("assigned_agent_id").references(() => businesses.id),
    qualifiedByUserId: text("qualified_by_user_id").references(() => user.id),
    rejectedReason: text("rejected_reason"),
    checks: jsonb("checks").$type<{ blocks: string[]; warnings: string[] }>(),
    agentFirstPaidSaleAt: ts("agent_first_paid_sale_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("referrals_referrer").on(t.referrerAccountId), index("referrals_abn").on(t.abn), index("referrals_domain").on(t.emailDomain)],
);

export const partnerRates = pgTable(
  "partner_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    referralId: uuid("referral_id").references(() => referrals.id),
    agentId: uuid("agent_id").references(() => businesses.id),
    rate: numeric("rate").notNull(),
    /** active | paused | ended — recomputed from agent_last_sale_at by the nightly job */
    status: text("status").notNull().default("active"),
    agentLastSaleAt: ts("agent_last_sale_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  // One Partner Rate per account, however many agents were referred.
  (t) => [uniqueIndex("partner_rates_account").on(t.accountId)],
);

// ---------------------------- My line and supply chain (5) — Stage 1C ----------------------------

export const machineCatalogue = pgTable(
  "machine_catalogue",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    machineType: text("machine_type").notNull(),
    brand: text("brand").notNull(),
    model: text("model").notNull(),
    approved: boolean("approved").notNull().default(false),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("machine_catalogue_brand_model").on(t.brand, t.model)],
);

export const lineMachines = pgTable("line_machines", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  printerId: uuid("printer_id").notNull().references(() => equipment.id, { onDelete: "cascade" }),
  machineType: text("machine_type").notNull(),
  catalogueId: uuid("catalogue_id").references(() => machineCatalogue.id),
  brand: text("brand"),
  model: text("model"),
  supplierName: text("supplier_name"),
  supplierContact: text("supplier_contact"),
  bracket: text("bracket"),
  photocell: text("photocell"),
  encoder: text("encoder"),
  photoKey: text("photo_key"),
  approved: boolean("approved").notNull().default(false),
  approvedByUserId: text("approved_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** Staff-approved "ANSER [model] runs on [brand + model] with [bracket + trigger]". Never holds customer names. */
export const machineCompatibility = pgTable("machine_compatibility", {
  id: uuid("id").primaryKey().defaultRandom(),
  printerModel: text("printer_model").notNull(),
  catalogueId: uuid("catalogue_id").notNull().references(() => machineCatalogue.id),
  bracket: text("bracket"),
  trigger: text("trigger"),
  sourceLineMachineId: uuid("source_line_machine_id").references(() => lineMachines.id, { onDelete: "set null" }),
  approvedByUserId: text("approved_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const suppliers = pgTable("suppliers", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // ingredients | packaging | machines | service_logistics
  businessName: text("business_name").notNull(),
  contact: text("contact"),
  referralId: uuid("referral_id").references(() => referrals.id),
  promptedAt: ts("prompted_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ---------------------------- Sellers, levels, EDC (8) — Stage 1C ----------------------------

export const partnerRoles = pgTable(
  "partner_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    businessId: uuid("business_id").references(() => businesses.id),
    role: text("role").notNull(), // seller | installer | service_partner
    status: text("status").notNull().default("applied"), // applied | approved | suspended | ended
    agreementVersion: text("agreement_version"),
    abn: text("abn"),
    gstStatus: text("gst_status"),
    area: text("area"),
    trade: text("trade"),
    experience: text("experience"),
    reference: text("reference"),
    insuranceKey: text("insurance_key"),
    electricalLicence: text("electrical_licence"),
    trainingDoneAt: ts("training_done_at"),
    certifiedAt: ts("certified_at"),
    certExpiresAt: ts("cert_expires_at"),
    level: text("level").notNull().default("none"), // none | gold | diamond
    signupSource: text("signup_source"), // tiktok | instagram | facebook | linkedin | link
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("partner_roles_user_role").on(t.userId, t.role)],
);

export const sellerMilestones = pgTable(
  "seller_milestones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sellerId: uuid("seller_id").notNull().references(() => partnerRoles.id, { onDelete: "cascade" }),
    step: integer("step").notNull(), // 1–6
    uploadId: uuid("upload_id"),
    doneAt: ts("done_at"),
    verifiedByUserId: text("verified_by_user_id").references(() => user.id),
    stillLive: boolean("still_live").notNull().default(true),
    edcAuthorisedAt: ts("edc_authorised_at"),
    edcAuthorisedByUserId: text("edc_authorised_by_user_id").references(() => user.id),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("seller_milestones_step").on(t.sellerId, t.step)],
);

export const contentItems = pgTable("content_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  sellerId: uuid("seller_id").notNull().references(() => partnerRoles.id, { onDelete: "cascade" }),
  assetId: uuid("asset_id"),
  platform: text("platform").notNull(),
  link: text("link").notNull(),
  status: text("status").notNull().default("live"), // live | takedown_sent | removed
  takedownSentAt: ts("takedown_sent_at"),
  takedownConfirmedAt: ts("takedown_confirmed_at"),
  takedownProofKey: text("takedown_proof_key"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const leadOffers = pgTable("lead_offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  postcode: text("postcode").notNull(),
  productInterest: text("product_interest").notNull(),
  leadId: uuid("lead_id"),
  offeredTo: uuid("offered_to").array().notNull().default([]),
  offeredAt: ts("offered_at").notNull().defaultNow(),
  acceptedBy: uuid("accepted_by").references(() => partnerRoles.id),
  acceptedAt: ts("accepted_at"),
  protectionEndsAt: ts("protection_ends_at"),
});

export const demoKits = pgTable("demo_kits", {
  id: uuid("id").primaryKey().defaultRandom(),
  serial: text("serial").notNull().unique(),
  sellerId: uuid("seller_id").references(() => partnerRoles.id),
  loanedAt: ts("loaned_at"),
  status: text("status").notNull().default("available"), // available | on_loan | owned | return_due | returned
  sellerPaidPrinterSales: integer("seller_paid_printer_sales").notNull().default(0),
  lastActivityAt: ts("last_activity_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** Installation and service jobs (8.9, Stage 2). Named service_jobs so it can't be confused with background jobs. */
export const serviceJobs = pgTable("service_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(), // install | service
  customerId: uuid("customer_id").notNull().references(() => businesses.id),
  printerId: uuid("printer_id").references(() => equipment.id),
  postcode: text("postcode"),
  partnerId: uuid("partner_id").references(() => partnerRoles.id),
  status: text("status").notNull().default("requested"),
  checklist: jsonb("checklist").$type<Record<string, unknown>>().notNull().default({}),
  photoKeys: text("photo_keys").array().notNull().default([]),
  feeCents: integer("fee_cents"),
  payoutId: uuid("payout_id"),
  rating: integer("rating"), // internal only, never public
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const protectionClaims = pgTable("protection_claims", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id").notNull().references(() => businesses.id),
  businessName: text("business_name"),
  abn: text("abn"),
  postcode: text("postcode"),
  kind: text("kind").notNull(), // enquiry | campaign
  evidence: jsonb("evidence").$type<{ viaTrackedLink?: boolean; contactAt?: string; pinId?: string }>().notNull().default({}),
  startsAt: ts("starts_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
  activityLog: jsonb("activity_log").$type<{ at: string; what: string }[]>().notNull().default([]),
  status: text("status").notNull().default("active"), // active | lapsed | refused | suspended
});

// ---------------------------- Uploads (9) ----------------------------

export const uploads = pgTable(
  "uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    uploaderId: text("uploader_id").notNull().references(() => user.id),
    accountId: uuid("account_id").references(() => businesses.id),
    type: text("type").notNull(), // video | photo | post_link
    purpose: text("purpose").notNull(), // video_reward | seller_milestone | …
    platform: text("platform"),
    fileKey: text("file_key"),
    link: text("link"),
    linkNormalised: text("link_normalised"),
    mime: text("mime"),
    sizeBytes: integer("size_bytes"),
    sha256: text("sha256"),
    printerId: uuid("printer_id").references(() => equipment.id),
    milestoneStep: integer("milestone_step"),
    autoCheckResult: jsonb("auto_check_result").$type<{ passed: boolean; problems: string[] }>(),
    aiResult: text("ai_result"),
    aiConfidence: numeric("ai_confidence"),
    aiFlags: text("ai_flags").array(),
    route: text("route").notNull().default("human_review"),
    sampledForCheck: boolean("sampled_for_check").notNull().default(false),
    reviewerId: text("reviewer_id").references(() => user.id),
    /** pending | approved | rejected */
    decision: text("decision").notNull().default("pending"),
    reason: text("reason"),
    decidedAt: ts("decided_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("uploads_sha").on(t.sha256), index("uploads_link").on(t.linkNormalised), index("uploads_decision").on(t.decision)],
);

// ---------------------------- Finance (12) — Stage 1C ----------------------------

export const rentToBuy = pgTable("rent_to_buy", {
  id: uuid("id").primaryKey().defaultRandom(),
  customerId: uuid("customer_id").notNull().references(() => businesses.id),
  equipment: text("equipment").notNull(),
  serial: text("serial"),
  equipmentId: uuid("equipment_id").references(() => equipment.id),
  termMonths: integer("term_months").notNull(),
  frequency: text("frequency").notNull(), // weekly | monthly
  instalmentCents: integer("instalment_cents").notNull(),
  paidToDateCents: integer("paid_to_date_cents").notNull().default(0),
  ppsrRegistration: text("ppsr_registration"),
  buyoutAmountCents: integer("buyout_amount_cents"),
  xeroRepeatingInvoiceId: text("xero_repeating_invoice_id"),
  status: text("status").notNull().default("applied"),
  approvedByUserId: text("approved_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const financeApplications = pgTable("finance_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  customerId: uuid("customer_id").notNull().references(() => businesses.id),
  quoteId: uuid("quote_id").references(() => quotes.id),
  partner: text("partner"),
  consentAt: ts("consent_at"),
  status: text("status").notNull().default("draft"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ---------------------------- Question logging (10.6 — built in 1B) ----------------------------

/** Every search and AI question, with the access level it ran under. Stage 1B logs searches; Stage 2 adds answers. */
export const aiQuestions = pgTable(
  "ai_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    accountId: uuid("account_id").references(() => businesses.id, { onDelete: "set null" }),
    accessLevel: text("access_level").notNull(), // public | customer | seller | staff
    kind: text("kind").notNull().default("search"), // search | question
    place: text("place"), // home_search | product | downloads | support | admin …
    question: text("question").notNull(),
    sources: jsonb("sources").$type<{ documentId: string; title: string }[]>().notNull().default([]),
    answered: boolean("answered").notNull().default(false),
    costMicroCents: integer("cost_micro_cents").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("ai_questions_created").on(t.createdAt)],
);
