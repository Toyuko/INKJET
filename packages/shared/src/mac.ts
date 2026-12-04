/**
 * Printer Console helpers — plan 09.3 and v3 section 09.5.
 * The SPH's own Wi-Fi (Soft AP) is named "NEX-" + the dongle's MAC, e.g. NEX-3C:33:32:00:17:2E,
 * and its Web Console is at http://192.168.83.1. On Ethernet the factory IP is 192.168.82.8.
 */

export const SOFT_AP_IP = "192.168.83.1";
export const ETHERNET_DEFAULT_IP = "192.168.82.8";
export const ANSER_TCP_PORT = 25001;
export const ANSER_UDP_PORT = 25002;
export const XONNECT_PORT = 25100;

export type ConnectionType = "printer_wifi" | "site_wifi" | "ethernet";

const HEX12 = /^[0-9A-F]{12}$/;

/** Accepts 3C:33:32:00:17:2E, 3c-33-32-00-17-2e, 3C33.3200.172E, 3C3332 00172E, NEX-3C:33:… Returns AA:BB:CC:DD:EE:FF or null. */
export function normaliseMac(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = input.trim().toUpperCase().replace(/^NEX[-_ ]?/, "");
  const hex = s.replace(/[^0-9A-F]/g, "");
  if (!HEX12.test(hex)) return null;
  if (hex === "000000000000" || hex === "FFFFFFFFFFFF") return null;
  return hex.match(/.{2}/g)!.join(":");
}

export function macEquals(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = normaliseMac(a);
  return x != null && x === normaliseMac(b);
}

/** The printer's own Wi-Fi network name for a dongle MAC. */
export function ssidForMac(mac: string): string {
  const m = normaliseMac(mac);
  if (!m) throw new Error(`Not a valid MAC address: ${mac}`);
  return `NEX-${m}`;
}

export function macFromSsid(ssid: string): string | null {
  return /^NEX-/i.test(ssid.trim()) ? normaliseMac(ssid) : null;
}

/** Pull the first MAC out of text read from a dongle label or a photo (OCR). */
export function extractMacFromText(text: string): string | null {
  const re = /(?:[0-9A-F]{2}[:\-.\s]?){5}[0-9A-F]{2}/gi;
  for (const m of text.match(re) ?? []) {
    const n = normaliseMac(m);
    if (n) return n;
  }
  return null;
}

export function isPrivateIpv4(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = p as [number, number, number, number];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

export interface ConsoleEntryAddress {
  mac: string;
  connectionType: ConnectionType;
  ipAddress?: string | null;
}

/** Where to open the Web Console for a saved printer. */
export function webConsoleUrl(e: ConsoleEntryAddress): string | null {
  if (e.connectionType === "printer_wifi") return `http://${SOFT_AP_IP}/`;
  if (e.ipAddress && isPrivateIpv4(e.ipAddress)) return `http://${e.ipAddress}/`;
  return null; // find it first (UDP scan / ARP) — see resolvePrinterIp in the apps
}

/** Pick the IP for a MAC from scan results and the OS ARP table (desktop). */
export function ipForMac(mac: string, candidates: { mac: string; ip: string }[]): string | null {
  const m = normaliseMac(mac);
  return candidates.find((c) => normaliseMac(c.mac) === m)?.ip ?? null;
}

/** Parse `arp -a` output on Windows ("192.168.1.20  3c-33-32-00-17-2e  dynamic") or macOS ("? (192.168.1.20) at 3c:33:32:0:17:2e on en0"). */
export function parseArpTable(text: string): { ip: string; mac: string }[] {
  const out: { ip: string; mac: string }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const ip = line.match(/(\d{1,3}(?:\.\d{1,3}){3})/)?.[1];
    const rawMac = line.match(/([0-9a-f]{1,2}[:-]){5}[0-9a-f]{1,2}/i)?.[0];
    if (!ip || !rawMac) continue;
    const padded = rawMac.split(/[:-]/).map((x) => x.padStart(2, "0")).join(":");
    const mac = normaliseMac(padded);
    if (mac) out.push({ ip, mac });
  }
  return out;
}
