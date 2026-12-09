/**
 * v3 Printer Console — plan 09.3 and v3 09.5 / 09.7.
 *  - Saved printers by Wi-Fi MAC, shared by the whole business, on every device (phone, tablet, desktop).
 *  - Status reported by phones, the desktop app and Site Gateways; history kept 90 days.
 *  - Start / Stop is sent ONLY over the local network by the device; the server authorises and logs it.
 *    Nothing in the cloud can start or stop a printer (decision 44).
 *  - Site Gateway: the desktop app on an always-on site PC checks printers and reports, so managers
 *    can check status from anywhere.
 */
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { alarmText, can, firmwareNewer, normaliseMac, ssidForMac, webConsoleUrl, SOFT_AP_IP, type ConsolePrinter, type GatewaySummary, type PrinterSnapshot } from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { requireBusiness, requireCan, type AppEnv } from "../lib/context";
import { clientIp } from "../lib/security";
import { businessManagers, notify } from "../lib/notify";
import { audit, bad, decrypt, encrypt, notFound, sha256, token } from "../lib/util";
import { ingestSnapshots } from "../services/console";

export const consoleRoutes = new Hono<AppEnv>();

const LATEST_FW: Record<string, string> = { SPH: "01.003.00.077" };

const Snapshot = z.object({
  reachable: z.boolean(), checkedAt: z.string(), model: z.string().optional(), serial: z.string().optional(), firmware: z.string().optional(),
  ipAddress: z.string().optional(), inkAlarms: z.array(z.number().int()).optional(), inkPercent: z.array(z.number().int().nullable()).optional(),
  printingStations: z.number().int().optional(), printCount: z.number().int().optional(), totalCount: z.number().int().optional(),
  printables: z.number().int().optional(), lineSpeedMpm: z.number().optional(), currentMessageNo: z.number().int().nullable().optional(),
  source: z.enum(["phone", "tablet", "desktop", "gateway"]),
});

async function toDto(rows: (typeof t.consolePrinters.$inferSelect)[], businessId: string): Promise<ConsolePrinter[]> {
  const sites = await db.select().from(t.sites).where(eq(t.sites.businessId, businessId));
  const lines = await db.select().from(t.lines).where(eq(t.lines.businessId, businessId));
  return rows.map((p) => {
    const snap = p.lastSnapshot ?? null;
    const family = p.model?.toUpperCase().includes("SPH") ? "SPH" : null;
    return {
      id: p.id, equipmentId: p.equipmentId, name: p.name, model: p.model, serial: p.serial, mac: p.mac, connectionType: p.connectionType,
      ipAddress: p.connectionType === "printer_wifi" ? SOFT_AP_IP : p.ipAddress, siteId: p.siteId, siteName: sites.find((s) => s.id === p.siteId)?.name ?? null,
      line: lines.find((l) => l.id === p.lineId)?.name ?? null, firmware: p.firmware, status: p.lastStatus, alarmText: alarmText(snap),
      inkPercent: snap?.inkPercent ?? [], lastSnapshot: snap, lastCheckedAt: p.lastCheckedAt?.toISOString() ?? null, checkedBy: p.lastCheckedBy,
      gatewayId: p.gatewayId, firmwareUpdateAvailable: family && LATEST_FW[family] && firmwareNewer(LATEST_FW[family]!, p.firmware) ? LATEST_FW[family]! : null,
      // Flag only — never return the Soft AP password on the list endpoint (connectInfo decrypts when joining).
      hasWifiPassword: Boolean(p.wifiPasswordEnc),
    };
  });
}

/** Site / line / registered printer ids sent by a device must belong to the caller's business. */
async function assertOwnRefs(businessId: string, refs: { siteId?: string | null; lineId?: string | null; equipmentId?: string | null }) {
  if (refs.siteId) {
    const [s] = await db.select({ id: t.sites.id }).from(t.sites).where(and(eq(t.sites.id, refs.siteId), eq(t.sites.businessId, businessId)));
    if (!s) bad("That site isn't part of your business.");
  }
  if (refs.lineId) {
    const [l] = await db.select({ id: t.lines.id }).from(t.lines).where(and(eq(t.lines.id, refs.lineId), eq(t.lines.businessId, businessId)));
    if (!l) bad("That line isn't part of your business.");
  }
  if (refs.equipmentId) {
    const [e] = await db.select({ id: t.equipment.id }).from(t.equipment).where(and(eq(t.equipment.id, refs.equipmentId), eq(t.equipment.businessId, businessId)));
    if (!e) bad("That printer isn't registered to your business.");
  }
}

