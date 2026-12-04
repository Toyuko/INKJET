/**
 * ANSER NexGen Communication Protocol V2.3.1 — section 1.1 ADU structure.
 *
 *   TCP/UDP ADU: Transaction(2) Protocol(2)=0 Length(2) PrinterID(1) | PDU | [CRC16 LE, UDP only]
 *   PDU:         MFC(1)=0x64 Length(2)=2+N ST#(1) CMD(1) DATA(N)
 *   ADU Length = 1 + 1 + 2 + 1 + 1 + N (PrinterID .. DATA). Multi-byte values are big-endian,
 *   except the CRC which is little-endian. CRC covers PrinterID + PDU. TCP port 25001, UDP 25002.
 */

export const MFC = 0x64;
export const TCP_PORT = 25001;
export const UDP_PORT = 25002;
export type TransportKind = "tcp" | "udp" | "rs485";

/** CRC-16/MODBUS: poly 0xA001 (reflected 0x8005), init 0xFFFF — section 15 sample code. */
export function crc16(buf: Uint8Array): number {
  let crc = 0xffff;
  for (const b of buf) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return crc & 0xffff;
}

export interface Frame {
  transaction: number;
  printerId: number;
  station: number;
  cmd: number;
  data: Uint8Array;
}

export interface EncodeOptions {
  transport: TransportKind;
  transaction?: number;
  printerId?: number;
  station?: number;
}

export function encode(cmd: number, data: Uint8Array = new Uint8Array(0), o: EncodeOptions = { transport: "tcp" }): Uint8Array {
  const n = data.length;
  const printerId = o.printerId ?? 0;
  const station = o.station ?? 0;
  // PrinterID + PDU
  const body = new Uint8Array(1 + 1 + 2 + 1 + 1 + n);
  body[0] = printerId;
  body[1] = MFC;
  body[2] = ((2 + n) >> 8) & 0xff;
  body[3] = (2 + n) & 0xff;
  body[4] = station;
  body[5] = cmd;
  body.set(data, 6);

  if (o.transport === "rs485") {
    const crc = crc16(body);
    const out = new Uint8Array(body.length + 2);
    out.set(body, 0);
    out[body.length] = crc & 0xff;
    out[body.length + 1] = (crc >> 8) & 0xff;
    return out;
  }

  const withCrc = o.transport === "udp";
  const out = new Uint8Array(6 + body.length + (withCrc ? 2 : 0));
  const t = o.transaction ?? 0;
  out[0] = (t >> 8) & 0xff;
  out[1] = t & 0xff;
  out[2] = 0;
  out[3] = 0;
  out[4] = (body.length >> 8) & 0xff;
  out[5] = body.length & 0xff;
  out.set(body, 6);
  if (withCrc) {
    const crc = crc16(body);
    out[6 + body.length] = crc & 0xff;
    out[6 + body.length + 1] = (crc >> 8) & 0xff;
  }
  return out;
}

export class FrameError extends Error {}

/** Decode one TCP or UDP ADU. Returns the frame and how many bytes it used (for streams). */
export function decode(bytes: Uint8Array, transport: "tcp" | "udp" = "tcp", checkCrc = true): { frame: Frame; used: number } {
  if (bytes.length < 6) throw new FrameError("Incomplete header");
  const transaction = (bytes[0]! << 8) | bytes[1]!;
  const length = (bytes[4]! << 8) | bytes[5]!;
  const total = 6 + length + (transport === "udp" ? 2 : 0);
  if (bytes.length < 6 + length) throw new FrameError(`Incomplete frame: need ${6 + length} bytes, have ${bytes.length}`);
  const body = bytes.subarray(6, 6 + length);
  if (body[1] !== MFC) throw new FrameError(`Unexpected function code 0x${(body[1] ?? 0).toString(16)}`);
  const pduLen = (body[2]! << 8) | body[3]!;
  if (pduLen + 4 > length) throw new FrameError("PDU length larger than ADU");
  if (transport === "udp" && checkCrc && bytes.length >= total) {
    const crc = bytes[6 + length]! | (bytes[6 + length + 1]! << 8);
    if (crc !== crc16(body)) throw new FrameError("Checksum error");
  }
  return {
    frame: { transaction, printerId: body[0]!, station: body[4]!, cmd: body[5]!, data: body.slice(6, 4 + pduLen) },
    used: Math.min(bytes.length, total),
  };
}

/** Split a TCP byte stream into frames (the printer can send a Print Completed Report at any time). */
export function decodeStream(bytes: Uint8Array): { frames: Frame[]; rest: Uint8Array } {
  const frames: Frame[] = [];
  let off = 0;
  while (bytes.length - off >= 6) {
    const length = (bytes[off + 4]! << 8) | bytes[off + 5]!;
    if (bytes.length - off < 6 + length) break;
    const { frame, used } = decode(bytes.subarray(off), "tcp");
    frames.push(frame);
    off += used;
  }
  return { frames, rest: bytes.slice(off) };
}

// ---- byte helpers (no Buffer: works in React Native, browsers, Tauri and Node) ----

export const u16 = (b: Uint8Array, o: number) => (b[o]! << 8) | b[o + 1]!;
export const u32 = (b: Uint8Array, o: number) => ((b[o]! << 24) >>> 0) + ((b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!);
export const u16be = (n: number) => new Uint8Array([(n >> 8) & 0xff, n & 0xff]);

export function ascii(b: Uint8Array): string {
  let s = "";
  for (const c of b) if (c !== 0) s += String.fromCharCode(c);
  return s;
}
export function fromAscii(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0x7f;
  return out;
}
export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
export function toHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, "0").toUpperCase()).join(" ");
}
export function fromHex(s: string): Uint8Array {
  const h = s.replace(/[^0-9a-f]/gi, "");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function toBase64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]! + (i + 1 < b.length ? B64[(n >> 6) & 63]! : "=") + (i + 2 < b.length ? B64[n & 63]! : "=");
  }
  return s;
}
export function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, "");
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]!) << 18) | (B64.indexOf(clean[i + 1]!) << 12) | ((B64.indexOf(clean[i + 2] ?? "A") & 63) << 6) | (B64.indexOf(clean[i + 3] ?? "A") & 63);
    out.push((n >> 16) & 0xff);
    if (clean[i + 2] !== undefined) out.push((n >> 8) & 0xff);
    if (clean[i + 3] !== undefined) out.push(n & 0xff);
  }
  return new Uint8Array(out);
}
