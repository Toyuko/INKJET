/**
 * NexLink (Android), Xonnect and Net Commander (Windows) — plan 09.4 and v3 09.6.
 * The device is checked first; the server checks again before signing a link, so a forwarded link
 * can't skip the check. Files are hosted only with ANSER's written OK (decision 41).
 */
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { checkXonnectPc, nexLinkFor, NET_COMMANDER, NEXLINK, XONNECT, WORDING } from "@ijp/shared";
import { db, t } from "../db";
import { requireApproved, type AppEnv, type Caller } from "../lib/context";
import { notify, staffUserIds } from "../lib/notify";
import { signedGet } from "../lib/storage";
import { bad } from "../lib/util";
import { enqueue } from "../lib/queue";

export const softwareRoutes = new Hono<AppEnv>();

async function ownsFamily(a: Caller, families: string[]): Promise<boolean> {
  if (a.role === "agent" || a.role === "distributor") return true;
  const rows = await db.select({ f: t.products.modelFamily }).from(t.equipment).innerJoin(t.products, eq(t.products.id, t.equipment.productId)).where(and(eq(t.equipment.businessId, a.businessId!), inArray(t.equipment.status, ["active", "claim_pending", "on_trial"])));
  return rows.some((r) => r.f && families.includes(r.f));
}

softwareRoutes.post("/software/nexlink", zValidator("json", z.object({ platform: z.enum(["android", "ios", "windows", "macos", "linux", "web"]), sdkInt: z.number().int().optional(), abis: z.array(z.string()).optional() })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  const d = c.req.valid("json");
  const decision = nexLinkFor(d);
  const passed = decision.offer !== "none";
  await db.insert(t.softwareDownloadChecks).values({ userId: a.userId, software: "nexlink", fileName: passed ? decision.file : null, deviceOs: d.platform, sdkInt: d.sdkInt, abis: d.abis, passed, reason: passed ? null : decision.reason });
  if (!passed) return c.json({ decision });
  if (!(await ownsFamily(a, ["SPH", "X1", "X1_LITE", "A1"]))) return c.json({ decision, locked: "Register an ANSER SPH, X1, X1 Lite or A1 printer to download NexLink." });
  const key = `${NEXLINK.folder}/${decision.file}`;
  const url = await signedGet(key, { seconds: 900, downloadName: decision.file });
  await notify(await staffUserIds("support"), "N-DL", { business: a.businessName, file: decision.file }, { fallback: { title: "Software download", text: "{business} downloaded {file}.", channels: "In-app" } });
  return c.json({
    decision, url, packageName: decision.packageName,
    installSteps: [
      "Tap the file when it finishes downloading.",
      "If Android asks, allow Install unknown apps for the app you opened it with (Files, Chrome or Drive).",
      "Tap Install, then Open.",
      "NexLink V2 installs next to the old V1. Once V2 works with your printer you can uninstall the old NexLink.",
    ],
  });
});

const PcSpecs = z.object({
  os: z.enum(["windows", "macos", "linux", "android", "ios"]), osVersion: z.string().optional(), is64Bit: z.boolean(),
  deviceType: z.enum(["desktop", "laptop", "windows_tablet", "phone", "android_tablet", "ipad"]).optional(),
  cpuName: z.string().optional(), logicalCpus: z.number().int().optional(), ramGb: z.number(), freeDiskGb: z.number(),
});

/**
 * Xonnect check. From the desktop app the specs are read automatically (checkedBy "desktop_auto");
 * from a phone the customer answers the questionnaire. Link only when the PC passes.
 */
