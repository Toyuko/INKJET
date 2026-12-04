/**
 * Printer Console on the phone/tablet — v3 section 09.5.
 *  - Transport for @ijp/protocol over the native `printer-net` module.
 *  - connect(): join NEX-<MAC> (printer Wi-Fi) or use the site network, read status, keep a local log.
 *  - While the phone is on a printer's Wi-Fi it has no internet, so snapshots and the command log are
 *    queued on the device and uploaded when the phone is back online.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AnserClient, fromBase64, toBase64, type Transport } from "@ijp/protocol";
import { isPrivateIpv4, nexLinkFor, NEXLINK, SOFT_AP_IP, type ConsolePrinter, type PrinterSnapshot } from "@ijp/shared";
import { PrinterNet } from "../../modules/printer-net";
import { api } from "./api";

export const nativeTransport: Transport = {
  async udpBroadcast(payload, port, timeoutMs, address = "255.255.255.255") {
    const res = await PrinterNet.udpBroadcast(toBase64(payload), port, timeoutMs, address);
    return res.map((r) => ({ host: r.host, data: fromBase64(r.data) }));
  },
  async tcpRequest(host, port, payload, timeoutMs) {
    if (!isPrivateIpv4(host)) throw new Error("Printers are only reached on a private network address.");
    return fromBase64(await PrinterNet.tcpRequest(host, port, toBase64(payload), timeoutMs));
  },
};

export const anser = new AnserClient(nativeTransport, { source: "phone", timeoutMs: 4000 });

// ---------------------------- offline queue ----------------------------

const QUEUE_KEY = "ijp.console.queue.v1";
type Queued =
  | { kind: "snapshot"; printerId: string; snapshot: PrinterSnapshot }
  | { kind: "command"; printerId: string; command: string; messageNo?: number; network?: string; result: "ok" | "error" | "blocked"; detail?: string; at: string };

async function readQueue(): Promise<Queued[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(QUEUE_KEY)) ?? "[]") as Queued[];
  } catch {
    return [];
  }
}
async function push(item: Queued) {
  const q = await readQueue();
  q.push(item);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-500)));
}

/** Upload everything waiting. Safe to call any time; silently keeps the queue if still offline. */
export async function flushConsoleQueue(device: "phone" | "tablet" = "phone"): Promise<number> {
  const q = await readQueue();
  if (!q.length) return 0;
  try {
    const snaps = q.filter((x): x is Extract<Queued, { kind: "snapshot" }> => x.kind === "snapshot");
    const cmds = q.filter((x): x is Extract<Queued, { kind: "command" }> => x.kind === "command");
    if (snaps.length) await api.console.snapshots(snaps.map((s) => ({ printerId: s.printerId, snapshot: s.snapshot })));
    if (cmds.length) await api.console.commands(cmds.map((c) => ({ printerId: c.printerId, command: c.command, messageNo: c.messageNo, network: c.network, device, result: c.result, detail: c.detail, at: c.at })));
    await AsyncStorage.removeItem(QUEUE_KEY);
    return q.length;
  } catch {
    return 0;
  }
}

// ---------------------------- connect / check / control ----------------------------

export interface Connection {
  printer: ConsolePrinter;
  host: string;
  ssid: string | null;
  webConsoleUrl: string;
}

