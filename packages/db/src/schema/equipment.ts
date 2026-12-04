/**
 * Registered equipment, warranty, and the v3 Printer Console:
 * saved printers by Wi-Fi MAC, status history, command log, Site Gateways, Xonnect sites and download checks.
 */
import { boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { PrinterSnapshot } from "@ijp/shared";
import { user } from "./auth";
import { businesses, lines, sites } from "./core";
import { products } from "./catalogue";

const ts = (n: string) => timestamp(n, { withTimezone: true });

export const connectionType = pgEnum("connection_type", ["printer_wifi", "site_wifi", "ethernet"]);
export const consoleStatus = pgEnum("console_status", ["printing", "idle", "alarm", "not_reachable", "not_checked"]);
export const checkSource = pgEnum("check_source", ["phone", "tablet", "desktop", "gateway"]);

export const equipment = pgTable("equipment", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").references(() => businesses.id),
  productId: uuid("product_id").references(() => products.id),
  model: text("model").notNull(),
  serial: text("serial").notNull(),
  edcCode: text("edc_code"),
  purchaseDate: ts("purchase_date"),
  invoiceNo: text("invoice_no"),
  installDate: ts("install_date"),
  siteId: uuid("site_id").references(() => sites.id),
  lineId: uuid("line_id").references(() => lines.id),
  qrCode: text("qr_code").unique(), // random, unguessable
  agentBusinessId: uuid("agent_business_id").references(() => businesses.id),
  status: text("status").notNull().default("active"), // preloaded | claim_pending | active | on_trial | retired
  warrantyEndsOn: ts("warranty_ends_on"),
  firmwareRead: text("firmware_read"),
  /** v3 decision 50: the one-off 12-month app registration extension for an out-of-warranty printer. Once per printer. */
  appExtensionGivenAt: ts("app_extension_given_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [index("equipment_serial").on(t.serial)]);

export const warrantyRegistrations = pgTable("warranty_registrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  equipmentId: uuid("equipment_id").notNull().references(() => equipment.id, { onDelete: "cascade" }),
  /** Claiming / registering business. Set even when equipment.businessId stays null until staff approve a preloaded claim. */
  businessId: uuid("business_id").references(() => businesses.id),
  registeredByUserId: text("registered_by_user_id").references(() => user.id),
  registeredAt: ts("registered_at").notNull().defaultNow(),
  /** Serial number exactly as the customer typed it, plus the required photo of the serial label. */
  serialEntered: text("serial_entered"),
  serialPhotoKey: text("serial_photo_key"),
  /** Required for the 12-month extension: shows the printer is working on the day it's registered. */
  testPrintPhotoKey: text("test_print_photo_key"),
  photoKeys: text("photo_keys").array().notNull().default([]),
  /** standard | app_extension | expired | needs_review (see @ijp/shared warrantyFor) */
  kind: text("kind").notNull().default("standard"),
  warrantyYears: integer("warranty_years").notNull().default(0),
  warrantyMonths: integer("warranty_months").notNull().default(0),
  startDate: ts("start_date"),
  endDate: ts("end_date"),
  standardEndedOn: ts("standard_ended_on"),
  certificateKey: text("certificate_key"),
  status: text("status").notNull().default("pending"), // pending | approved | declined
  decidedByUserId: text("decided_by_user_id"),
  decidedAt: ts("decided_at"),
  declineReason: text("decline_reason"),
});

/** One saved printer in the Printer Console. MAC is unique per business. */
export const consolePrinters = pgTable(
  "console_printers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    equipmentId: uuid("equipment_id").references(() => equipment.id),
    name: text("name").notNull(), // "Line 2 – SPH"
    mac: text("mac").notNull(), // AA:BB:CC:DD:EE:FF
    connectionType: connectionType("connection_type").notNull().default("printer_wifi"),
    ipAddress: text("ip_address"),
    /** Printer Wi-Fi password if one has been set on the printer. Encrypted at rest (AES-GCM, key in env). */
    wifiPasswordEnc: text("wifi_password_enc"),
    siteId: uuid("site_id").references(() => sites.id),
    lineId: uuid("line_id").references(() => lines.id),
    model: text("model"),
    serial: text("serial"),
    firmware: text("firmware"),
    lastSnapshot: jsonb("last_snapshot").$type<PrinterSnapshot>(),
    lastStatus: consoleStatus("last_status").notNull().default("not_checked"),
    lastCheckedAt: ts("last_checked_at"),
    lastCheckedBy: checkSource("last_checked_by"),
    gatewayId: uuid("gateway_id"),
    serialMismatch: boolean("serial_mismatch").notNull().default(false),
    favourite: boolean("favourite").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdByUserId: text("created_by_user_id").references(() => user.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("console_printers_business_mac").on(t.businessId, t.mac)],
);

/** Status history for trends and alerts. Keep 90 days (worker prunes). */
export const printerStatusHistory = pgTable(
  "printer_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    consolePrinterId: uuid("console_printer_id").notNull().references(() => consolePrinters.id, { onDelete: "cascade" }),
    at: ts("at").notNull().defaultNow(),
    status: consoleStatus("status").notNull(),
    inkAlarms: integer("ink_alarms").array(),
    inkPercent: integer("ink_percent").array(),
    printCount: integer("print_count"),
    totalCount: integer("total_count"),
    source: checkSource("source").notNull(),
  },
  (t) => [index("psh_printer_at").on(t.consolePrinterId, t.at)],
);

/** Every console command is logged: who, when, which printer, which message, result. Kept 2 years. */
export const printerCommands = pgTable("printer_commands", {
  id: uuid("id").primaryKey().defaultRandom(),
  consolePrinterId: uuid("console_printer_id").notNull().references(() => consolePrinters.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => user.id),
  gatewayId: uuid("gateway_id"),
  command: text("command").notNull(), // connect | status | start | stop | firmware_check | set_ip | open_web_console
  messageNo: integer("message_no"),
  network: text("network"), // SSID or "site"
  device: checkSource("device").notNull(),
  result: text("result").notNull(), // ok | error | blocked
  detail: text("detail"),
  at: ts("at").notNull(), // when it happened on the device (may be uploaded later)
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** v3 Site Gateway: the desktop app on an always-on site PC that checks printers and reports status. */
export const gateways = pgTable("gateways", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  siteId: uuid("site_id").references(() => sites.id),
  name: text("name").notNull(),
  pcName: text("pc_name"),
  os: text("os"),
  appVersion: text("app_version"),
  /** SHA-256 of the gateway token. The token itself is shown once and stored in the OS keychain. */
  tokenHash: text("token_hash").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  settings: jsonb("settings").$type<{ intervalSeconds: number; cycleSoftAp: boolean; shiftHoursOnly: boolean; shiftStart?: string; shiftEnd?: string }>().notNull(),
  lastSeenAt: ts("last_seen_at"),
  lastIp: text("last_ip"),
  offlineAlertSentAt: ts("offline_alert_sent_at"),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const xonnectSites = pgTable("xonnect_sites", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  siteId: uuid("site_id").references(() => sites.id),
  pcAddress: text("pc_address"), // e.g. 192.168.1.20:25100
  edition: text("edition").notNull(), // lite | plus | pro
  printers: integer("printers").notNull(),
  pcCheck: jsonb("pc_check").$type<Record<string, unknown>>().notNull(),
  passed: boolean("passed").notNull(),
  checkedBy: text("checked_by").notNull(), // desktop_auto | questionnaire
  addedByUserId: text("added_by_user_id").references(() => user.id),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** NexLink / Xonnect / Net Commander download checks (the server re-checks before signing a link). */
export const softwareDownloadChecks = pgTable("software_download_checks", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id),
  software: text("software").notNull(), // nexlink | xonnect | net_commander
  fileName: text("file_name"),
  deviceOs: text("device_os"),
  osVersion: text("os_version"),
  sdkInt: integer("sdk_int"),
  abis: text("abis").array(),
  specs: jsonb("specs").$type<Record<string, unknown>>(),
  passed: boolean("passed").notNull(),
  reason: text("reason"),
  createdAt: ts("created_at").notNull().defaultNow(),
});
