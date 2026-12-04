/**
 * NexLink, Xonnect and Net Commander inside the app — plan 09.4 (fail-safe device checks) and v3 09.6.
 * The server runs the same checks again before issuing a signed download link.
 */

export const NEXLINK = {
  v2: {
    version: "02.000.00.017",
    packageName: "com.anser.nexlink_v2",
    abi: "arm64-v8a",
    minSdk: 33,
    file: "NexLink-V02.000.00.017-arm64-v8a-64bit-Android-recommended.apk",
    sizeMb: 60.8,
  },
  v1: {
    version: "1.000 (POC)",
    packageName: "com.anser.nexlink",
    abi: "armeabi-v7a",
    minSdk: 30,
    file: "NexLink-V1.000-POC-armeabi-v7a-32bit-Android-older-tablets.apk",
    sizeMb: 20.8,
  },
  folder: "05 Downloads - Customers and Agents/07 Firmware and Software - registered owners/ANSER NexLink Android App - 64-bit and 32-bit",
} as const;

export const XONNECT = {
  version: "02.006.00.054",
  file: "Xonnect_Setup_v02.006.00.054#1d30effe.exe",
  sizeMb: 767,
  defaultInstallDir: "C:\\Xonnect\\",
  port: 25100,
  folder: "05 Downloads - Customers and Agents/07 Firmware and Software - registered owners/ANSER Xonnect PC Software v02.006.00.054",
  compatible: { X1: "02.003.00.026", A1: "01.006.00.005", SPH: "01.003.00.077", protocol: "2.3.0" },
} as const;

export const NET_COMMANDER = {
  file: "NetCommander_2.210315104500001.exe",
  folder: "05 Downloads - Customers and Agents/07 Firmware and Software - registered owners/ANSER Net Commander PC Software (U2 Series)",
  forModels: ["ANSER U2 PRO-S"],
} as const;

export type Platform = "android" | "ios" | "windows" | "macos" | "linux" | "web";

export interface DeviceInfo {
  platform: Platform;
  sdkInt?: number | null; // Android Build.VERSION.SDK_INT
  abis?: string[] | null; // Android Build.SUPPORTED_ABIS
}

export type NexLinkDecision =
  | { offer: "v2"; file: string; packageName: string; message: string }
  | { offer: "v1"; file: string; packageName: string; message: string; warning: string }
  | { offer: "none"; reason: "ios" | "desktop" | "android_too_old" | "android_11_12_64bit" | "unsupported_cpu"; message: string };

export function nexLinkFor(d: DeviceInfo): NexLinkDecision {
  if (d.platform === "ios") {
    return { offer: "none", reason: "ios", message: "NexLink is Android only. Use the Printer Console and Web Console in this app on your iPhone or iPad." };
  }
  if (d.platform !== "android") {
    return { offer: "none", reason: "desktop", message: "NexLink runs on Android tablets. Scan the QR code with the tablet to get the right file." };
  }
  const sdk = d.sdkInt ?? 0;
  const abis = (d.abis ?? []).map((a) => a.toLowerCase());
  const is64 = abis.includes("arm64-v8a");
  const is32 = abis.includes("armeabi-v7a");
  if (sdk < 30) {
    return { offer: "none", reason: "android_too_old", message: "This tablet's Android version is too old for NexLink. Use the Printer Console and Web Console in this app, or ask us for a supported tablet." };
  }
  if (is64 && sdk >= NEXLINK.v2.minSdk) {
    return { offer: "v2", file: NEXLINK.v2.file, packageName: NEXLINK.v2.packageName, message: `NexLink ${NEXLINK.v2.version} (64-bit) — recommended for this tablet.` };
  }
  if (is64) {
    return { offer: "none", reason: "android_11_12_64bit", message: "NexLink V2 needs Android 13 or later. Update Android if the maker offers it. Meanwhile use the Printer Console and Web Console in this app, or ask us for a supported tablet." };
  }
  if (is32) {
    return {
      offer: "v1",
      file: NEXLINK.v1.file,
      packageName: NEXLINK.v1.packageName,
      message: "This is a 32-bit tablet. The only 32-bit NexLink is the older V1.",
      warning: "NexLink V1 may not support every feature of the current SPH firmware. Call us on 0402 028 140 before relying on it — the better fix is a 64-bit tablet.",
    };
  }
  return { offer: "none", reason: "unsupported_cpu", message: "NexLink needs an ARM Android tablet. Use the Printer Console and Web Console in this app." };
}

// ---------------------------------------------------------------------------
// Xonnect PC check — ANSER Xonnect User Manual V1.5, section 1.1
// ---------------------------------------------------------------------------

export type XonnectEdition = "lite" | "plus" | "pro";

