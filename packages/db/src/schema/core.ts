/** Businesses, members, staff, sites and lines — plan 04, 08.1 and 19. */
import { boolean, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

const ts = (n: string) => timestamp(n, { withTimezone: true });

export const businessType = pgEnum("business_type", ["customer", "agent", "distributor", "partner"]);
export const accessLevel = pgEnum("access_level", ["awaiting_approval", "approved", "suspended", "declined"]);
export const memberRole = pgEnum("member_role", ["owner", "purchaser", "operator", "agent", "distributor"]);
export const staffRole = pgEnum("staff_role", ["staff", "admin"]);

export const businesses = pgTable("businesses", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  abn: text("abn").unique(),
  entityType: text("entity_type"),
  gstRegistered: boolean("gst_registered"),
  type: businessType("type").notNull().default("customer"),
  alsoPartner: boolean("also_partner").notNull().default(false),
  accessLevel: accessLevel("access_level").notNull().default("awaiting_approval"),
  industry: text("industry"),
  state: text("state"),
  country: text("country").notNull().default("AU"),
  // ---- admin-only ----
  priceGroupId: uuid("price_group_id"),
  creditTerms: text("credit_terms"),
  xeroContactId: text("xero_contact_id"),
  stripeCustomerId: text("stripe_customer_id"),
  adminNotes: text("admin_notes"),
  // ---- payments ----
  paymentMethodsAllowed: text("payment_methods_allowed").array().notNull().default(["terms"]),
  cardLimitCents: integer("card_limit_cents"),
  // ---- attribution ----
  linkedAgentId: uuid("linked_agent_id"),
  referredByLinkId: uuid("referred_by_link_id"),
  eventSource: text("event_source"),
  // ---- v3 Printer Console ----
  /** Customer allows INKJETPRINT support to see printer status and alarms (opt-in, off by default). */
  sharesPrinterStatus: boolean("shares_printer_status").notNull().default(false),
  /** Ink low / empty alarm raises the team "Running low" request automatically. */
  autoRunningLow: boolean("auto_running_low").notNull().default(true),
  approvedAt: ts("approved_at"),
  approvedBy: text("approved_by"),
  deletedAt: ts("deleted_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const members = pgTable(
  "members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull(),
    pricePermission: boolean("price_permission").notNull().default(false),
    canPay: boolean("can_pay").notNull().default(false),
    payLimitCents: integer("pay_limit_cents"),
    canApproveRequests: boolean("can_approve_requests").notNull().default(false),
    canControlPrinters: boolean("can_control_printers").notNull().default(false),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    mobile: text("mobile"),
    position: text("position"),
    careGuideAckAt: ts("care_guide_ack_at"),
    status: text("status").notNull().default("active"), // active | removed
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("members_user_business").on(t.userId, t.businessId)],
);

export const staff = pgTable("staff", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  role: staffRole("role").notNull().default("staff"),
  /** e.g. quotes, returns, support, videos, agents, campaigns */
  areas: text("areas").array().notNull().default([]),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const sites = pgTable("sites", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address"),
  suburb: text("suburb"),
  state: text("state"),
  postcode: text("postcode"),
  deliveryContact: text("delivery_contact"),
  deliveryPhone: text("delivery_phone"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const lines = pgTable("lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});

export const invites = pgTable("invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  role: memberRole("role").notNull(),
  email: text("email"),
  mobile: text("mobile"),
  token: text("token").notNull().unique(),
  settings: jsonb("settings").$type<Record<string, unknown>>(),
  invitedBy: text("invited_by").notNull(),
  expiresAt: ts("expires_at").notNull(),
  acceptedAt: ts("accepted_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const pushTokens = pgTable("push_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  platform: text("platform").notNull(), // ios | android | web | desktop
  createdAt: ts("created_at").notNull().defaultNow(),
});
