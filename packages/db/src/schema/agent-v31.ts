/**
 * Agent v3.1 additive tables (allocations, pins, ad campaigns, area checks, payouts).
 * Does not replace v3.0 leads, commission_entries, or marketing campaigns.
 * Pins store postcode only — never customer name, street, phone, or email.
 */
import { integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { businesses } from "./core";

const ts = (n: string) => timestamp(n, { withTimezone: true });

export const agentAllocations = pgTable("agent_allocations", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentBusinessId: uuid("agent_business_id").notNull().references(() => businesses.id),
  customerBusinessId: uuid("customer_business_id").references(() => businesses.id),
  abn: text("abn"),
  businessName: text("business_name").notNull(),
  status: text("status").notNull().default("nominated"), // nominated | approved | rejected | ended
  nominatedByUserId: text("nominated_by_user_id").references(() => user.id),
  reviewedByUserId: text("reviewed_by_user_id").references(() => user.id),
  reviewNote: text("review_note"),
  overrideReason: text("override_reason"),
  createdAt: ts("created_at").notNull().defaultNow(),
  reviewedAt: ts("reviewed_at"),
  endedAt: ts("ended_at"),
});

export const consumableDiscountRequests = pgTable("consumable_discount_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentBusinessId: uuid("agent_business_id").notNull().references(() => businesses.id),
  allocationId: uuid("allocation_id").references(() => agentAllocations.id),
  customerBusinessId: uuid("customer_business_id").references(() => businesses.id),
  /** Basis points. 1000 = 10%. Integer only. */
  requestedBps: integer("requested_bps").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("requested"), // requested | approved | rejected
  effectiveOn: text("effective_on"),
  reviewedByUserId: text("reviewed_by_user_id").references(() => user.id),
  reviewNote: text("review_note"),
  createdAt: ts("created_at").notNull().defaultNow(),
  reviewedAt: ts("reviewed_at"),
});

export const enquiryPins = pgTable("enquiry_pins", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentBusinessId: uuid("agent_business_id").notNull().references(() => businesses.id),
  postcode: text("postcode").notNull(),
  source: text("source").notNull().default("agent"), // agent | lead | quote | trial | sample | rfq
  sourceId: text("source_id"),
  expiresAt: ts("expires_at").notNull(),
  removedAt: ts("removed_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const agentAdCampaigns = pgTable(
  "agent_ad_campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentBusinessId: uuid("agent_business_id").notNull().references(() => businesses.id),
    title: text("title").notNull(),
    templateCode: text("template_code").notNull().default("standard"),
    postcodes: text("postcodes").array().notNull().default([]),
    status: text("status").notNull().default("draft"), // draft | submitted | approved | rejected
    proofKeys: text("proof_keys").array().notNull().default([]),
    quarter: text("quarter").notNull(),
    trackedCode: text("tracked_code").notNull(),
    /** Reward stays withheld until a qualifying paid machine sale is recorded. */
    rewardStatus: text("reward_status").notNull().default("none"), // none | withheld | issued
    rejectReason: text("reject_reason"),
    reviewedByUserId: text("reviewed_by_user_id").references(() => user.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    reviewedAt: ts("reviewed_at"),
  },
  (tbl) => [uniqueIndex("agent_ad_campaigns_tracked_code").on(tbl.trackedCode)],
);

export const areaChecks = pgTable("area_checks", {
  id: uuid("id").primaryKey().defaultRandom(),
  staffUserId: text("staff_user_id").references(() => user.id),
  source: text("source").notNull(),
  postcode: text("postcode"),
  abn: text("abn"),
  matchKind: text("match_kind").notNull(),
  matchedAgentBusinessId: uuid("matched_agent_business_id").references(() => businesses.id),
  decision: text("decision").notNull(),
  staffWarning: text("staff_warning"),
  overrideReason: text("override_reason"),
  agentResponse: text("agent_response"),
  matches: jsonb("matches").$type<{ kind: string; agentBusinessId: string; agentName: string }[]>().notNull().default([]),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const payoutRequests = pgTable("payout_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentBusinessId: uuid("agent_business_id").notNull().references(() => businesses.id),
  amountCents: integer("amount_cents").notNull(),
  status: text("status").notNull().default("requested"), // requested | approved | rejected | paid
  rejectReason: text("reject_reason"),
  xeroReference: text("xero_reference"),
  reviewedByUserId: text("reviewed_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
  reviewedAt: ts("reviewed_at"),
  paidAt: ts("paid_at"),
});

export const mapAccessLog = pgTable("map_access_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  staffUserId: text("staff_user_id").notNull().references(() => user.id),
  action: text("action").notNull(), // view | export
  createdAt: ts("created_at").notNull().defaultNow(),
});