const DISK_ROWS = [1, 5, 10, 15, 20, 25, 32, 64, 99] as const;
const DISK_LITE_PLUS: Record<number, number[]> = {
  1: [5, 5, 5, 5, 5], 5: [10, 10, 10, 10, 10], 10: [10, 10, 10, 15, 15], 15: [15, 15, 15, 15, 20], 20: [15, 15, 20, 20, 20],
  25: [20, 20, 20, 25, 25], 32: [20, 25, 25, 30, 30], 64: [35, 40, 45, 50, 55], 99: [55, 60, 70, 75, 85],
};
const DISK_PRO: Record<number, number[]> = {
  1: [10, 15, 20, 20, 25], 5: [30, 45, 60, 75, 90], 10: [50, 80, 110, 145, 175], 15: [70, 115, 165, 210, 255], 20: [90, 155, 215, 280, 340],
  25: [110, 190, 270, 345, 425], 32: [140, 240, 340, 440, 540], 64: [275, 475, 675, 875, 1075], 99: [420, 730, 1040, 1345, 1655],
};

export function xonnectDiskGb(printers: number, edition: XonnectEdition, years = 5): number {
  const row = DISK_ROWS.find((r) => printers <= r) ?? 99;
  const table = edition === "pro" ? DISK_PRO : DISK_LITE_PLUS;
  const y = Math.min(5, Math.max(1, Math.ceil(years)));
  const base = table[row]![y - 1]!;
  if (printers <= 99) return base;
  // Beyond the table: scale linearly from the 99-printer figure (ANSER to confirm for large sites).
  return Math.ceil((base * printers) / 99);
}

export function xonnectRamGb(printers: number): number {
  const base = printers <= 32 ? 8 : 16;
  return base + (printers > 99 ? ((printers - 99) * 35) / 1024 : 0);
}

export interface PcSpecs {
  os: "windows" | "macos" | "linux" | "android" | "ios";
  osVersion?: string; // "10.0.22631" or "Windows 11 Pro 23H2"
  is64Bit: boolean;
  deviceType?: "desktop" | "laptop" | "windows_tablet" | "phone" | "android_tablet" | "ipad";
  cpuName?: string;
  logicalCpus?: number;
  ramGb: number;
  freeDiskGb: number;
}

export interface XonnectCheck {
  passed: boolean;
  requiredRamGb: number;
  requiredDiskGb: number;
  problems: string[];
  warnings: string[];
}

export function checkXonnectPc(pc: PcSpecs, printers: number, edition: XonnectEdition, years = 5): XonnectCheck {
  const problems: string[] = [];
  const warnings: string[] = [];
  const requiredRamGb = xonnectRamGb(printers);
  const requiredDiskGb = xonnectDiskGb(printers, edition, years);

  if (pc.os !== "windows") problems.push("Xonnect only runs on a Windows desktop, laptop or high-spec Windows tablet.");
  if (pc.deviceType && ["phone", "android_tablet", "ipad"].includes(pc.deviceType)) problems.push("Phones, Android tablets and iPads can only open Xonnect's web page from the Windows PC that runs it.");
  if (!pc.is64Bit) problems.push("Xonnect needs 64-bit Windows 10 or 11.");
  if (pc.os === "windows" && pc.osVersion) {
    const build = Number(pc.osVersion.match(/10\.0\.(\d+)/)?.[1] ?? NaN);
    if (!Number.isNaN(build) && build < 10240) problems.push("Xonnect needs Windows 10 or 11.");
    if (/windows\s*(7|8)/i.test(pc.osVersion)) problems.push("Xonnect needs Windows 10 or 11.");
  }
  // Windows reports a little under the installed size (8 GB shows as ~7.8 GB).
  if (pc.ramGb < requiredRamGb * 0.95) problems.push(`Needs ${requiredRamGb} GB memory for ${printers} printer${printers === 1 ? "" : "s"} — this PC has ${pc.ramGb.toFixed(1)} GB.`);
  if (pc.freeDiskGb < requiredDiskGb) problems.push(`Needs ${requiredDiskGb} GB free disk for Xonnect ${edition === "pro" ? "Pro" : edition === "plus" ? "Plus" : "Lite"} with ${printers} printer${printers === 1 ? "" : "s"} over ${years} years — this PC has ${Math.floor(pc.freeDiskGb)} GB free.`);
  if (pc.logicalCpus != null && pc.logicalCpus < 6) {
    warnings.push(`Processor: ANSER's minimum is an Intel Core i5-9400 (recommended i5-1135G7, Ryzen 5 4500U or Ryzen 3 PRO 4450U). This PC has ${pc.logicalCpus} threads${pc.cpuName ? ` (${pc.cpuName})` : ""} — check with us before installing.`);
  }
  if (edition === "lite" && printers > 1) problems.push("Xonnect Lite runs 1 printer. Choose Plus (up to 99) or Pro.");
  if (edition === "plus" && printers > 99) problems.push("Xonnect Plus runs up to 99 printers. Choose Pro.");
  warnings.push("Use Chrome or Edge version 131 or later (64-bit) and turn off automatic browser updates.");
  warnings.push("Site IT must allow the Xonnect service through the Windows firewall on TCP port 25100.");
  return { passed: problems.length === 0, requiredRamGb, requiredDiskGb, problems, warnings };
}
