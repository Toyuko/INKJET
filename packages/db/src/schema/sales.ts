/** Quotes, RFQs, orders, payments, trials, sample prints and trade-ins — plan 05, 06, 07.3, 07.4. */
import { boolean, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { QuoteLine } from "@ijp/shared";
import { user } from "./auth";
import { businesses, sites } from "./core";
import { products } from "./catalogue";

const ts = (n: string) => timestamp(n, { withTimezone: true });

export const quoteSource = pgEnum("quote_source", ["catalogue", "get_my_price", "reorder", "team_request", "rfq", "trial", "agent", "sample", "trade_in", "po_upload"]);
export const quoteStatus = pgEnum("quote_status", ["requested", "draft", "sent", "viewed", "accepted", "invoiced", "paid", "declined", "expired", "cancelled"]);
export const quoteRoute = pgEnum("quote_route", ["auto", "review"]);

export const quotes = pgTable("quotes", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestNo: text("request_no").notNull().unique(), // APP-000123
  businessId: uuid("business_id").notNull().references(() => businesses.id),
  requesterUserId: text("requester_user_id").references(() => user.id),
  siteId: uuid("site_id").references(() => sites.id),
  source: quoteSource("source").notNull(),
  route: quoteRoute("route").notNull().default("review"),
  routeReasons: text("route_reasons").array().notNull().default([]),
  status: quoteStatus("status").notNull().default("requested"),
  requestedItems: jsonb("requested_items").$type<{ productId: string; qty: number }[]>().notNull().default([]),
  /** Price snapshot — visible to price-permission users only. */
  lines: jsonb("lines").$type<QuoteLine[]>(),
  subtotalCents: integer("subtotal_cents"),
  gstCents: integer("gst_cents"),
  totalCents: integer("total_cents"),
  voucherIds: uuid("voucher_ids").array().notNull().default([]),
  tradeInId: uuid("trade_in_id"),
  xeroQuoteId: text("xero_quote_id"),
  xeroQuoteNumber: text("xero_quote_number"), // QU-xxxx
  pdfKey: text("pdf_key"),
  viewedAt: ts("viewed_at"),
  acceptedByName: text("accepted_by_name"),
  acceptedPosition: text("accepted_position"),
  acceptedAt: ts("accepted_at"),
  poNumber: text("po_number"),
  poFileKey: text("po_file_key"),
  expiresAt: ts("expires_at"),
  followUpsOff: boolean("follow_ups_off").notNull().default(false),
  followUpsSent: integer("follow_ups_sent").notNull().default(0),
  declineReason: text("decline_reason"), // price | timing | product | elsewhere | other
  declineNote: text("decline_note"),
  agentBusinessId: uuid("agent_business_id").references(() => businesses.id),
  notes: text("notes"),
  assignedStaffUserId: text("assigned_staff_user_id"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const rfqs = pgTable("rfqs", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id),
  requesterUserId: text("requester_user_id").references(() => user.id),
  category: text("category").notNull(),
  description: text("description").notNull(),
  fields: jsonb("fields").$type<Record<string, string>>().notNull().default({}),
  fileKeys: text("file_keys").array().notNull().default([]),
  status: text("status").notNull().default("new"), // new | in_progress | quoted | closed
  assignedStaffUserId: text("assigned_staff_user_id"),
  quoteId: uuid("quote_id").references(() => quotes.id),
  agentBusinessId: uuid("agent_business_id").references(() => businesses.id),
  isPoWithoutQuote: boolean("is_po_without_quote").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quoteId: uuid("quote_id").notNull().references(() => quotes.id),
    businessId: uuid("business_id").notNull().references(() => businesses.id),
    xeroInvoiceId: text("xero_invoice_id"),
    xeroInvoiceNumber: text("xero_invoice_number"),
    xeroOnlineInvoiceUrl: text("xero_online_invoice_url"),
    paymentMethod: text("payment_method").notNull(), // card | becs | xero_link | terms
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    status: text("status").notNull().default("awaiting_payment"), // awaiting_payment | paid | payment_failed | dispatched | delivered | refunded
    paidAt: ts("paid_at"),
    dispatchedAt: ts("dispatched_at"),
    carrier: text("carrier"),
    trackingNo: text("tracking_no"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (tbl) => [uniqueIndex("orders_quote_id_unique").on(tbl.quoteId)],
);

/** Card numbers are NEVER stored. Stripe holds the card. */
export const paymentMethods = pgTable("payment_methods", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  stripePaymentMethodId: text("stripe_payment_method_id").notNull().unique(),
  type: text("type").notNull(), // card | au_becs_debit
  brand: text("brand"),
  last4: text("last4"),
  expMonth: integer("exp_month"),
  expYear: integer("exp_year"),
  isDefault: boolean("is_default").notNull().default(false),
  addedByUserId: text("added_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const trials = pgTable("trials", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id),
  requesterUserId: text("requester_user_id").references(() => user.id),
  kind: text("kind").notNull(), // printer_request | trial | sample_print
  productId: uuid("product_id").references(() => products.id),
  details: jsonb("details").$type<Record<string, string>>().notNull().default({}),
  mediaKeys: text("media_keys").array().notNull().default([]),
  resultMediaKeys: text("result_media_keys").array().notNull().default([]),
  status: text("status").notNull().default("requested"), // requested | approved | dispatched | active | due | returned | bought | declined | done
  startsOn: ts("starts_on"),
  dueOn: ts("due_on"),
  unitSerial: text("unit_serial"),
  conditionPhotoKeys: text("condition_photo_keys").array().notNull().default([]),
  agreementVersion: text("agreement_version"),
  agentBusinessId: uuid("agent_business_id").references(() => businesses.id),
  quoteId: uuid("quote_id").references(() => quotes.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const tradeIns = pgTable("trade_ins", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  year: integer("year"),
  serial: text("serial"),
  condition: text("condition"),
  whatItPrints: text("what_it_prints"),
  reason: text("reason"),
  mediaKeys: text("media_keys").array().notNull().default([]),
  ownershipConfirmed: boolean("ownership_confirmed").notNull().default(false),
  noFinanceConfirmed: boolean("no_finance_confirmed").notNull().default(false),
  /** ADMIN-ONLY until it appears on the reviewed quote. */
  offerCents: integer("offer_cents"),
  status: text("status").notNull().default("submitted"), // submitted | valued | quoted | collected | inspected | done | declined
  inspectionResult: text("inspection_result"),
  quoteId: uuid("quote_id").references(() => quotes.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});