function gatewayDto(g: typeof t.gateways.$inferSelect, siteName: string | null, watched: number): GatewaySummary {
  const online = Boolean(g.lastSeenAt && Date.now() - g.lastSeenAt.getTime() < env.GATEWAY_OFFLINE_AFTER_SECONDS * 1000);
  return { id: g.id, name: g.name, siteName, online, lastSeenAt: g.lastSeenAt?.toISOString() ?? null, printersWatched: watched, appVersion: g.appVersion, pcName: g.pcName };
}

consoleRoutes.get("/console", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "console_view");
  const rows = await db.select().from(t.consolePrinters).where(eq(t.consolePrinters.businessId, a.businessId)).orderBy(desc(t.consolePrinters.favourite), t.consolePrinters.sortOrder, t.consolePrinters.name);
  const gws = await db.select({ g: t.gateways, site: t.sites.name }).from(t.gateways).leftJoin(t.sites, eq(t.sites.id, t.gateways.siteId)).where(eq(t.gateways.businessId, a.businessId));
  return c.json({
    printers: await toDto(rows, a.businessId),
    gateways: gws.map((x) => gatewayDto(x.g, x.site, rows.filter((r) => r.gatewayId === x.g.id).length)),
    canControl: can(a, "console_control"),
    canManage: a.role === "owner" || a.settings.canApproveRequests,
  });
});

const AddPrinter = z.object({
  name: z.string().min(1).max(60), mac: z.string(), connectionType: z.enum(["printer_wifi", "site_wifi", "ethernet"]).default("printer_wifi"),
  ipAddress: z.string().optional(), siteId: z.uuid().optional(), lineId: z.uuid().optional(), equipmentId: z.uuid().optional(),
  wifiPassword: z.string().max(64).optional(), model: z.string().optional(), serial: z.string().optional(),
});

consoleRoutes.post("/console/printers", zValidator("json", AddPrinter), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!(a.role === "owner" || a.settings.canApproveRequests)) bad("Ask your owner or manager to add printers.");
  const b = c.req.valid("json");
  const mac = normaliseMac(b.mac);
  if (!mac) bad("That isn't a valid Wi-Fi MAC address. It's 12 characters, for example 3C:33:32:00:17:2E — printed on the dongle label.");
  const exists = await db.select().from(t.consolePrinters).where(and(eq(t.consolePrinters.businessId, a.businessId), eq(t.consolePrinters.mac, mac)));
  if (exists.length) bad(`This MAC is already saved as "${exists[0]!.name}".`);
  await assertOwnRefs(a.businessId, b);
  const [p] = await db
    .insert(t.consolePrinters)
    .values({
      businessId: a.businessId, name: b.name, mac, connectionType: b.connectionType, ipAddress: b.connectionType === "printer_wifi" ? SOFT_AP_IP : b.ipAddress,
      siteId: b.siteId, lineId: b.lineId, equipmentId: b.equipmentId, model: b.model, serial: b.serial, createdByUserId: a.userId,
      wifiPasswordEnc: b.wifiPassword ? encrypt(b.wifiPassword) : null,
    })
    .returning();
  await audit(a.userId, "console_add", "console_printer", p!.id, null, { name: b.name, mac });
  const owners = (await db.select({ userId: t.members.userId }).from(t.members).where(and(eq(t.members.businessId, a.businessId), eq(t.members.role, "owner")))).map((o) => o.userId).filter((u) => u !== a.userId);
  await notify(owners, "N045", { user: a.name, printer: b.name, mac });
  return c.json((await toDto([p!], a.businessId))[0], 201);
});

