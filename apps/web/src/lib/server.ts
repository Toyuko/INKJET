/** Server-side fetch for public pages (no session). Prices never come through here. */
import "server-only";

const API_URL = process.env.API_URL ?? "http://localhost:8787";

export async function publicGet<T>(path: string, revalidate = 300): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, { next: { revalidate }, headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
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
