/** Server-side fetch for public pages (no session). Prices never come through here. */
import "server-only";
import { assertNoPublicPrices } from "./price-privacy";

const rawApi = (process.env.API_URL ?? "").trim();
const onVercel = Boolean(process.env.VERCEL);
const looksLocal = !rawApi || /localhost|127\.0\.0\.1/i.test(rawApi);
const API_URL = looksLocal ? (onVercel ? "" : rawApi || "http://localhost:8787") : rawApi;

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