consoleRoutes.patch("/console/printers/:id", zValidator("json", AddPrinter.partial().extend({ favourite: z.boolean().optional(), sortOrder: z.number().int().optional(), clearWifiPassword: z.boolean().optional() })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!(a.role === "owner" || a.settings.canApproveRequests)) bad("Ask your owner or manager to change printers.");
  const b = c.req.valid("json");
  const [p] = await db.select().from(t.consolePrinters).where(and(eq(t.consolePrinters.id, c.req.param("id")), eq(t.consolePrinters.businessId, a.businessId)));
  if (!p) notFound();
  await assertOwnRefs(a.businessId, b);
  const set: Partial<typeof t.consolePrinters.$inferInsert> = { updatedAt: new Date() };
  if (b.name) set.name = b.name;
  if (b.mac) {
    const mac = normaliseMac(b.mac) ?? bad("Invalid MAC address");
    const [clash] = await db.select({ id: t.consolePrinters.id, name: t.consolePrinters.name }).from(t.consolePrinters).where(and(eq(t.consolePrinters.businessId, a.businessId), eq(t.consolePrinters.mac, mac)));
    if (clash && clash.id !== p.id) bad(`This MAC is already saved as "${clash.name}".`);
    set.mac = mac;
  }
  if (b.connectionType) set.connectionType = b.connectionType;
  if (b.ipAddress !== undefined) set.ipAddress = b.ipAddress;
  if (b.siteId !== undefined) set.siteId = b.siteId;
  if (b.lineId !== undefined) set.lineId = b.lineId;
  if (b.equipmentId !== undefined) set.equipmentId = b.equipmentId;
  if (b.favourite !== undefined) set.favourite = b.favourite;
  if (b.sortOrder !== undefined) set.sortOrder = b.sortOrder;
  if (b.wifiPassword) set.wifiPasswordEnc = encrypt(b.wifiPassword);
  if (b.clearWifiPassword) set.wifiPasswordEnc = null;
  await db.update(t.consolePrinters).set(set).where(eq(t.consolePrinters.id, p.id));
  await audit(a.userId, "console_update", "console_printer", p.id, { name: p.name, mac: p.mac }, { ...b, wifiPassword: b.wifiPassword ? "•••" : undefined });
  return c.json({ ok: true });
});

consoleRoutes.delete("/console/printers/:id", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!(a.role === "owner" || a.settings.canApproveRequests)) bad("Ask your owner or manager to remove printers.");
  await db.delete(t.consolePrinters).where(and(eq(t.consolePrinters.id, c.req.param("id")), eq(t.consolePrinters.businessId, a.businessId)));
  await audit(a.userId, "console_remove", "console_printer", c.req.param("id"));
  return c.json({ ok: true });
});

/** What the device needs to reach a printer: its own Wi-Fi name (NEX-<MAC>), IP, Web Console URL, and password if set. */
consoleRoutes.get("/console/printers/:id/connect", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "console_view");
  const [p] = await db.select().from(t.consolePrinters).where(and(eq(t.consolePrinters.id, c.req.param("id")), eq(t.consolePrinters.businessId, a.businessId)));
  if (!p) notFound();
  return c.json({
    id: p.id, mac: p.mac, connectionType: p.connectionType, ssid: p.connectionType === "printer_wifi" ? ssidForMac(p.mac) : null,
    ipAddress: p.connectionType === "printer_wifi" ? SOFT_AP_IP : p.ipAddress, webConsoleUrl: webConsoleUrl(p),
    wifiPassword: p.wifiPasswordEnc ? decrypt(p.wifiPasswordEnc) : null,
  });
});

/** The device asks before it sends Start / Stop. Blocked attempts are logged too. */
consoleRoutes.post("/console/printers/:id/authorize", zValidator("json", z.object({ command: z.enum(["start", "stop", "set_ip"]) })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  const [p] = await db.select().from(t.consolePrinters).where(and(eq(t.consolePrinters.id, c.req.param("id")), eq(t.consolePrinters.businessId, a.businessId)));
  if (!p) notFound();
  const allowed = can(a, "console_control");
  if (!allowed) {
    await db.insert(t.printerCommands).values({ consolePrinterId: p.id, userId: a.userId, command: c.req.valid("json").command, device: "phone", result: "blocked", detail: "No Control printers permission", at: new Date() });
    return c.json({ allowed: false, reason: "Your owner hasn't turned on Control printers for you." }, 403);
  }
  return c.json({ allowed: true, ticket: token(12) });
});

consoleRoutes.post("/console/snapshots", zValidator("json", z.object({ items: z.array(z.object({ printerId: z.uuid().optional(), mac: z.string().optional(), snapshot: Snapshot })).max(200) })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "console_view");
  const updated = await ingestSnapshots(a.businessId, c.req.valid("json").items as { printerId?: string; mac?: string; snapshot: PrinterSnapshot }[]);
  return c.json({ updated });
});

