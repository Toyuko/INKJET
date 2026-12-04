/** My Printers: registration by QR or serial, claim pre-loaded printers, warranty certificate, firmware for my printers. Plan 07.5, 09.1, 09.2, 09.4. */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { APP_EXTENSION_WORDING, firmwareNewer, warrantyFamily, warrantyFor, WORDING, type WarrantyOutcome } from "@ijp/shared";
import { db, t } from "../db";
import { requireBusiness, requireCan, type AppEnv } from "../lib/context";
import { enqueue } from "../lib/queue";
import { notify, staffUserIds } from "../lib/notify";
import { ownsUploadKey, signedGet } from "../lib/storage";
import { bad, notFound, token } from "../lib/util";

export const printerRoutes = new Hono<AppEnv>();

/** Latest firmware per model family, from the downloads library (folder 05/07). */
const FIRMWARE: Record<string, { version: string; docCodeHint: string; guide: string }> = {
  SPH: { version: "01.003.00.077", docCodeHint: "SPHv01.003.00.077", guide: "ANSER SPH Firmware Update Guide (NexLink App)" },
  U2_PROS: { version: "00.01.030.0002", docCodeHint: "u2pros01-00.01.030.0002", guide: "U2 PRO-S Firmware Upgrade Instructions" },
};

/** Which consumables a printer family takes, from the Products tab "Compatible with" column (Compatibility tab is the source of truth). */
const FAMILY_WORDS: Record<string, RegExp> = {
  SPH: /\bSPH\b/i,
  X1: /\b(X1\)|Type-H|HI-Pro|F-Pro|T1XL)/i,
  X1_LITE: /(X1 Lite|T2 Standard|T2XL)/i,
  A1: /\bA1\b/i,
  U2_PROS: /U2 PRO-S/i,
};
function fitsFamily(compatibleWith: string, family: string | null): boolean {
  if (/All ANSER cartridges/i.test(compatibleWith)) return true;
  if (!family) return false;
  return FAMILY_WORDS[family]?.test(compatibleWith) ?? false;
}

printerRoutes.get("/printers", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const owned = await db
    .select({ e: t.equipment, site: t.sites.name, line: t.lines.name, family: t.products.modelFamily, img: t.products.imageKey })
    .from(t.equipment)
    .leftJoin(t.sites, eq(t.sites.id, t.equipment.siteId))
    .leftJoin(t.lines, eq(t.lines.id, t.equipment.lineId))
    .leftJoin(t.products, eq(t.products.id, t.equipment.productId))
    .where(eq(t.equipment.businessId, a.businessId))
    .orderBy(t.sites.name, t.lines.name);
  // Pending preloaded claims: equipment.businessId stays null until staff approval.
  const pending = await db
    .select({ e: t.equipment, site: t.sites.name, line: t.lines.name, family: t.products.modelFamily, img: t.products.imageKey })
    .from(t.warrantyRegistrations)
    .innerJoin(t.equipment, eq(t.equipment.id, t.warrantyRegistrations.equipmentId))
    .leftJoin(t.sites, eq(t.sites.id, t.equipment.siteId))
    .leftJoin(t.lines, eq(t.lines.id, t.equipment.lineId))
    .leftJoin(t.products, eq(t.products.id, t.equipment.productId))
    .where(and(eq(t.warrantyRegistrations.businessId, a.businessId), eq(t.warrantyRegistrations.status, "pending"), isNull(t.equipment.businessId), eq(t.equipment.status, "claim_pending")));
  const seen = new Set(owned.map((r) => r.e.id));
  const rows = [...owned, ...pending.filter((r) => !seen.has(r.e.id))];
  const consoles = await db.select().from(t.consolePrinters).where(eq(t.consolePrinters.businessId, a.businessId));
  return c.json(rows.map((r) => {
    const fw = r.family ? FIRMWARE[r.family] : undefined;
    const cp = consoles.find((x) => x.equipmentId === r.e.id);
    return {
      id: r.e.id, model: r.e.model, serial: r.e.serial, edcCode: r.e.edcCode, site: r.site, line: r.line, status: r.e.status,
      installDate: r.e.installDate, warrantyEndsOn: r.e.warrantyEndsOn, qrCode: r.e.qrCode, family: r.family,
      consolePrinterId: cp?.id ?? null, mac: cp?.mac ?? null, consoleStatus: cp?.lastStatus ?? null,
      firmware: r.e.firmwareRead, firmwareUpdate: fw && firmwareNewer(fw.version, r.e.firmwareRead) ? fw.version : null,
    };
  }));
});

