/** Server-side fetch for public pages (no session). Prices never come through here. */
import "server-only";
import { resolveApiBaseUrl } from "./api-config";
import { assertNoPublicPrices } from "./price-privacy";

const API_URL = resolveApiBaseUrl().baseUrl ?? "";

export function getServerApiUrl(): string | null {
  return resolveApiBaseUrl().baseUrl;
}

export async function publicGet<T>(path: string, revalidate = 300): Promise<T | null> {
  if (!API_URL) return null;
  try {
    const res = await fetch(`${API_URL}${path}`, { next: { revalidate }, headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    try {
      assertNoPublicPrices(data);
    } catch (err) {
      // Fail closed: never render a public page that received money fields.
      console.error(`[price-privacy] blocked ${path}:`, err instanceof Error ? err.message : err);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export const APP_LINKS = {
  ios: process.env.NEXT_PUBLIC_IOS_URL ?? "https://apps.apple.com/au/app/inkjetprint/id0000000000",
  android: process.env.NEXT_PUBLIC_ANDROID_URL ?? "https://play.google.com/store/apps/details?id=au.com.inkjetprint.app",
  windows: process.env.NEXT_PUBLIC_WINDOWS_URL ?? "/downloads/INKJETPRINT-Setup.exe",
  mac: process.env.NEXT_PUBLIC_MAC_URL ?? "/downloads/INKJETPRINT.dmg",
};
