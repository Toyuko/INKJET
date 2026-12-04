/** Catalogue (no price fields here) and admin-only pricing tables — plan 05.3, 07.2, 19. */
import { boolean, date, integer, jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { businesses } from "./core";

const ts = (n: string) => timestamp(n, { withTimezone: true });

export const productKind = pgEnum("product_kind", ["printer", "consumable", "accessory", "spare_part", "machine", "line_project", "service", "software"]);
export const priceDisplayMode = pgEnum("price_display_mode", ["hidden", "price_on_request", "rrp_only", "rrp_and_your_price"]);

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  bannerKey: text("banner_key"),
  defaultPriceMode: priceDisplayMode("default_price_mode"),
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  sku: text("sku").notNull().unique(), // P001 from the workbook
  slug: text("slug").notNull().unique(),
  categoryId: uuid("category_id").notNull().references(() => categories.id),
  kind: productKind("kind").notNull(),
  workbookType: text("workbook_type"),
  name: text("name").notNull(), // exact model name
  shortDescription: text("short_description").notNull().default(""),
  keySpecs: text("key_specs").notNull().default(""),
  compatibleWith: text("compatible_with").notNull().default(""),
  priceDisplayMode: priceDisplayMode("price_display_mode").notNull().default("hidden"),
  registerable: boolean("registerable").notNull().default(false),
  trialEligible: boolean("trial_eligible").notNull().default(false),
  dgFlag: boolean("dg_flag").notNull().default(false),
  dgNote: text("dg_note"),
  warrantyText: text("warranty_text"),
  /** Warranty years per model — admin setting, never hard-coded (plan 09.2). */
  warrantyYears: integer("warranty_years"),
  isCartridge: boolean("is_cartridge").notNull().default(false),
  isXlCartridge: boolean("is_xl_cartridge").notNull().default(false),
  /** Model family for compatibility, firmware and the console: SPH, X1, X1_LITE, A1, U2_PROS. */
  modelFamily: text("model_family"),
  brochureKey: text("brochure_key"),
  imageKey: text("image_key"),
  videoKey: text("video_key"),
  stockStatus: text("stock_status"),
  leadTime: text("lead_time"),
  sizeClass: text("size_class").notNull().default("parcel"),
  weightKg: numeric("weight_kg"),
  xeroItemCode: text("xero_item_code"),
  active: boolean("active").notNull().default(true),
  /** Hidden until Robin approves (e.g. decision 33). */
  hiddenReason: text("hidden_reason"),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const productMedia = pgTable("product_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // image | video | youtube
  key: text("key").notNull(),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const spareParts = pgTable("spare_parts", {
  id: uuid("id").primaryKey().defaultRandom(),
  partNumber: text("part_number").notNull().unique(),
  name: text("name").notNull(),
  anserName: text("anser_name"),
  section: text("section").notNull(),
  description: text("description").notNull().default(""),
  fits: text("fits").array().notNull().default([]),
  alsoCheck: text("also_check"),
  ordering: text("ordering"),
  imageKey: text("image_key"),
  thumbKey: text("thumb_key"),
  active: boolean("active").notNull().default(true),
});

export const compatibility = pgTable("compatibility", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").references(() => products.id, { onDelete: "cascade" }),
  printerModel: text("printer_model"),
  head: text("head"),
  edcGroup: text("edc_group"),
  machine: text("machine"),
  value: text("value"), // Fits | On request | No
  note: text("note"),
});

// ----------------------------- ADMIN-ONLY -----------------------------------
// Read only by the pricing engine (apps/api/src/services/pricing.ts). Never selected by catalogue routes.

export const priceList = pgTable("price_list", {
  productId: uuid("product_id").primaryKey().references(() => products.id, { onDelete: "cascade" }),
  rrpCents: integer("rrp_cents"),
  distributorBuyCents: integer("distributor_buy_cents"),
  syncedFromXeroAt: ts("synced_from_xero_at"),
});

export const priceGroups = pgTable("price_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(), // Standard, Trade, OEM, Distributor
  percentOff: numeric("percent_off"), // 0.10 = 10% off RRP
  fixedCentsByProduct: jsonb("fixed_cents_by_product").$type<Record<string, number>>(),
});

export const contractPrices = pgTable("contract_prices", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  unitCents: integer("unit_cents").notNull(),
  startsOn: date("starts_on"),
  endsOn: date("ends_on"),
});

export const quantityBreaks = pgTable(
  "quantity_breaks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    minQty: integer("min_qty").notNull(),
    unitCents: integer("unit_cents").notNull(),
  },
  (t) => [uniqueIndex("qty_break_unique").on(t.productId, t.minQty)],
);

export const freightRules = pgTable("freight_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  zone: text("zone").notNull(),
  sizeClass: text("size_class").notNull(),
  rateCents: integer("rate_cents").notNull(),
  freeOverCents: integer("free_over_cents"),
  dgHandling: text("dg_handling"),
});

export const blockList = pgTable("block_list", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(), // abn | email_domain
  value: text("value").notNull().unique(),
  note: text("note"),
  createdAt: ts("created_at").notNull().defaultNow(),
});