printerRoutes.get("/printers/qr/:code", async (c) => {
  const a = c.get("actor");
  const [e] = await db.select().from(t.equipment).where(eq(t.equipment.qrCode, c.req.param("code")));
  if (!e) notFound("This QR code isn't linked to a printer yet. Register it from My Printers.");
  if (!a.businessId) return c.json({ action: "sign_in", model: e.model });
  if (e.businessId === a.businessId) return c.json({ action: "open", equipmentId: e.id });
  if (!e.businessId && e.status === "claim_pending") {
    const [mine] = await db.select({ id: t.warrantyRegistrations.id }).from(t.warrantyRegistrations).where(and(eq(t.warrantyRegistrations.equipmentId, e.id), eq(t.warrantyRegistrations.businessId, a.businessId), eq(t.warrantyRegistrations.status, "pending")));
    if (mine) return c.json({ action: "open", equipmentId: e.id, pendingClaim: true });
    return c.json({ action: "claim_pending" });
  }
  if (!e.businessId && e.status === "preloaded") return c.json({ action: "claim", equipmentId: e.id, model: e.model, serialHint: `…${e.serial.slice(-3)}` });
  return c.json({ action: "not_yours" });
});

/** Serial numbers are compared without spaces or dashes, upper case. */
const cleanSerial = (s: string) => s.replace(/[\s-]/g, "").toUpperCase();

const Identify = z.object({
  qrCode: z.string().optional(), serial: z.string().optional(), invoiceNo: z.string().optional(), model: z.string().optional(), productId: z.uuid().optional(),
  installDate: z.string().optional(),
});

/** Find the printer being registered (QR tag, or serial + optional invoice) without changing anything. */
async function identify(businessId: string, b: z.infer<typeof Identify>) {
  let e: typeof t.equipment.$inferSelect | undefined;
  if (b.qrCode) [e] = await db.select().from(t.equipment).where(eq(t.equipment.qrCode, b.qrCode));
  if (e && b.serial && cleanSerial(e.serial) !== cleanSerial(b.serial)) bad("That serial number doesn't match this printer's QR tag. Check the label and try again.");
  if (!e && b.serial) {
    [e] = await db
      .select()
      .from(t.equipment)
      .where(and(
        sql`upper(regexp_replace(${t.equipment.serial}, '[\\s-]', '', 'g')) = ${cleanSerial(b.serial)}`,
        or(
          and(isNull(t.equipment.businessId), inArray(t.equipment.status, ["preloaded", "claim_pending"])),
          eq(t.equipment.businessId, businessId),
          b.invoiceNo ? eq(t.equipment.invoiceNo, b.invoiceNo) : sql`false`,
        ),
      ));
  }
  const notYours = Boolean(e?.businessId && e.businessId !== businessId);
  let claimHeldByOther = false;
  if (e && !e.businessId && e.status === "claim_pending") {
    const [mine] = await db.select({ id: t.warrantyRegistrations.id }).from(t.warrantyRegistrations).where(and(eq(t.warrantyRegistrations.equipmentId, e.id), eq(t.warrantyRegistrations.businessId, businessId), eq(t.warrantyRegistrations.status, "pending")));
    claimHeldByOther = !mine;
  }
  const productId = b.productId ?? e?.productId ?? undefined;
  const product = productId ? (await db.select().from(t.products).where(eq(t.products.id, productId)))[0] : undefined;
  return { e, product, notYours, claimHeldByOther };
}

/** Has this printer (by serial) already had the one-off 12-month app extension? */
async function extensionUsed(serial: string | undefined, e?: typeof t.equipment.$inferSelect): Promise<boolean> {
  if (e?.appExtensionGivenAt) return true;
  if (!serial) return false;
  const [hit] = await db
    .select({ id: t.equipment.id })
    .from(t.equipment)
    .where(and(sql`upper(regexp_replace(${t.equipment.serial}, '[\\s-]', '', 'g')) = ${cleanSerial(serial)}`, sql`${t.equipment.appExtensionGivenAt} is not null`));
  return Boolean(hit);
}

async function outcomeFor(b: z.infer<typeof Identify>, found: Awaited<ReturnType<typeof identify>>): Promise<WarrantyOutcome> {
  const { e, product } = found;
  const family = warrantyFamily(product?.modelFamily, b.model ?? product?.name ?? e?.model);
  const installDate = b.installDate ? new Date(b.installDate) : e?.installDate ?? null;
  return warrantyFor({
    family,
    standardYears: product?.warrantyYears,
    startDate: e?.purchaseDate ?? installDate,
    asOf: new Date(),
    extensionAlreadyGiven: await extensionUsed(b.serial ?? e?.serial, e),
  });
}

