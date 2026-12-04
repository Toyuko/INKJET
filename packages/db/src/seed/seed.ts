/**
 * Seed the database from the build workbook (JSON made by scripts/workbook-to-json.py).
 * Safe to re-run: every insert is an upsert on its workbook ID.
 *   pnpm db:seed
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { DEFAULT_REWARD_SETTINGS } from "@ijp/shared";
import { createDb } from "../index";
import * as t from "../schema/index";

const here = dirname(fileURLToPath(import.meta.url));
const load = <T>(name: string): T => JSON.parse(readFileSync(join(here, "data", `${name}.json`), "utf8")) as T;

type P = {
  sku: string; slug: string; category: string; kind: (typeof t.productKind.enumValues)[number]; workbookType: string; name: string;
  shortDescription: string; keySpecs: string; compatibleWith: string; priceDisplayMode: (typeof t.priceDisplayMode.enumValues)[number];
  registerable: boolean; trialEligible: boolean; dgFlag: boolean; dgNote: string | null; warrantyText: string; warrantyYears: number | null;
  isCartridge: boolean; isXlCartridge: boolean; modelFamily: string | null; brochureKey: string | null; imageKey: string | null;
  videoKey: string | null; xeroItemCode: string | null; rrp: string | null; hiddenReason: string | null; notes: string | null; sortOrder: number;
};

export const V3_TEMPLATES = [
  { code: "N042", event: "Printer serial mismatch", audience: "Owner", channels: "Push, email", title: "Check {printer}", text: "The serial number read from this printer doesn't match the registered printer. Check the Wi-Fi MAC saved for it.", stage: "1B" },
  { code: "N043", event: "Site Gateway offline", audience: "Owner, manager", channels: "Push, email", title: "{gateway} is offline", text: "We haven't heard from the Site Gateway on {pc} since {time}. Check the PC is on and connected.", stage: "1B" },
  { code: "N044", event: "Site Gateway back online", audience: "Owner, manager", channels: "Push", title: "{gateway} is back online", text: "Printer status is updating again.", stage: "1B" },
  { code: "N045", event: "Printer added to the console", audience: "Owner", channels: "In-app", title: "{printer} added", text: "{user} added {printer} ({mac}) to the Printer Console.", stage: "1B" },
  { code: "N047", event: "12-month warranty extension approved", audience: "Owner", channels: "Push, email", title: "12 months' warranty added", text: "{model} {serial} is covered again until {date}. Your certificate is on the printer page.", stage: "1A" },
  { code: "N048", event: "Printer registration not approved", audience: "Owner", channels: "Push, email", title: "Registration not approved", text: "We couldn't approve {model} {serial}. {reason}", stage: "1A" },
  { code: "N049", event: "Enquiry from agent's website", audience: "Agent", channels: "Push, email", title: "New enquiry from your website", text: "{business} sent an enquiry through your INKJETPRINT showcase. We'll confirm the lead in the app.", stage: "1B" },
  { code: "N050", event: "Extension ending soon", audience: "Owner", channels: "Push, email", title: "Your extra warranty ends soon", text: "The 12-month warranty extension on {model} {serial} ends on {date}. Ask us about a trade-in on a new SPH.", stage: "1B" },
  // Overrides the workbook wording: the 7 years is for SPH and NexGen printers only.
  { code: "N001", event: "Account approved", audience: "Owner", channels: "Push, email", title: "You're in", text: "Your INKJETPRINT account is approved. Register your printers in the app to activate their warranty.", stage: "1A" },
  { code: "N046", event: "Xonnect link sent", audience: "Requester", channels: "Email", title: "Your Xonnect download", text: "This PC passed the Xonnect check. Download link (valid 24 hours): {link}. Install manual attached.", stage: "1B" },
];

async function main() {
  const db = createDb();

  // Categories
  const cats = load<{ slug: string; name: string; sortOrder: number }[]>("categories");
  for (const c of cats) {
    await db.insert(t.categories).values(c).onConflictDoUpdate({ target: t.categories.slug, set: { name: c.name, sortOrder: c.sortOrder } });
  }
  const catRows = await db.select().from(t.categories);
  const catId = (name: string) => catRows.find((c) => c.name === name)?.id ?? catRows[0]!.id;

  // Products + RRP (RRP column is blank until Robin fills it or Xero sync runs)
  for (const p of load<P[]>("products")) {
    const values = {
      sku: p.sku, slug: p.slug, categoryId: catId(p.category), kind: p.kind, workbookType: p.workbookType, name: p.name,
      shortDescription: p.shortDescription, keySpecs: p.keySpecs, compatibleWith: p.compatibleWith, priceDisplayMode: p.priceDisplayMode,
      registerable: p.registerable, trialEligible: p.trialEligible, dgFlag: p.dgFlag, dgNote: p.dgNote, warrantyText: p.warrantyText,
      warrantyYears: p.warrantyYears, isCartridge: p.isCartridge, isXlCartridge: p.isXlCartridge, modelFamily: p.modelFamily,
      brochureKey: p.brochureKey, imageKey: p.imageKey, videoKey: p.videoKey, xeroItemCode: p.xeroItemCode,
      hiddenReason: p.hiddenReason, active: !p.hiddenReason, notes: p.notes, sortOrder: p.sortOrder,
    };
    const [row] = await db.insert(t.products).values(values).onConflictDoUpdate({ target: t.products.sku, set: { ...values, updatedAt: new Date() } }).returning({ id: t.products.id });
    const rrpCents = p.rrp ? Math.round(Number(p.rrp.replace(/[$,]/g, "")) * 100) : null;
    if (row && rrpCents != null && !Number.isNaN(rrpCents)) {
      await db.insert(t.priceList).values({ productId: row.id, rrpCents }).onConflictDoUpdate({ target: t.priceList.productId, set: { rrpCents } });
    }
  }

  // Spare parts
  for (const s of load<(typeof t.spareParts.$inferInsert)[]>("spare-parts")) {
    await db.insert(t.spareParts).values(s).onConflictDoUpdate({ target: t.spareParts.partNumber, set: s });
  }

  // Documents (Downloads Map)
  for (const d of load<(typeof t.documents.$inferInsert & { sizeMb: number | null })[]>("documents")) {
    const v = { ...d, sizeMb: d.sizeMb == null ? null : String(d.sizeMb) };
    await db.insert(t.documents).values(v).onConflictDoUpdate({ target: t.documents.code, set: { ...v, updatedAt: new Date() } });
  }

  // Videos (posters are stored with their video, not as separate rows)
  for (const v of load<{ code: string; title: string; folder: string; storageKey: string; audience: string; branding: string; wherePlays: string; productTags: string[]; status: string; isPoster: boolean }[]>("videos")) {
    if (v.isPoster) continue;
    const row = { code: v.code, source: "hosted", storageKey: v.storageKey, title: v.title, folder: v.folder, audience: v.audience, branding: v.branding, wherePlays: v.wherePlays, productTags: v.productTags, status: v.status };
    await db.insert(t.videos).values(row).onConflictDoUpdate({ target: t.videos.code, set: row });
  }

  // Notification templates
  for (const n of load<(typeof t.notificationTemplates.$inferInsert)[]>("notification-templates")) {
    await db.insert(t.notificationTemplates).values(n).onConflictDoUpdate({ target: t.notificationTemplates.code, set: n });
  }

  // v3 templates (Printer Console, Site Gateway, desktop app) — also in the v3 workbook Notifications tab
  for (const n of V3_TEMPLATES) {
    await db.insert(t.notificationTemplates).values(n).onConflictDoUpdate({ target: t.notificationTemplates.code, set: n });
  }

  // Machine ↔ printer compatibility
  await db.delete(t.compatibility).where(sql`${t.compatibility.machine} is not null`);
  for (const c of load<{ machine: string; printerModel: string; value: string }[]>("compatibility")) {
    await db.insert(t.compatibility).values(c);
  }

  // Price groups (admin edits the % later)
  for (const g of [{ name: "Standard", percentOff: "0" }, { name: "Trade", percentOff: "0.05" }, { name: "OEM", percentOff: "0.10" }, { name: "Distributor", percentOff: "0.20" }]) {
    await db.insert(t.priceGroups).values(g).onConflictDoNothing();
  }

  // Settings with the plan's defaults (all admin-editable)
  const defaults: Record<string, unknown> = {
    rewards: DEFAULT_REWARD_SETTINGS,
    console: { autoRunningLowDefault: true, statusHistoryDays: 90, commandLogYears: 2, gatewayReportSeconds: 60, gatewayOfflineAfterSeconds: 300, remoteControl: false },
    contacts: { quotes: ["Robin", "Paula"], cartridgeReturns: "Emily", support: "Robin (0402 028 140)" },
    trial: { days: 21, models: ["ANSER SPH Smart Printhead Package", "ANSER U2 PRO-S", "ANSER X1"], oneActivePerBusiness: true },
  };
  for (const [key, value] of Object.entries(defaults)) {
    await db.insert(t.settings).values({ key, value }).onConflictDoNothing();
  }

  console.log("Seed complete.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
