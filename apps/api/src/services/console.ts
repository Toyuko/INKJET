/**
 * Printer Console status ingest (phones, tablets, the desktop app and Site Gateways all report here).
 * Side effects: status history, firmware/serial checks, alarm push to managers, automatic "Running low" request.
 */
import { and, eq, inArray } from "drizzle-orm";
import { alarmText, deriveStatus, macEquals, normaliseMac, shouldRaiseRunningLow, type PrinterSnapshot } from "@ijp/shared";
import { db, t } from "../db";
import { businessManagers, notify } from "../lib/notify";

export async function ingestSnapshots(businessId: string, items: { printerId?: string; mac?: string; snapshot: PrinterSnapshot }[], gatewayId?: string) {
  const printers = await db.select().from(t.consolePrinters).where(eq(t.consolePrinters.businessId, businessId));
  const updated: string[] = [];
  for (const it of items) {
    const p = printers.find((x) => (it.printerId && x.id === it.printerId) || (it.mac && macEquals(x.mac, it.mac)));
    if (!p) continue;
    const s = it.snapshot;
    const status = deriveStatus(s);
    // Only accept newer data (a phone that was offline may upload late).
    if (p.lastCheckedAt && new Date(s.checkedAt) < p.lastCheckedAt) continue;
    const serialMismatch = Boolean(s.reachable && s.serial && p.serial && s.serial !== p.serial);
    await db
      .update(t.consolePrinters)
      .set({
        lastSnapshot: s,
        lastStatus: status,
        lastCheckedAt: new Date(s.checkedAt),
        lastCheckedBy: s.source,
        model: s.model ?? p.model,
        serial: p.serial ?? s.serial ?? null,
        firmware: s.firmware ?? p.firmware,
        ipAddress: p.connectionType === "printer_wifi" ? p.ipAddress : s.ipAddress ?? p.ipAddress,
        serialMismatch,
        gatewayId: gatewayId ?? p.gatewayId,
        updatedAt: new Date(),
      })
      .where(eq(t.consolePrinters.id, p.id));
    await db.insert(t.printerStatusHistory).values({
      consolePrinterId: p.id,
      at: new Date(s.checkedAt),
      status,
      inkAlarms: s.inkAlarms ?? null,
      inkPercent: (s.inkPercent ?? []).map((x) => x ?? -1),
      printCount: s.printCount ?? null,
      totalCount: s.totalCount ?? null,
      source: s.source,
    });
    if (p.equipmentId && s.firmware) await db.update(t.equipment).set({ firmwareRead: s.firmware }).where(eq(t.equipment.id, p.equipmentId));
    await sideEffects(businessId, p, p.lastSnapshot ?? null, s, serialMismatch);
    updated.push(p.id);
  }
  return updated;
}

async function sideEffects(businessId: string, p: typeof t.consolePrinters.$inferSelect, prev: PrinterSnapshot | null, next: PrinterSnapshot, serialMismatch: boolean) {
  const managers = await businessManagers(businessId);
  const prevStatus = deriveStatus(prev);
  const nextStatus = deriveStatus(next);
  if (nextStatus === "alarm" && prevStatus !== "alarm") {
    const [ln] = p.lineId ? await db.select({ name: t.lines.name }).from(t.lines).where(eq(t.lines.id, p.lineId)) : [];
    await notify(managers, "N033", { printer: p.name, alarm: alarmText(next) ?? "Alarm", time: new Date(next.checkedAt).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit", timeZone: "Australia/Sydney" }), line: ln?.name ?? "the line" }, {
      link: `inkjetprint://console/${p.id}`,
    });
  }
  if (serialMismatch && !p.serialMismatch) {
    const owners = await db.select({ userId: t.members.userId }).from(t.members).where(and(eq(t.members.businessId, businessId), eq(t.members.role, "owner")));
    await notify(owners.map((o) => o.userId), "N042", { printer: p.name });
  }
  if (shouldRaiseRunningLow(prev, next)) {
    const [biz] = await db.select({ auto: t.businesses.autoRunningLow }).from(t.businesses).where(eq(t.businesses.id, businessId));
    if (biz?.auto) {
      const open = await db.select({ id: t.teamRequests.id }).from(t.teamRequests).where(and(eq(t.teamRequests.consolePrinterId, p.id), eq(t.teamRequests.type, "ink"), inArray(t.teamRequests.status, ["open", "approved", "sent", "quoted"])));
      if (!open.length) {
        const [allTeam] = await db.select().from(t.teamGroups).where(and(eq(t.teamGroups.businessId, businessId), eq(t.teamGroups.isAllTeam, true)));
        await db.insert(t.teamRequests).values({
          businessId,
          groupId: allTeam?.id,
          type: "ink",
          title: `Running low — ${p.name}`,
          consolePrinterId: p.id,
          equipmentId: p.equipmentId,
          description: `${alarmText(next)} reported by the ${next.source === "gateway" ? "Site Gateway" : "Printer Console"}.`,
          raisedAutomatically: true,
        });
        await notify(managers, "N012", { name: "Printer Console", printer: p.name, line: "the line", qty: 1, cartridge: "cartridge" }, { link: "inkjetprint://team" });
      }
    }
  }
}

export function normaliseOrThrow(mac: string): string {
  const m = normaliseMac(mac);
  if (!m) throw new Error("That isn't a valid Wi-Fi MAC address. It's 12 characters, for example 3C:33:32:00:17:2E.");
  return m;
}