/** Tells the app what warranty this printer will get before the customer submits (and whether a test print photo is needed). */
printerRoutes.post("/printers/warranty-preview", zValidator("json", Identify), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const b = c.req.valid("json");
  const found = await identify(a.businessId, b);
  if (found.notYours) return c.json({ kind: "not_yours", label: "This printer is registered to another business. Call us on 0402 028 140." });
  if (found.claimHeldByOther) return c.json({ kind: "not_yours", label: "This printer already has a claim waiting for approval. Call us on 0402 028 140." });
  const o = await outcomeFor(b, found);
  return c.json({ kind: o.kind, label: o.label, needsTestPrint: o.kind === "app_extension", endDate: "endDate" in o ? o.endDate : null, model: found.e?.model ?? found.product?.name ?? null });
});

/**
 * Register by QR, by serial + invoice number, or claim a pre-loaded printer (v3 decision 50).
 * The serial number is always typed in and a photo of the serial label is always uploaded.
 */
printerRoutes.post(
  "/printers/register",
  zValidator("json", Identify.extend({
    serial: z.string().min(3, "Type the serial number from the printer's label."),
    installDate: z.string(),
    siteId: z.uuid().optional(), lineId: z.uuid().optional(),
    serialPhotoKey: z.string({ error: "Add a photo of the serial number label." }),
    testPrintPhotoKey: z.string().optional(),
    photoKeys: z.array(z.string()).max(6).default([]),
  })),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    requireCan(a, "register_printer");
    const b = c.req.valid("json");
    for (const k of [b.serialPhotoKey, b.testPrintPhotoKey, ...b.photoKeys]) if (k && !ownsUploadKey(k, a.userId)) bad("Upload the photos again.");
    const found = await identify(a.businessId, b);
    if (found.notYours) bad("This printer is registered to another business. Call us on 0402 028 140.");
    if (found.claimHeldByOther) bad("This printer already has a claim waiting for approval. Call us on 0402 028 140.");
    let { e } = found;
    const { product } = found;
    const wasPreloaded = e?.status === "preloaded";
    if (!e) {
      if (!(b.model ?? product?.name)) bad("Scan the QR tag, or choose the model and enter the serial number.");
      [e] = await db.insert(t.equipment).values({ businessId: a.businessId, productId: product?.id, model: b.model ?? product!.name, serial: b.serial.trim(), invoiceNo: b.invoiceNo, status: "claim_pending", qrCode: token(9) }).returning();
    }
    const installDate = new Date(b.installDate);
    const outcome = await outcomeFor({ ...b, installDate: b.installDate }, { ...found, e });
    if (outcome.kind === "app_extension" && !b.testPrintPhotoKey) bad(APP_EXTENSION_WORDING.needsTestPrint, "needs_test_print");
    if (outcome.kind === "expired") bad(`${outcome.label} Call us on 0402 028 140 about a service plan or an upgrade.`, "extension_used");

    // Preloaded printers: do not bind businessId until staff approval (serial squat fix / decision E7).
    if (wasPreloaded) {
      const [locked] = await db
        .update(t.equipment)
        .set({ siteId: b.siteId, lineId: b.lineId, installDate, status: "claim_pending" })
        .where(and(eq(t.equipment.id, e!.id), eq(t.equipment.status, "preloaded"), isNull(t.equipment.businessId)))
        .returning();
      if (!locked) bad("This printer already has a claim waiting for approval. Call us on 0402 028 140.");
      e = locked;
    } else if (e!.businessId === a.businessId || e!.businessId == null) {
      await db.update(t.equipment).set({ businessId: a.businessId, siteId: b.siteId, lineId: b.lineId, installDate }).where(eq(t.equipment.id, e!.id));
    }
    // Auto-approve only a standard warranty on a printer we can match to our records (QR tag or invoice number).
    // The 12-month extension and anything unclear always go to staff — they check the serial photo and test print.
    // Preloaded claims always need staff approval before businessId is bound.
    const matched = Boolean(b.qrCode) || Boolean(e!.invoiceNo && b.invoiceNo && e!.invoiceNo === b.invoiceNo);
    const auto = outcome.kind === "standard" && matched && !wasPreloaded;
    const [reg] = await db
      .insert(t.warrantyRegistrations)
      .values({
        equipmentId: e!.id, businessId: a.businessId, registeredByUserId: a.userId, serialEntered: b.serial.trim(), serialPhotoKey: b.serialPhotoKey, testPrintPhotoKey: b.testPrintPhotoKey, photoKeys: b.photoKeys,
        kind: outcome.kind,
        warrantyYears: outcome.kind === "standard" ? outcome.years : 0,
        warrantyMonths: outcome.kind === "app_extension" ? outcome.months : 0,
        startDate: "startDate" in outcome ? outcome.startDate : null,
        endDate: "endDate" in outcome ? outcome.endDate : null,
        standardEndedOn: "standardEndedOn" in outcome ? outcome.standardEndedOn : null,
        status: auto ? "approved" : "pending",
        decidedAt: auto ? new Date() : null,
      })
      .returning();
    if (auto && outcome.kind === "standard") {
      await db.update(t.equipment).set({ businessId: a.businessId, status: "active", warrantyEndsOn: outcome.endDate }).where(eq(t.equipment.id, e!.id));
      await enqueue("documents", { kind: "warranty_certificate", registrationId: reg!.id });
    } else {
      const what = wasPreloaded ? "Preloaded printer claim to check" : outcome.kind === "app_extension" ? "12-month extension to check" : "Printer registration to check";
      await notify(await staffUserIds("approvals"), "N-REG", { business: a.businessName, model: e!.model, serial: e!.serial, what }, { fallback: { title: "{what}", text: "{business}: {model} {serial}", channels: "Push" } });
    }
    // Operators on that line are asked to read the Cartridge Care Guide.
    const ops = await db.select({ userId: t.members.userId }).from(t.members).where(and(eq(t.members.businessId, a.businessId), inArray(t.members.role, ["operator", "owner", "purchaser"]), isNull(t.members.careGuideAckAt)));
    await notify(ops.map((o) => o.userId), "N016", { printer: e!.model }, { link: "inkjetprint://support/care-guide" });
    return c.json({ equipmentId: e!.id, registration: reg!.status, warranty: { kind: outcome.kind, label: outcome.label }, warrantyNote: outcome.kind === "app_extension" ? APP_EXTENSION_WORDING.terms : WORDING.printerWarranty }, 201);
  },
);

