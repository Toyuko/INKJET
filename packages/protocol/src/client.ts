/**
 * Transport-agnostic ANSER client. Each app supplies a Transport:
 *   - mobile: the local Expo module `printer-net` (Kotlin / Swift sockets)
 *   - desktop: Tauri commands written in Rust
 *   - tests: an in-memory fake
 * Contract for tcpRequest: send `payload`, then return ONE complete TCP ADU
 * (read the 6-byte header, then `Length` more bytes), or throw on timeout.
 */
import type { PrinterSnapshot } from "@ijp/shared";
import { CMD, expectCmd, getMacIpSerialRequest, parseAlarms, parseIp, parseMacIpSerial, parseMessageNos, parsePrintingStatus, parseStatus, setPrintingRequest, setupIpByMacRequest, toSnapshot, type ScanResult } from "./commands";
import { decode, encode, TCP_PORT, UDP_PORT } from "./frame";

export interface Transport {
  udpBroadcast(payload: Uint8Array, port: number, timeoutMs: number, address?: string): Promise<{ host: string; data: Uint8Array }[]>;
  tcpRequest(host: string, port: number, payload: Uint8Array, timeoutMs: number): Promise<Uint8Array>;
}

export interface ClientOptions {
  timeoutMs?: number;
  source?: PrinterSnapshot["source"];
}

export class AnserClient {
  private tx = 1;
  constructor(private transport: Transport, private opts: ClientOptions = {}) {}

  private nextTx() {
    this.tx = (this.tx + 1) & 0xffff;
    return this.tx;
  }

  private async request(host: string, cmd: number, data?: Uint8Array) {
    const req = encode(cmd, data, { transport: "tcp", transaction: this.nextTx() });
    const res = await this.transport.tcpRequest(host, TCP_PORT, req, this.opts.timeoutMs ?? 5000);
    return decode(res, "tcp").frame;
  }

  /** Find printers on the network the device is on. Uses Get MAC, IP and Serial (20h+0100h), then Get IP (33h) as a fallback. */
  async scan(broadcast = "255.255.255.255", timeoutMs = 2500): Promise<ScanResult[]> {
    const found = new Map<string, ScanResult>();
    const replies = await this.transport.udpBroadcast(encode(CMD.EXT, getMacIpSerialRequest(), { transport: "udp" }), UDP_PORT, timeoutMs, broadcast);
    for (const r of replies) {
      try {
        const { frame } = decode(r.data, "udp");
        if (frame.cmd !== CMD.EXT) continue;
        const parsed = parseMacIpSerial(frame.data);
        if (parsed) found.set(parsed.mac, parsed);
      } catch {
        /* ignore malformed replies from other devices */
      }
    }
    if (found.size === 0) {
      const ipReplies = await this.transport.udpBroadcast(encode(CMD.GET_IP, undefined, { transport: "udp" }), UDP_PORT, timeoutMs, broadcast);
      for (const r of ipReplies) {
        try {
          const { frame } = decode(r.data, "udp");
          if (frame.cmd === CMD.GET_IP) {
            const ip = parseIp(frame.data) || r.host;
            found.set(`ip:${ip}`, { ip, mac: "", serial: "" });
          }
        } catch {
          /* ignore */
        }
      }
    }
    return [...found.values()];
  }

  /** Give a printer a fixed IP by its MAC (site Wi-Fi / Ethernet set-ups). */
  async setIpByMac(ip: string, mac: string, broadcast = "255.255.255.255"): Promise<boolean> {
    const replies = await this.transport.udpBroadcast(encode(CMD.EXT, setupIpByMacRequest(ip, mac), { transport: "udp" }), UDP_PORT, 3000, broadcast);
    return replies.some((r) => {
      try {
        return decode(r.data, "udp").frame.cmd === CMD.EXT;
      } catch {
        return false;
      }
    });
  }

  /** Read status, alarms and printing status. Never throws: an unreachable printer returns reachable=false. */
  async snapshot(host: string): Promise<PrinterSnapshot> {
    const source = this.opts.source ?? "phone";
    try {
      const status = parseStatus(expectCmd(await this.request(host, CMD.GET_STATUS), CMD.GET_STATUS).data);
      const alarms = parseAlarms(expectCmd(await this.request(host, CMD.GET_ALARM), CMD.GET_ALARM).data);
      let printing: ReturnType<typeof parsePrintingStatus> = [];
      let messageNos: number[] | null = null;
      try {
        printing = parsePrintingStatus(expectCmd(await this.request(host, CMD.GET_PRINTING_STATUS), CMD.GET_PRINTING_STATUS).data);
        if (printing.length > 0) {
          const f = await this.request(host, CMD.GET_MESSAGE_NO);
          if (f.cmd === CMD.GET_MESSAGE_NO) messageNos = parseMessageNos(f.data);
        }
      } catch {
        /* printing status is optional — the printer is still reachable */
      }
      return toSnapshot({ status, alarms, printing, messageNos, ip: host }, source);
    } catch {
      return { reachable: false, checkedAt: new Date().toISOString(), ipAddress: host, source, model: undefined, inkAlarms: undefined, printingStations: 0 };
    }
  }

  /** Start or stop printing a message (46h). The caller must check the Control printers permission and log the command. */
  async setPrinting(host: string, action: "start" | "stop", messageNo: number, line = 0, station = 0): Promise<void> {
    const f = await this.request(host, CMD.SET_PRINTING_STATUS, setPrintingRequest(messageNo, action, line, station));
    expectCmd(f, CMD.OK);
  }
}
