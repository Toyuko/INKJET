/**
 * Printer status as shown on the Printer Console cards — plan 09.3.
 * Alarm codes come from ANSER NexGen protocol V2.3.1, 3.5 Get Printer Alarm Status (7Fh).
 */

export const INK_ALARMS: Record<number, { label: string; severity: "ok" | "warn" | "alarm" }> = {
  0: { label: "OK", severity: "ok" },
  1: { label: "Ink low", severity: "warn" },
  2: { label: "Ink empty", severity: "alarm" },
  3: { label: "Ink type not supported", severity: "alarm" },
  4: { label: "Ink colour not supported", severity: "alarm" },
  5: { label: "EDC not match", severity: "alarm" },
  6: { label: "No cartridge", severity: "alarm" },
  7: { label: "Gate not closed", severity: "alarm" },
  8: { label: "DISC error", severity: "alarm" },
  9: { label: "Error", severity: "alarm" },
};

export type ConsoleStatus = "printing" | "idle" | "alarm" | "not_reachable" | "not_checked";

export const STATUS_LABEL: Record<ConsoleStatus, string> = {
  printing: "Printing",
  idle: "Idle",
  alarm: "Alarm",
  not_reachable: "Not reachable",
  not_checked: "Not checked yet",
};

export interface PrinterSnapshot {
  reachable: boolean;
  checkedAt: string; // ISO
  model?: string; // "SPH", "X1", "A1"
  serial?: string;
  firmware?: string;
  ipAddress?: string;
  inkAlarms?: number[]; // per printhead, 7Fh
  inkPercent?: (number | null)[]; // per printhead, from DISC info
  printingStations?: number; // 45h count
  printCount?: number;
  totalCount?: number;
  printables?: number;
  lineSpeedMpm?: number;
  currentMessageNo?: number | null;
  source: "phone" | "tablet" | "desktop" | "gateway";
}

export function deriveStatus(s: PrinterSnapshot | null | undefined): ConsoleStatus {
  if (!s) return "not_checked";
  if (!s.reachable) return "not_reachable";
  if ((s.inkAlarms ?? []).some((a) => INK_ALARMS[a]?.severity === "alarm")) return "alarm";
  if ((s.printingStations ?? 0) > 0) return "printing";
  return "idle";
}

export function alarmText(s: PrinterSnapshot | null | undefined): string | null {
  const codes = (s?.inkAlarms ?? []).filter((a) => a !== 0);
  if (!codes.length) return null;
  return [...new Set(codes.map((c) => INK_ALARMS[c]?.label ?? `Alarm ${c}`))].join(", ");
}

/** An Ink low or Ink empty alarm can raise the team "Running low" request (on/off per business). */
export function shouldRaiseRunningLow(prev: PrinterSnapshot | null | undefined, next: PrinterSnapshot): boolean {
  const low = (x?: PrinterSnapshot | null) => (x?.inkAlarms ?? []).some((a) => a === 1 || a === 2);
  return low(next) && !low(prev);
}

/** Software version bytes bb.ccc.yy.ddd → "01.003.00.077". */
export function formatFirmware(bytes: [number, number, number, number]): string {
  const [bb, ccc, yy, ddd] = bytes;
  return `${String(bb).padStart(2, "0")}.${String(ccc).padStart(3, "0")}.${String(yy).padStart(2, "0")}.${String(ddd).padStart(3, "0")}`;
}

/** Compare "01.003.00.077" style versions. */
export function firmwareNewer(available: string, current: string | null | undefined): boolean {
  if (!current) return false;
  const a = available.split(/[.#]/).slice(0, 4).map(Number);
  const c = current.split(/[.#]/).slice(0, 4).map(Number);
  for (let i = 0; i < 4; i++) {
    const x = a[i] ?? 0;
    const y = c[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}
