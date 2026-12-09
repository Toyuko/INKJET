/**
 * Team requests and chat, support and returns, documents and downloads, videos and gallery,
 * rewards, agents and commission, notifications and campaigns, agreements, audit and settings.
 */
import { boolean, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { PrinterSnapshot } from "@ijp/shared";
import { user } from "./auth";
import { businesses, lines, sites } from "./core";
import { equipment, consolePrinters } from "./equipment";
import { quotes, rfqs, orders } from "./sales";

const ts = (n: string) => timestamp(n, { withTimezone: true });

// ---------------------------- Team (plan 08) ---------------------------------

export const teamGroups = pgTable("team_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // "All team", "Line 2 night shift"
  siteId: uuid("site_id").references(() => sites.id),
  lineId: uuid("line_id").references(() => lines.id),
  shift: text("shift"),
  isAllTeam: boolean("is_all_team").notNull().default(false),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const teamGroupMembers = pgTable(
  "team_group_members",
  {
    groupId: uuid("group_id").notNull().references(() => teamGroups.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    muted: boolean("muted").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.userId] })],
);

export const teamRequests = pgTable("team_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  groupId: uuid("group_id").references(() => teamGroups.id),
  type: text("type").notNull(), // ink | printer_problem | printer | machinery | spare_parts | training_service | other
  title: text("title").notNull(),
  equipmentId: uuid("equipment_id").references(() => equipment.id),
  consolePrinterId: uuid("console_printer_id").references(() => consolePrinters.id),
  productId: uuid("product_id"),
  qty: integer("qty"),
  urgency: text("urgency"), // line_stopped | running_with_problem | question
  description: text("description"),
  mediaKeys: text("media_keys").array().notNull().default([]),
  status: text("status").notNull().default("open"),
  raisedAutomatically: boolean("raised_automatically").notNull().default(false),
  requestedByUserId: text("requested_by_user_id").references(() => user.id),
  approverUserId: text("approver_user_id").references(() => user.id),
  quoteId: uuid("quote_id").references(() => quotes.id),
  rfqId: uuid("rfq_id").references(() => rfqs.id),
  ticketId: uuid("ticket_id"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/**
 * Chat threads. context: team_group | team_request (PRIVATE to the business — staff can never read)
 * or quote | order | ticket | trial | rfq (customer ↔ INKJETPRINT).
 */
export const chatThreads = pgTable(
  "chat_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    contextType: text("context_type").notNull(),
    contextId: uuid("context_id").notNull(),
    staffVisible: boolean("staff_visible").notNull(),
    lastMessageAt: ts("last_message_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("chat_thread_context").on(t.contextType, t.contextId)],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id").notNull().references(() => chatThreads.id, { onDelete: "cascade" }),
    authorUserId: text("author_user_id").references(() => user.id),
    authorIsStaff: boolean("author_is_staff").notNull().default(false),
    body: text("body"),
    attachmentKeys: text("attachment_keys").array().notNull().default([]),
    mentions: text("mentions").array().notNull().default([]),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("chat_msgs_thread").on(t.threadId, t.createdAt)],
);

export const chatReads = pgTable(
  "chat_reads",
  {
    threadId: uuid("thread_id").notNull().references(() => chatThreads.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    lastReadAt: ts("last_read_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.threadId, t.userId] })],
);

// ---------------------------- Support (plan 10) ------------------------------

export const supportTickets = pgTable("support_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketNo: text("ticket_no").notNull().unique(),
  businessId: uuid("business_id").notNull().references(() => businesses.id),
  equipmentId: uuid("equipment_id").references(() => equipment.id),
  consolePrinterId: uuid("console_printer_id").references(() => consolePrinters.id),
  problemType: text("problem_type").notNull(), // cartridge | printer | machine | question | loan_printer | onsite_visit
  urgency: text("urgency").notNull().default("question"),
  description: text("description").notNull(),
  cartridgeSerialPhotoKey: text("cartridge_serial_photo_key"),
  testPrintPhotoKey: text("test_print_photo_key"),
  errorCode: text("error_code"),
  mediaKeys: text("media_keys").array().notNull().default([]),
  /** v3: last console snapshot attached automatically (only with the customer's OK). */
  printerSnapshot: jsonb("printer_snapshot").$type<PrinterSnapshot>(),
  status: text("status").notNull().default("new"), // new | in_progress | waiting_customer | return_approved | resolved | closed
  assigneeUserId: text("assignee_user_id").references(() => user.id),
  returnApproved: boolean("return_approved").notNull().default(false),
  replacementIssued: boolean("replacement_issued").notNull().default(false),
  chargeable: boolean("chargeable"),
  anserRmaRef: text("anser_rma_ref"),
  outcome: text("outcome"),
  openedByUserId: text("opened_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

// ---------------------------- Documents and downloads (plan 10.3) -------------

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").unique(), // D001 from the Downloads Map
  title: text("title").notNull(),
  section: text("section").notNull(),
  subfolder: text("subfolder"),
  fileName: text("file_name").notNull(),
  storageKey: text("storage_key").notNull(),
  sizeMb: numeric("size_mb"),
  /** public | registered | approved | registered_model | agents | staff */
  audience: text("audience").notNull(),
  accessRule: text("access_rule"),
  appSection: text("app_section"),
  productTags: text("product_tags").array().notNull().default([]),
  modelTags: text("model_tags").array().notNull().default([]),
  watermark: boolean("watermark").notNull().default(false),
  containsPrices: boolean("contains_prices").notNull().default(false),
  priceChecked: boolean("price_checked").notNull().default(false),
  version: text("version"),
  releaseDate: ts("release_date"),
  notes: text("notes"),
  replacedAt: ts("replaced_at"),
  archivedKeys: text("archived_keys").array().notNull().default([]),
  active: boolean("active").notNull().default(true),
  // ---- v3.3 tags (brief 10.5). doc_status gates the AI index only; the Downloads library still uses `active`. ----
  /** IJP | EF | internal — EF is staff-only (H4). */
  company: text("company").notNull().default("IJP"),
  /** public | customer | agent | staff. Null = derived from the v3.1 `audience` value. */
  aiAudience: text("ai_audience"),
  docType: text("doc_type").notNull().default("other"),
  /** approved | draft. New and existing documents start as draft: nothing is indexed until staff approve. */
  docStatus: text("doc_status").notNull().default("draft"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const downloadLogs = pgTable("download_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id),
  documentId: uuid("document_id").notNull().references(() => documents.id),
  shareLinkId: uuid("share_link_id"),
  ip: text("ip"),
  device: text("device"),
  at: ts("at").notNull().defaultNow(),
});

export const shareLinks = pgTable("share_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  ownerUserId: text("owner_user_id").references(() => user.id),
  ownerBusinessId: uuid("owner_business_id").references(() => businesses.id),
  targetType: text("target_type").notNull(), // product | document | video | referral | event
  targetId: text("target_id"),
  opens: integer("opens").notNull().default(0),
  signups: integer("signups").notNull().default(0),
  expiresAt: ts("expires_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ---------------------------- Videos and gallery (plan 11) --------------------

export const videos = pgTable("videos", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").unique(), // V001 from the Videos tab
  source: text("source").notNull(), // youtube | hosted | upload
  youtubeId: text("youtube_id"),
  storageKey: text("storage_key"),
  posterKey: text("poster_key"),
  title: text("title").notNull(),
  folder: text("folder"),
  audience: text("audience").notNull(), // everyone | customers_agents | agents | staff | not_approved
  branding: text("branding"),
  wherePlays: text("where_plays"),
  productTags: text("product_tags").array().notNull().default([]),
  permissionLevel: text("permission_level"), // internal | anonymous_public | public_with_name | case_study
  status: text("status").notNull().default("published"), // pending | needs_retake | approved | rejected | published
  uploadedByUserId: text("uploaded_by_user_id").references(() => user.id),
  businessId: uuid("business_id").references(() => businesses.id),
  equipmentId: uuid("equipment_id").references(() => equipment.id),
  rewardVoucherId: uuid("reward_voucher_id"),
  highQuality: boolean("high_quality").notNull().default(false),
  reviewNote: text("review_note"),
  pinnedHome: boolean("pinned_home").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const galleryItems = pgTable("gallery_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  mediaKey: text("media_key").notNull(),
  caption: text("caption"),
  industry: text("industry"),
  productTags: text("product_tags").array().notNull().default([]),
  packaging: text("packaging"),
  machineType: text("machine_type"),
  permission: text("permission").notNull().default("public"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ---------------------------- Rewards (plan 12) -------------------------------

export const vouchers = pgTable("vouchers", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // video_ink | video_cartridge | video_printer | loyalty_printer | deal
  percent: numeric("percent").notNull(),
  productIds: uuid("product_ids").array(),
  source: text("source").notNull(), // video | loyalty | deal | admin
  sourceId: uuid("source_id"),
  issuedAt: ts("issued_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
  usedOnQuoteId: uuid("used_on_quote_id").references(() => quotes.id),
  usedAt: ts("used_at"),
  reversedAt: ts("reversed_at"),
  // ---- v3.3 engine vouchers (brief 3.2). Null on v3.0–v3.2 vouchers. ----
  code: text("code"),
  ruleId: uuid("rule_id"),
  claimId: uuid("claim_id"),
  scopes: text("scopes").array(),
  amountCents: integer("amount_cents"),
  maxDiscountCents: integer("max_discount_cents"),
  minOrderCents: integer("min_order_cents"),
  maxCartridges: integer("max_cartridges"),
  maxItems: integer("max_items"),
  stackingGroup: text("stacking_group"),
  usedOnInvoiceId: text("used_on_invoice_id"),
});

export const loyaltyCounters = pgTable("loyalty_counters", {
  businessId: uuid("business_id").primaryKey().references(() => businesses.id, { onDelete: "cascade" }),
  units: integer("units").notNull().default(0),
  vouchersIssued: integer("vouchers_issued").notNull().default(0),
  lastRedemptionQuarter: text("last_redemption_quarter"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const loyaltyEvents = pgTable("loyalty_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  xeroDocumentId: text("xero_document_id").notNull().unique(), // invoice or credit note — idempotent
  deltaUnits: integer("delta_units").notNull(),
  at: ts("at").notNull().defaultNow(),
});

export const creditLedger = pgTable("credit_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  source: text("source").notNull(), // referral | adjustment
  sourceId: uuid("source_id"),
  amountCents: integer("amount_cents").notNull(),
  issuedAt: ts("issued_at").notNull().defaultNow(),
  appliedQuoteId: uuid("applied_quote_id").references(() => quotes.id),
  expiresAt: ts("expires_at"),
  reversedAt: ts("reversed_at"),
});

export const deals = pgTable("deals", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  body: text("body"),
  percent: numeric("percent"),
  productIds: uuid("product_ids").array().notNull().default([]),
  segment: jsonb("segment").$type<Record<string, unknown>>().notNull().default({}),
  imageKey: text("image_key"),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  active: boolean("active").notNull().default(true),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ---------------------------- Agents (plan 14) --------------------------------

export const agentProfiles = pgTable("agent_profiles", {
  businessId: uuid("business_id").primaryKey().references(() => businesses.id, { onDelete: "cascade" }),
  tier: text("tier").notNull().default("agent"), // referrer | agent | distributor | equipment_partner | service_partner
  commissionRate: numeric("commission_rate").notNull().default("0.30"),
  onboardingAnswers: jsonb("onboarding_answers").$type<Record<string, unknown>>().notNull().default({}),
  agreementVersion: text("agreement_version"),
  edcCode: text("edc_code"),
  status: text("status").notNull().default("pending"), // pending | approved | declined | suspended
  approvedAt: ts("approved_at"),
  approvedBy: text("approved_by"),
  checklist: jsonb("checklist").$type<Record<string, boolean>>().notNull().default({}),
});

export const leads = pgTable("leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentBusinessId: uuid("agent_business_id").notNull().references(() => businesses.id),
  businessName: text("business_name").notNull(),
  abn: text("abn"),
  emailDomain: text("email_domain"),
  contactName: text("contact_name"),
  email: text("email"),
  phone: text("phone"),
  industry: text("industry"),
  need: text("need"),
  photoKeys: text("photo_keys").array().notNull().default([]),
  source: text("source").notNull().default("agent"), // agent | store_walk | event
  status: text("status").notNull().default("pending"), // pending | accepted | conflict | declined | won | lost
  protectedUntil: ts("protected_until"),
  acceptedAt: ts("accepted_at"),
  conflictWithLeadId: uuid("conflict_with_lead_id"),
  overrideReason: text("override_reason"),
  linkedBusinessId: uuid("linked_business_id").references(() => businesses.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const referralLinks = pgTable("referral_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  ownerBusinessId: uuid("owner_business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  ownerUserId: text("owner_user_id").references(() => user.id),
  kind: text("kind").notNull().default("customer"), // customer | agent | event
  eventName: text("event_name"),
  clicks: integer("clicks").notNull().default(0),
  signups: integer("signups").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const commissionEntries = pgTable("commission_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentBusinessId: uuid("agent_business_id").notNull().references(() => businesses.id),
  quoteId: uuid("quote_id").references(() => quotes.id),
  orderId: uuid("order_id").references(() => orders.id),
  baseCents: integer("base_cents").notNull(),
  rate: numeric("rate").notNull(),
  amountCents: integer("amount_cents").notNull(),
  status: text("status").notNull().default("pending"), // pending | payable | approved | paid | clawed_back
  payableFrom: ts("payable_from"),
  statementMonth: text("statement_month"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const agentNews = pgTable("agent_news", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  link: text("link"),
  publishedAt: ts("published_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ---------------------------- Notifications (plan 13) -------------------------

export const notificationTemplates = pgTable("notification_templates", {
  code: text("code").primaryKey(), // N001
  event: text("event").notNull(),
  audience: text("audience").notNull(),
  channels: text("channels").notNull(),
  title: text("title").notNull(),
  text: text("text").notNull(),
  stage: text("stage"),
});

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    templateCode: text("template_code"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    marketing: boolean("marketing").notNull().default(false),
    readAt: ts("read_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("notifications_user").on(t.userId, t.createdAt)],
);

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  text: text("text").notNull(),
  imageKey: text("image_key"),
  link: text("link"),
  segment: jsonb("segment").$type<Record<string, unknown>>().notNull().default({}),
  channels: text("channels").array().notNull().default(["push"]),
  scheduleAt: ts("schedule_at"),
  status: text("status").notNull().default("draft"), // draft | scheduled | sending | sent | cancelled
  sentAt: ts("sent_at"),
  sentCount: integer("sent_count").notNull().default(0),
  openedCount: integer("opened_count").notNull().default(0),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ---------------------------- Agreements, audit, settings --------------------

export const agreements = pgTable(
  "agreements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").notNull(), // customer_terms | trial | agent | video | voucher | privacy
    version: text("version").notNull(),
    text: text("text").notNull(),
    publishedAt: ts("published_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("agreement_type_version").on(t.type, t.version)],
);

export const agreementAcceptances = pgTable("agreement_acceptances", {
  id: uuid("id").primaryKey().defaultRandom(),
  agreementId: uuid("agreement_id").notNull().references(() => agreements.id),
  userId: text("user_id").references(() => user.id),
  businessId: uuid("business_id").references(() => businesses.id),
  name: text("name").notNull(),
  position: text("position"),
  ip: text("ip"),
  /** v3.3 (13): device the terms were accepted on (ios | android | web | desktop + model/user agent). */
  device: text("device"),
  acceptedAt: ts("accepted_at").notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorUserId: text("actor_user_id"),
  action: text("action").notNull(),
  objectType: text("object_type").notNull(),
  objectId: text("object_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  at: ts("at").notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(), // rewards | quotes | console | contacts
  value: jsonb("value").notNull(),
  updatedByUserId: text("updated_by_user_id"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

// ---------------------------- v3: mailing list (decision 54) ----------------------------

/**
 * Newsletter / special-offer email list. Separate from push opt-in. Spam Act 2003: express consent recorded,
 * sender identified, one-tap unsubscribe in every email. Website sign-ups are double opt-in; signed-in app users
 * with a verified email are confirmed straight away.
 */
export const mailingList = pgTable("mailing_list", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name"),
  businessName: text("business_name"),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  businessId: uuid("business_id").references(() => businesses.id, { onDelete: "set null" }),
  /** app | desktop | website | agent_site | event */
  source: text("source").notNull(),
  agentBusinessId: uuid("agent_business_id").references(() => businesses.id),
  interests: text("interests").array().notNull().default([]),
  consentText: text("consent_text").notNull(),
  consentAt: ts("consent_at").notNull().defaultNow(),
  confirmToken: text("confirm_token"),
  confirmedAt: ts("confirmed_at"),
  unsubscribeToken: text("unsubscribe_token").notNull(),
  unsubscribedAt: ts("unsubscribed_at"),
});