/** Join the printer's network if needed and return where to reach it. Soft AP password is optional (open Soft AP is common). */
export async function connect(p: ConsolePrinter): Promise<Connection> {
  const info = await api.console.connectInfo(p.id); // needs internet — fetched before leaving the site Wi-Fi
  let host = info.ipAddress ?? SOFT_AP_IP;
  if (p.connectionType === "printer_wifi" && info.ssid) {
    const current = await PrinterNet.currentSsid();
    if (current !== info.ssid) {
      try {
        // Null/empty password = open Soft AP — no Soft AP password required for status.
        await PrinterNet.joinWifi(info.ssid, info.wifiPassword);
      } catch (e) {
        const hint = info.wifiPassword
          ? "Check the printer is on and the Wi-Fi dongle is fully inserted."
          : "If this Soft AP has a password, ask your owner to save it on the printer. Prefer Site Wi-Fi / Ethernet for status without a Soft AP password.";
        throw new Error(`${(e as Error).message} ${hint}`);
      }
    }
    host = SOFT_AP_IP;
  } else if (!info.ipAddress) {
    // Site Wi-Fi / Ethernet without a saved IP: find it by MAC with the UDP scan (no Soft AP password).
    const found = await anser.scan();
    const hit = found.find((f) => f.mac === p.mac);
    if (!hit) throw new Error("Couldn't find this printer on the network. Check it's on and connected, or ask your IT to reserve its IP for its MAC.");
    host = hit.ip;
    void api.console.update(p.id, { ipAddress: hit.ip }).catch(() => undefined);
  }
  await push({ kind: "command", printerId: p.id, command: "connect", network: info.ssid ?? "site", result: "ok", at: new Date().toISOString() });
  return { printer: p, host, ssid: info.ssid, webConsoleUrl: `http://${host}/` };
}

export async function check(conn: Connection): Promise<PrinterSnapshot> {
  const snap = await anser.snapshot(conn.host);
  await push({ kind: "snapshot", printerId: conn.printer.id, snapshot: snap });
  return snap;
}

/** Start/stop printing. The server authorises first (needs internet), then the command goes over the local network only. */
export async function authoriseControl(p: ConsolePrinter, action: "start" | "stop") {
  const r = await api.console.authorize(p.id, action);
  if (!r.allowed) throw new Error(r.reason ?? "Not allowed");
}

export async function setPrinting(conn: Connection, action: "start" | "stop", messageNo: number) {
  try {
    await anser.setPrinting(conn.host, action, messageNo);
    await push({ kind: "command", printerId: conn.printer.id, command: action, messageNo, network: conn.ssid ?? "site", result: "ok", at: new Date().toISOString() });
  } catch (e) {
    await push({ kind: "command", printerId: conn.printer.id, command: action, messageNo, network: conn.ssid ?? "site", result: "error", detail: (e as Error).message, at: new Date().toISOString() });
    throw e;
  }
}

export async function disconnect(conn: Connection | null) {
  await PrinterNet.leaveWifi(conn?.ssid);
  await flushConsoleQueue();
}

/** Set-up A: join each printer in turn, read it, then rejoin the site Wi-Fi. A few seconds per printer. */
export async function checkAll(printers: ConsolePrinter[], onProgress: (id: string, snap: PrinterSnapshot | Error) => void) {
  for (const p of printers) {
    try {
      const c = await connect(p);
      onProgress(p.id, await check(c));
      if (c.ssid) await PrinterNet.leaveWifi(c.ssid);
    } catch (e) {
      onProgress(p.id, e as Error);
      await push({ kind: "snapshot", printerId: p.id, snapshot: { reachable: false, checkedAt: new Date().toISOString(), source: "phone" } });
    }
  }
  await PrinterNet.leaveWifi();
  await flushConsoleQueue();
}

// ---------------------------- NexLink on this device ----------------------------

export async function nexLinkStatus() {
  if (!PrinterNet.available) return { decision: nexLinkFor({ platform: "web" }), installedV2: false, installedV1: false, device: null };
  const d = await PrinterNet.deviceInfo();
  return {
    device: d,
    decision: nexLinkFor({ platform: d.platform, sdkInt: d.sdkInt, abis: d.abis }),
    installedV2: PrinterNet.isPackageInstalled(NEXLINK.v2.packageName),
    installedV1: PrinterNet.isPackageInstalled(NEXLINK.v1.packageName),
  };
}

export const openNexLink = async () => (await PrinterNet.launchPackage(NEXLINK.v2.packageName)) || PrinterNet.launchPackage(NEXLINK.v1.packageName);
