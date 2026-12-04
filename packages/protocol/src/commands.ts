/**
 * The ANSER commands the Printer Console needs (protocol V2.3.1 section numbers in brackets).
 */
import { formatFirmware, normaliseMac, type PrinterSnapshot } from "@ijp/shared";
import { ascii, concat, fromAscii, u16, u16be, u32, type Frame } from "./frame";

export const CMD = {
  OK: 0x4f, // 3.1
  ERROR: 0x31, // 3.2
  GET_PRINTER_INFO: 0x42, // 3.3
  GET_MESSAGE_NO: 0x32, // 3.4
  GET_ALARM: 0x7f, // 3.5
  GET_PROTOCOL_VERSION: 0x43, // 3.6
  GET_STATUS: 0xa7, // 3.7
  GET_IP: 0x33, // 3.8
  EXT: 0x20, // NEX extension commands, with a 2-byte sub command
  GET_PRINTING_STATUS: 0x45, // 8.1
  SET_PRINTING_STATUS: 0x46, // 8.2
  GET_DISC_INFO: 0x86, // 12.1
  GET_PRINTER_NAME: 0xd3, // 4.4
} as const;

export const SUB = {
  GET_MAC_IP_SERIAL: 0x0100, // 4.9 (UDP broadcast)
  SETUP_IP_BY_MAC: 0x0101, // 4.10 (UDP broadcast)
  GET_PRODUCTION_LINES: 0x0200, // 8.3
} as const;

export const ERROR_CODES: Record<number, string> = {
  0x00: "Data length mismatch",
  0x01: "Invalid message No.",
  0x02: "Invalid production line index",
  0x03: "Invalid print station index",
  0x04: "ADU size or PDU size is incorrect",
  0x05: "Ink is not ready",
  0x06: "Printhead is already in use by another production line",
  0x07: "Incorrect production line status",
  0x08: "Print station filename is not found",
  0x09: "Check sum error",
  0x0a: "Obsolete command",
  0x0b: "Unknown command",
  0x10: "Invalid operation",
  0x11: "Select message before printing",
  0x12: "Failed to create the file",
  0x13: "No file can be found",
  0x14: "Status is out of range",
};

export class PrinterError extends Error {
  constructor(public code: number) {
    super(ERROR_CODES[code] ?? `Printer error 0x${code.toString(16)}`);
  }
}

/** Throws PrinterError when the printer answered with ERROR (31h). */
export function expectCmd(frame: Frame, cmd: number): Frame {
  if (frame.cmd === CMD.ERROR) throw new PrinterError(frame.data[0] ?? 0xff);
  if (frame.cmd !== cmd) throw new Error(`Expected command 0x${cmd.toString(16)}, got 0x${frame.cmd.toString(16)}`);
  return frame;
}

// ---- 4.9 Get MAC, IP and Serial Number (20h + 0100h) ----

export const getMacIpSerialRequest = () => u16be(SUB.GET_MAC_IP_SERIAL);

export interface ScanResult {
  ip: string;
  mac: string;
  serial: string;
}

export function parseMacIpSerial(data: Uint8Array): ScanResult | null {
  if (data.length < 3 || u16(data, 0) !== SUB.GET_MAC_IP_SERIAL) return null;
  const [ip, macRaw, serial] = ascii(data.subarray(2)).split("#");
  const mac = normaliseMac(macRaw);
  if (!ip || !mac) return null;
  return { ip: ip.trim(), mac, serial: (serial ?? "").trim() };
}

// ---- 4.10 Setup IP by MAC (20h + 0101h) ----

export function setupIpByMacRequest(ip: string, mac: string): Uint8Array {
  const m = normaliseMac(mac);
  if (!m) throw new Error("Invalid MAC");
  return concat(u16be(SUB.SETUP_IP_BY_MAC), fromAscii(`${ip}#${m}`));
}

// ---- 3.8 Get IP Address (33h) ----

export const parseIp = (data: Uint8Array) => ascii(data).trim();

// ---- 3.5 Get Printer Alarm Status (7Fh) ----

export const parseAlarms = (data: Uint8Array): number[] => Array.from(data.subarray(0, Math.min(2, data.length)));

