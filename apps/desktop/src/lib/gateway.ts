/**
 * Site Gateway (v3 09.6). This PC checks the business's printers on a timer and reports status to the API,
 * so the owner can see them from anywhere. Status only — the gateway never starts or stops a printer.
 *
 * Hard rule (Agent 05): this module must only call AnserClient.snapshot + gateway config/report.
 * Never import or call setPrinting / 46h. Nothing in the cloud starts or stops a printer.
 * Never store Xonnect / Net Commander licence keys.
 *
 * Network set-ups:
 *  - Site Wi-Fi / Ethernet printers: reached directly by IP (found by MAC if the IP moved) — no Soft AP password.
 *  - Printer Wi-Fi (NEX-<MAC>) printers: only when "Visit printer Wi-Fi" is on. The PC's Wi-Fi joins each printer
 *    in turn (open Soft AP or stored password) and goes back to the site network. Best with the PC wired to the
 *    site by Ethernet so internet stays up.
 */
import { createGatewayClient } from "@ijp/api-client";
import { deriveStatus, SOFT_AP_IP, STATUS_LABEL, type PrinterSnapshot } from "@ijp/shared";
import { API_URL, APP_VERSION } from "./api";
import { native, onGatewayTick, type SysInfo } from "./tauri";
import { findIpForMac, gatewayAnser } from "./transport";

const GW_TOKEN = "gateway-token";
const GW_ID = "gateway-id";

export interface GatewayLogLine {
  at: string;
  text: string;
  level: "info" | "warn" | "error";
}

type Listener = (state: GatewayState) => void;

export interface GatewayState {
  enabled: boolean;
  running: boolean;
  gatewayId: string | null;
  name: string | null;
  lastRunAt: string | null;
  lastReportOk: boolean | null;
  printers: { id: string; name: string; status: string; at: string }[];
  log: GatewayLogLine[];
}

const state: GatewayState = { enabled: false, running: false, gatewayId: null, name: null, lastRunAt: null, lastReportOk: null, printers: [], log: [] };
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l({ ...state, printers: [...state.printers], log: [...state.log] }));
export const subscribe = (l: Listener) => {
  listeners.add(l);
  l(state);
  return () => void listeners.delete(l);
};

function log(text: string, level: GatewayLogLine["level"] = "info") {
  state.log = [{ at: new Date().toISOString(), text, level }, ...state.log].slice(0, 200);
  emit();
}

function inShift(s: { shiftHoursOnly: boolean; shiftStart?: string; shiftEnd?: string }): boolean {
  if (!s.shiftHoursOnly || !s.shiftStart || !s.shiftEnd) return true;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = s.shiftStart.split(":").map(Number);
  const [eh, em] = s.shiftEnd.split(":").map(Number);
  const a = sh! * 60 + sm!;
  const b = eh! * 60 + em!;
  return a <= b ? mins >= a && mins < b : mins >= a || mins < b; // night shift wraps midnight
}

let sys: SysInfo | null = null;

/** One gateway cycle: config → check each printer → report. */
export async function runOnce(): Promise<void> {
  if (state.running) return;
  const token = await native.secretGet(GW_TOKEN);
  if (!token) return;
  state.running = true;
  emit();
  const gw = createGatewayClient(API_URL, token);
  try {
    const cfg = await gw.config();
    state.gatewayId = cfg.gatewayId;
    state.name = cfg.name;
    if (!inShift(cfg.settings)) {
      log("Outside shift hours — skipped.");
      return;
    }
    const homeSsid = await native.wifiCurrent().catch(() => null);
    const results: { printerId: string; snapshot: PrinterSnapshot }[] = [];
    for (const p of cfg.printers) {
      let snap: PrinterSnapshot;
      try {
        if (p.connectionType === "printer_wifi") {
          if (!cfg.settings.cycleSoftAp || !p.ssid) {
            continue; // phone/tablet checks this one
          }
          await native.wifiJoin(p.ssid, p.wifiPassword);
          snap = await gatewayAnser.snapshot(SOFT_AP_IP);
        } else {
          let ip = p.ipAddress;
          if (!ip || !(await native.portOpen(ip, 25001, 900))) ip = await findIpForMac(p.mac);
          snap = ip ? await gatewayAnser.snapshot(ip) : { reachable: false, checkedAt: new Date().toISOString(), source: "gateway" };
        }
      } catch (e) {
        log(`${p.name}: ${(e as Error).message}`, "warn");
        snap = { reachable: false, checkedAt: new Date().toISOString(), source: "gateway" };
      }
      results.push({ printerId: p.id, snapshot: snap });
      const label = STATUS_LABEL[deriveStatus(snap)];
      const i = state.printers.findIndex((x) => x.id === p.id);
      const row = { id: p.id, name: p.name, status: label, at: snap.checkedAt };
      if (i >= 0) state.printers[i] = row;
      else state.printers.push(row);
      emit();
    }
    if (cfg.settings.cycleSoftAp && homeSsid) await native.wifiRestore(homeSsid).catch(() => undefined);
    sys ??= await native.systemInfo().catch(() => null);
    const r = await gw.report(results, { pcName: sys?.hostName, os: sys?.longOsVersion, appVersion: APP_VERSION });
    state.lastReportOk = true;
    log(`Checked ${results.length} printer${results.length === 1 ? "" : "s"}, reported ${r.updated.length}.`);
  } catch (e) {
    state.lastReportOk = false;
    log(`Report failed: ${(e as Error).message}. Will try again next cycle.`, "error");
  } finally {
    state.running = false;
    state.lastRunAt = new Date().toISOString();
    emit();
  }
}

let unlisten: (() => void) | null = null;

export async function startGateway(intervalSeconds = 60) {
  if (!unlisten) unlisten = await onGatewayTick(() => void runOnce());
  await native.gatewayStart(intervalSeconds);
  state.enabled = true;
  log(`Site Gateway on — checking every ${intervalSeconds} seconds.`);
}

export async function stopGateway() {
  await native.gatewayStop();
  unlisten?.();
  unlisten = null;
  state.enabled = false;
  log("Site Gateway off.");
}

/** Save the token from POST /v1/gateways (shown once) in the keychain. */
export async function saveGatewayToken(id: string, token: string) {
  await native.secretSet(GW_TOKEN, token);
  await native.secretSet(GW_ID, id);
  state.gatewayId = id;
  emit();
}

export async function forgetGateway() {
  await stopGateway().catch(() => undefined);
  await native.secretDelete(GW_TOKEN);
  await native.secretDelete(GW_ID);
  state.gatewayId = null;
  state.name = null;
  state.printers = [];
  emit();
}

export async function gatewayIdOnThisPc(): Promise<string | null> {
  return native.secretGet(GW_ID).catch(() => null);
}
