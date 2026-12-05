/** Warranty certificate jobs — shared by BullMQ and the Cloudflare documents queue. */
import { eq } from "drizzle-orm";
import { db, t } from "../db";
import type { Jobs } from "../lib/jobs";
import { businessManagers, notify } from "../lib/notify";
import { putObject, warrantyCertificate } from "../services/documents";

export async function processDocumentJob(d: Jobs["documents"]): Promise<void> {
  if (d.kind !== "warranty_certificate") return;
  const [r] = await db.select().from(t.warrantyRegistrations).where(eq(t.warrantyRegistrations.id, d.registrationId));
  if (!r || r.status !== "approved" || !r.endDate) return;
  const [e] = await db.select().from(t.equipment).where(eq(t.equipment.id, r.equipmentId));
  if (!e?.businessId) return;
  const [biz] = await db.select().from(t.businesses).where(eq(t.businesses.id, e.businessId));
  if (!biz) return;
  const [site] = e.siteId ? await db.select().from(t.sites).where(eq(t.sites.id, e.siteId)) : [];
  const kind = r.kind === "app_extension" ? "app_extension" : "standard";
  const pdf = await warrantyCertificate({
    business: biz.name,
    model: e.model,
    serial: e.serial,
    installDate: e.installDate ?? r.registeredAt,
    startDate: r.startDate ?? e.installDate ?? r.registeredAt,
    endDate: r.endDate,
    years: r.warrantyYears,
    months: r.warrantyMonths,
    kind,
    standardEndedOn: r.standardEndedOn,
    site: site?.name,
    registrationId: r.id,
  });
  const key = `warranty/${biz.id}/${e.serial}.pdf`;
  await putObject(key, pdf, "application/pdf");
  await db.update(t.warrantyRegistrations).set({ certificateKey: key }).where(eq(t.warrantyRegistrations.id, r.id));
  const ends = r.endDate.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "Australia/Sydney" });
  await notify(await businessManagers(biz.id), kind === "app_extension" ? "N047" : "N015", { model: e.model, serial: e.serial, date: ends }, { link: `inkjetprint://printers/${e.id}` });
}