softwareRoutes.post("/software/xonnect/check", zValidator("json", z.object({ specs: PcSpecs, printers: z.number().int().min(1).max(500), edition: z.enum(["lite", "plus", "pro"]), years: z.number().int().min(1).max(5).default(5), checkedBy: z.enum(["desktop_auto", "questionnaire"]), siteId: z.uuid().optional(), pcAddress: z.string().optional(), email: z.boolean().default(false) })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  const b = c.req.valid("json");
  const check = checkXonnectPc(b.specs, b.printers, b.edition, b.years);
  await db.insert(t.softwareDownloadChecks).values({ userId: a.userId, software: "xonnect", fileName: check.passed ? XONNECT.file : null, deviceOs: b.specs.os, osVersion: b.specs.osVersion, specs: b.specs, passed: check.passed, reason: check.problems.join(" ") || null });
  await db.insert(t.xonnectSites).values({ businessId: a.businessId, siteId: b.siteId, pcAddress: b.pcAddress, edition: b.edition, printers: b.printers, pcCheck: { ...b.specs, ...check }, passed: check.passed, checkedBy: b.checkedBy, addedByUserId: a.userId });
  if (!check.passed) return c.json({ check, offer: "We can quote a suitable Windows PC or high-spec Windows tablet — tap Request a quote." });
  if (!(await ownsFamily(a, ["SPH", "X1", "X1_LITE", "A1"]))) return c.json({ check, locked: "Register an ANSER NexGen printer (SPH, X1, X1 Lite or A1) to download Xonnect." });
  const url = await signedGet(`${XONNECT.folder}/${XONNECT.file}`, { seconds: 60 * 60 * 24, downloadName: XONNECT.file });
  const manual = await signedGet("05 Downloads - Customers and Agents/06 Manuals and Installation Guides/ANSER Xonnect/ANSER Xonnect Installation Manual V1.0.pdf", { seconds: 60 * 60 * 24 });
  if (b.email && a.email) await enqueue("email", { to: a.email, subject: "Your Xonnect download", text: `This PC passed the Xonnect check.\n\nDownload (767 MB, valid 24 hours): ${url}\nInstall manual: ${manual}\n\nSite IT must allow the Xonnect service through the Windows firewall on TCP port 25100.\nLicence keys come from ANSER — keep yours safe. We never store it in the app.` });
  return c.json({ check, url, manualUrl: manual, sizeMb: XONNECT.sizeMb, sha: "1d30effe", defaultInstallDir: XONNECT.defaultInstallDir, port: XONNECT.port });
});

softwareRoutes.post("/software/net-commander", zValidator("json", z.object({ platform: z.enum(["android", "ios", "windows", "macos", "linux", "web"]) })), async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  if (c.req.valid("json").platform !== "windows") return c.json({ ok: false, message: "Net Commander runs on Windows PCs. Open the INKJETPRINT desktop app on the PC connected to your U2 PRO-S." });
  if (!(await ownsFamily(a, ["U2_PROS"]))) bad("Register an ANSER U2 PRO-S to download Net Commander.");
  return c.json({ ok: true, url: await signedGet(`${NET_COMMANDER.folder}/${NET_COMMANDER.file}`, { seconds: 3600, downloadName: NET_COMMANDER.file }), guide: "Net Commander User Guide.pdf" });
});

/** Firmware for my printers (owners of that model only), update guide first, download logged and staff alerted. */
softwareRoutes.get("/software/firmware", async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  const fw = [
    { family: "SPH", label: "ANSER SPH firmware 01.003.00.077 (23 Apr 2026)", key: "05 Downloads - Customers and Agents/07 Firmware and Software - registered owners/ANSER SPH Firmware v01.003.00.077 (2026-04-23)/SPHv01.003.00.077#1e90eb29_20260423.bin", guide: "ANSER SPH Firmware Update Guide (NexLink App)" },
    { family: "U2_PROS", label: "ANSER U2 PRO-S firmware 00.01.030.0002", key: "05 Downloads - Customers and Agents/07 Firmware and Software - registered owners/ANSER U2 PRO-S Firmware 00.01.030.0002/u2pros01-00.01.030.0002-all.ans", guide: "U2 PRO-S Firmware Upgrade Instructions" },
  ];
  const out = [];
  for (const f of fw) {
    const owns = await ownsFamily(a, [f.family]);
    out.push({ ...f, key: undefined, locked: !owns, caution: WORDING.firmwareCaution });
  }
  return c.json(out);
});

softwareRoutes.post("/software/firmware/:family/link", async (c) => {
  const a = c.get("actor");
  requireApproved(a);
  const fam = c.req.param("family");
  if (!(await ownsFamily(a, [fam]))) bad("Firmware is for registered owners of that model.");
  const key = fam === "SPH"
    ? "05 Downloads - Customers and Agents/07 Firmware and Software - registered owners/ANSER SPH Firmware v01.003.00.077 (2026-04-23)/SPHv01.003.00.077#1e90eb29_20260423.bin"
    : "05 Downloads - Customers and Agents/07 Firmware and Software - registered owners/ANSER U2 PRO-S Firmware 00.01.030.0002/u2pros01-00.01.030.0002-all.ans";
  await notify(await staffUserIds("support"), "N-FW", { business: a.businessName, family: fam }, { fallback: { title: "Firmware download", text: "{business} downloaded {family} firmware.", channels: "Push" } });
  return c.json({ url: await signedGet(key, { seconds: 900, downloadName: key.split("/").pop() }) });
});