printerRoutes.get("/printers/:id", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  let [e] = await db.select().from(t.equipment).where(and(eq(t.equipment.id, c.req.param("id")), eq(t.equipment.businessId, a.businessId)));
  if (!e) {
    const [pending] = await db
      .select({ e: t.equipment })
      .from(t.equipment)
      .innerJoin(t.warrantyRegistrations, eq(t.warrantyRegistrations.equipmentId, t.equipment.id))
      .where(and(eq(t.equipment.id, c.req.param("id")), isNull(t.equipment.businessId), eq(t.equipment.status, "claim_pending"), eq(t.warrantyRegistrations.businessId, a.businessId), eq(t.warrantyRegistrations.status, "pending")));
    e = pending?.e;
  }
  if (!e) notFound();
  const regs = await db.select().from(t.warrantyRegistrations).where(eq(t.warrantyRegistrations.equipmentId, e.id)).orderBy(desc(t.warrantyRegistrations.registeredAt));
  const tickets = await db.select({ id: t.supportTickets.id, ticketNo: t.supportTickets.ticketNo, status: t.supportTickets.status, problemType: t.supportTickets.problemType, createdAt: t.supportTickets.createdAt }).from(t.supportTickets).where(eq(t.supportTickets.equipmentId, e.id)).orderBy(desc(t.supportTickets.createdAt));
  const product = e.productId ? (await db.select().from(t.products).where(eq(t.products.id, e.productId)))[0] : undefined;
  const compatible = product ? await db.select({ id: t.products.id, name: t.products.name, compatibleWith: t.products.compatibleWith }).from(t.products).where(and(eq(t.products.kind, "consumable"), eq(t.products.active, true))) : [];
  const [cp] = await db.select().from(t.consolePrinters).where(eq(t.consolePrinters.equipmentId, e.id));
  return c.json({
    ...e,
    family: product?.modelFamily ?? null,
    warranty: regs[0] ? { status: regs[0].status, kind: regs[0].kind, years: regs[0].warrantyYears, months: regs[0].warrantyMonths, endDate: regs[0].endDate, extensionAvailable: !e.appExtensionGivenAt, certificateUrl: regs[0].certificateKey ? await signedGet(regs[0].certificateKey, { downloadName: `Warranty ${e.model} ${e.serial}.pdf` }) : null } : null,
    tickets,
    reorderOptions: compatible.filter((p) => fitsFamily(p.compatibleWith, product?.modelFamily ?? null)),
    console: cp ? { id: cp.id, mac: cp.mac, status: cp.lastStatus, lastCheckedAt: cp.lastCheckedAt } : null,
  });
});
