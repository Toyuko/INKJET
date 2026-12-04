/** @ijp/protocol Transport over the Rust socket commands, plus "find this MAC on the network". */
import { AnserClient, fromBase64, toBase64, type ScanResult, type Transport } from "@ijp/protocol";
import { isPrivateIpv4, macEquals, parseArpTable } from "@ijp/shared";
import { native } from "./tauri";

export const desktopTransport: Transport = {
  async udpBroadcast(payload, port, timeoutMs, address = "255.255.255.255") {
    const res = await native.udpBroadcast(toBase64(payload), port, timeoutMs, address);
    return res.map((r) => ({ host: r.host, data: fromBase64(r.data) }));
  },
  async tcpRequest(host, port, payload, timeoutMs) {
    if (!isPrivateIpv4(host)) throw new Error("Printers are only reached on a private network address.");
    return fromBase64(await native.tcpRequest(host, port, toBase64(payload), timeoutMs));
  },
};

export const anser = new AnserClient(desktopTransport, { source: "desktop", timeoutMs: 4000 });
export const gatewayAnser = new AnserClient(desktopTransport, { source: "gateway", timeoutMs: 4000 });

/** Subnet broadcast for this PC's address (e.g. 192.168.1.255) — some routers drop 255.255.255.255. */
export async function subnetBroadcast(): Promise<string> {
  const ip = await native.localIpv4().catch(() => null);
  if (!ip) return "255.255.255.255";
  const p = ip.split(".");
  return `${p[0]}.${p[1]}.${p[2]}.255`;
}

/** Find a printer's IP from its MAC: ARP table first (instant), then the ANSER UDP scan. */
export async function findIpForMac(mac: string): Promise<string | null> {
  try {
    const hit = parseArpTable(await native.arpTable()).find((r) => macEquals(r.mac, mac));
    if (hit && isPrivateIpv4(hit.ip)) return hit.ip;
  } catch {
    /* fall through to the scan */
  }
  const found = await scanNetwork();
  return found.find((f) => macEquals(f.mac, mac))?.ip ?? null;
}

export async function scanNetwork(): Promise<ScanResult[]> {
  const local = await anser.scan(await subnetBroadcast());
  if (local.length) return local;
  return anser.scan("255.255.255.255");
}
