import { inTauri, native, type SysInfo } from "./tauri";

let cached: SysInfo | null = null;

export async function getSysInfo(): Promise<SysInfo | null> {
  if (!inTauri) return null;
  if (cached) return cached;
  try {
    cached = await native.systemInfo();
    return cached;
  } catch {
    return null;
  }
}

export function startWithOsLabel(os?: string | null): string {
  if (os === "macos") return "Start with macOS (Login Item)";
  if (os === "windows") return "Start with Windows";
  return "Start with this computer";
}

export function isWindowsOnlySoftware(os?: string | null): boolean {
  return os !== "windows";
}