/** Command log upload (devices log locally while on the printer's own Wi-Fi with no internet, then upload). */
consoleRoutes.post(
  "/console/commands",
  zValidator("json", z.object({ items: z.array(z.object({ printerId: z.uuid(), command: z.enum(["connect", "status", "start", "stop", "firmware_check", "set_ip", "open_web_console"]), messageNo: z.number().int().optional(), network: z.string().optional(), device: z.enum(["phone", "tablet", "desktop"]), result: z.enum(["ok", "error", "blocked"]), detail: z.string().max(500).optional(), at: z.iso.datetime({ offset: true }) })).max(500) })),
  async (c) => {
    const a = c.get("actor");
    requireBusiness(a);
    const items = c.req.valid("json").items;
    const mine = await db.select({ id: t.consolePrinters.id, name: t.consolePrinters.name }).from(t.consolePrinters).where(and(eq(t.consolePrinters.businessId, a.businessId), inArray(t.consolePrinters.id, items.map((i) => i.printerId))));
    const ids = new Set(mine.map((m) => m.id));
    const rows = items.filter((i) => ids.has(i.printerId)).map((i) => ({ consolePrinterId: i.printerId, userId: a.userId, command: i.command, messageNo: i.messageNo, network: i.network, device: i.device, result: i.result, detail: i.detail, at: new Date(i.at) }));
    if (rows.length) await db.insert(t.printerCommands).values(rows);
    const starts = rows.filter((r) => (r.command === "start" || r.command === "stop") && r.result === "ok");
    if (starts.length) {
      const owners = (await db.select({ userId: t.members.userId }).from(t.members).where(and(eq(t.members.businessId, a.businessId), eq(t.members.role, "owner")))).map((o) => o.userId);
      for (const s of starts) {
        await notify(owners.filter((o) => o !== a.userId), "N034", { user: a.name, action: s.command === "start" ? "started" : "stopped", printer: mine.find((m) => m.id === s.consolePrinterId)?.name, time: s.at.toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney" }), message: s.messageNo ? `Message ${s.messageNo}` : "", result: "OK" });
      }
    }
    return c.json({ saved: rows.length });
  },
);

consoleRoutes.get("/console/printers/:id/history", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  requireCan(a, "console_view");
  const requested = Number(c.req.query("days") ?? 7);
  const days = Number.isFinite(requested) ? Math.min(90, Math.max(1, Math.trunc(requested))) : 7;
  const [p] = await db.select().from(t.consolePrinters).where(and(eq(t.consolePrinters.id, c.req.param("id")), eq(t.consolePrinters.businessId, a.businessId)));
  if (!p) notFound();
  const since = new Date(Date.now() - days * 864e5);
  return c.json({
    status: await db.select().from(t.printerStatusHistory).where(and(eq(t.printerStatusHistory.consolePrinterId, p.id), gt(t.printerStatusHistory.at, since))).orderBy(t.printerStatusHistory.at),
    commands: await db.select({ cmd: t.printerCommands, by: t.user.name }).from(t.printerCommands).leftJoin(t.user, eq(t.user.id, t.printerCommands.userId)).where(eq(t.printerCommands.consolePrinterId, p.id)).orderBy(desc(t.printerCommands.at)).limit(200),
  });
});

// ---------------------------- Site Gateways (managed by owners and managers) ----------------------------

const GatewaySettings = z.object({ intervalSeconds: z.number().int().min(30).max(3600).default(60), cycleSoftAp: z.boolean().default(false), shiftHoursOnly: z.boolean().default(false), shiftStart: z.string().optional(), shiftEnd: z.string().optional() });

/** Called by the desktop app ("Use this PC as a Site Gateway"). Returns the gateway token ONCE — the desktop stores it in the OS keychain. */
consoleRoutes.post("/gateways", zValidator("json", z.object({ name: z.string().min(2), siteId: z.uuid().optional(), pcName: z.string().optional(), os: z.string().optional(), appVersion: z.string().optional(), settings: GatewaySettings.default({ intervalSeconds: 60, cycleSoftAp: false, shiftHoursOnly: false }) })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!(a.role === "owner" || a.settings.canApproveRequests)) bad("Only the owner or a manager can set up a Site Gateway.");
  const b = c.req.valid("json");
  const tk = `gw_${token(32)}`;
  await assertOwnRefs(a.businessId, { siteId: b.siteId });
  const [g] = await db.insert(t.gateways).values({ businessId: a.businessId, siteId: b.siteId, name: b.name, pcName: b.pcName, os: b.os, appVersion: b.appVersion, tokenHash: sha256(tk), settings: b.settings, createdByUserId: a.userId }).returning();
  await audit(a.userId, "gateway_create", "gateway", g!.id, null, { name: b.name, pcName: b.pcName });
  return c.json({ id: g!.id, token: tk }, 201);
});