// ---- 3.7 Get Printer Status (A7h) ----

export interface PrinterStatusA7 {
  model: string; // "SPH", "X1", "A1", "X0"
  hardware: string; // "V10"
  firmware: string; // "01.003.00.077"
  serial: string;
  areaCode: number;
  salesCode: number;
  deviceId: number;
  inkPercent: (number | null)[]; // DISC 0, DISC 1 current ink volume 0–100
}

const DISC_LEN = 555;

export function parseStatus(data: Uint8Array): PrinterStatusA7 {
  if (data.length < 30) throw new Error("Status response too short");
  const ink: (number | null)[] = [];
  for (const base of [30, 30 + DISC_LEN]) {
    const v = data.length > base + 2 ? data[base + 2]! : null;
    ink.push(v != null && v <= 100 ? v : null);
  }
  return {
    model: ascii(data.subarray(0, 4)),
    hardware: ascii(data.subarray(4, 8)),
    firmware: formatFirmware([data[8]!, data[9]!, data[10]!, data[11]!]),
    serial: String(u32(data, 12)),
    areaCode: u32(data, 16),
    salesCode: u32(data, 20),
    deviceId: u32(data, 24),
    inkPercent: ink,
  };
}

// ---- 8.1 Get Printing Status (45h) ----

export interface StationStatus {
  line: number;
  station: number;
  printCount: number;
  totalCount: number;
  printables: number;
  printsPerMinute: number;
  lineSpeedMpm: number;
  totalPrintables: number;
  cartridgeIdleMinutes: number;
}

export function parsePrintingStatus(data: Uint8Array): StationStatus[] {
  const n = data[0] ?? 0;
  const out: StationStatus[] = [];
  for (let i = 0; i < n; i++) {
    const o = 1 + i * 68;
    if (data.length < o + 56) break;
    out.push({
      line: u16(data, o),
      station: u16(data, o + 2),
      printCount: u32(data, o + 16),
      totalCount: u32(data, o + 20),
      printables: u32(data, o + 24),
      printsPerMinute: u32(data, o + 28),
      lineSpeedMpm: u32(data, o + 32) / 100, // unit 0.01 m/min
      totalPrintables: u32(data, o + 48),
      cartridgeIdleMinutes: u32(data, o + 52),
    });
  }
  return out;
}

// ---- 8.2 Set Printing Status (46h): start or stop a message on a print station ----

export function setPrintingRequest(messageNo: number, action: "start" | "stop", line = 0, station = 0): Uint8Array {
  return concat(u16be(messageNo), new Uint8Array([action === "start" ? 0 : 1]), u16be(line), u16be(station));
}

// ---- 3.4 Get Message No. (32h) ----

export function parseMessageNos(data: Uint8Array): number[] {
  const out: number[] = [];
  for (let o = 0; o + 4 <= data.length; o += 4) out.push(u32(data, o));
  return out;
}

// ---- 3.6 Get ANSER Protocol Version (43h) ----

export const parseProtocolVersion = (d: Uint8Array) => `${d[0] ?? 0}.${d[1] ?? 0}.${d[2] ?? 0}`;

/** Build the console snapshot from the three status replies. */
export function toSnapshot(
  parts: { status?: PrinterStatusA7 | null; alarms?: number[] | null; printing?: StationStatus[] | null; messageNos?: number[] | null; ip?: string },
  source: PrinterSnapshot["source"],
): PrinterSnapshot {
  const st = parts.printing ?? [];
  const first = st[0];
  return {
    reachable: true,
    checkedAt: new Date().toISOString(),
    model: parts.status?.model,
    serial: parts.status?.serial,
    firmware: parts.status?.firmware,
    ipAddress: parts.ip,
    inkAlarms: parts.alarms ?? undefined,
    inkPercent: parts.status?.inkPercent,
    printingStations: st.length,
    printCount: first?.printCount,
    totalCount: first?.totalCount,
    printables: first?.printables,
    lineSpeedMpm: first?.lineSpeedMpm,
    currentMessageNo: parts.messageNos?.[0] ?? null,
    source,
  };
}