consoleRoutes.patch("/gateways/:id", zValidator("json", z.object({ name: z.string().optional(), siteId: z.uuid().nullable().optional(), enabled: z.boolean().optional(), settings: GatewaySettings.partial().optional(), watchPrinterIds: z.array(z.uuid()).optional() })), async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!(a.role === "owner" || a.settings.canApproveRequests)) bad("Only the owner or a manager can change a Site Gateway.");
  const b = c.req.valid("json");
  const [g] = await db.select().from(t.gateways).where(and(eq(t.gateways.id, c.req.param("id")), eq(t.gateways.businessId, a.businessId)));
  if (!g) notFound();
  await assertOwnRefs(a.businessId, { siteId: b.siteId });
  await db.update(t.gateways).set({ name: b.name ?? g.name, siteId: b.siteId === undefined ? g.siteId : b.siteId, enabled: b.enabled ?? g.enabled, settings: { ...g.settings, ...(b.settings ?? {}) } }).where(eq(t.gateways.id, g.id));
  if (b.watchPrinterIds) {
    await db.update(t.consolePrinters).set({ gatewayId: null }).where(and(eq(t.consolePrinters.businessId, a.businessId), eq(t.consolePrinters.gatewayId, g.id)));
    if (b.watchPrinterIds.length) await db.update(t.consolePrinters).set({ gatewayId: g.id }).where(and(eq(t.consolePrinters.businessId, a.businessId), inArray(t.consolePrinters.id, b.watchPrinterIds)));
  }
  return c.json({ ok: true });
});

consoleRoutes.delete("/gateways/:id", async (c) => {
  const a = c.get("actor");
  requireBusiness(a);
  if (!(a.role === "owner" || a.settings.canApproveRequests)) bad("Only the owner or a manager can remove a Site Gateway.");
  await db.update(t.consolePrinters).set({ gatewayId: null }).where(and(eq(t.consolePrinters.businessId, a.businessId), eq(t.consolePrinters.gatewayId, c.req.param("id"))));
  await db.delete(t.gateways).where(and(eq(t.gateways.id, c.req.param("id")), eq(t.gateways.businessId, a.businessId)));
  return c.json({ ok: true });
});

// ---------------------------- Gateway-authenticated endpoints ------------------------------------------

export const gatewayAuth = createMiddleware<AppEnv>(async (c, next) => {
  const h = c.req.header("authorization") ?? "";
  const tk = h.startsWith("Gateway ") ? h.slice(8) : "";
  if (!tk) throw new HTTPException(401, { message: "Gateway token required" });
  const [g] = await db.select().from(t.gateways).where(eq(t.gateways.tokenHash, sha256(tk)));
  if (!g || !g.enabled) throw new HTTPException(401, { message: "This gateway has been removed or turned off." });
  c.set("gateway", g);
  return next();
});

export const gatewayRoutes = new Hono<AppEnv>();
gatewayRoutes.use("*", gatewayAuth);

gatewayRoutes.get("/config", async (c) => {
  const g = c.get("gateway")!;
  const printers = await db.select().from(t.consolePrinters).where(and(eq(t.consolePrinters.businessId, g.businessId), eq(t.consolePrinters.gatewayId, g.id)));
  return c.json({
    gatewayId: g.id, name: g.name, settings: g.settings, reportSeconds: env.GATEWAY_REPORT_SECONDS,
    printers: printers.map((p) => ({ id: p.id, name: p.name, mac: p.mac, connectionType: p.connectionType, ipAddress: p.connectionType === "printer_wifi" ? SOFT_AP_IP : p.ipAddress, ssid: p.connectionType === "printer_wifi" ? ssidForMac(p.mac) : null, wifiPassword: p.wifiPasswordEnc ? decrypt(p.wifiPasswordEnc) : null })),
  });
});

gatewayRoutes.post("/report", zValidator("json", z.object({ snapshots: z.array(z.object({ printerId: z.uuid(), snapshot: Snapshot })).max(200), heartbeat: z.object({ pcName: z.string().optional(), os: z.string().optional(), appVersion: z.string().optional() }) })), async (c) => {
  const g = c.get("gateway")!;
  const b = c.req.valid("json");
  const wasOffline = Boolean(g.offlineAlertSentAt);
  await db.update(t.gateways).set({ lastSeenAt: new Date(), lastIp: clientIp(c), pcName: b.heartbeat.pcName ?? g.pcName, os: b.heartbeat.os ?? g.os, appVersion: b.heartbeat.appVersion ?? g.appVersion, offlineAlertSentAt: null }).where(eq(t.gateways.id, g.id));
  if (wasOffline) await notify(await businessManagers(g.businessId), "N044", { gateway: g.name });
  const updated = await ingestSnapshots(g.businessId, b.snapshots as { printerId: string; snapshot: PrinterSnapshot }[], g.id);
  return c.json({ updated, nextReportSeconds: g.settings.intervalSeconds });
});
