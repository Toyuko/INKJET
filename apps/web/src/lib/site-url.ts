/** Resolve a clean absolute origin for metadataBase / canonical URLs. */
import { BRAND } from "@ijp/shared";

export function cleanWebUrl(raw?: string | null, fallback: string = BRAND.appUrl): string {
  const candidate = (raw ?? "").trim() || fallback;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return fallback;
    u.hash = "";
    u.search = "";
    u.pathname = u.pathname.replace(/\/+$/, "") || "";
    // Origin only — no trailing slash (Next metadataBase appends paths cleanly).
    return u.origin + (u.pathname || "");
  } catch {
    return fallback;
  }
}

/**
 * Preview builds must not advertise https://app.inkjetprint.com.au as canonical.
 * Prefer WEB_URL (e.g. https://inkjetprint.vercel.app), then VERCEL_URL, then brand prod URL.
 */
export function resolveSiteUrl(): string {
  const fromEnv = process.env.WEB_URL?.trim();
  if (fromEnv) return cleanWebUrl(fromEnv);

  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    const host = process.env.VERCEL_URL?.trim();
    if (host) {
      const preview = `https://${host}`;
      return cleanWebUrl(preview, preview);
    }
  }

  return cleanWebUrl(undefined, BRAND.appUrl);
}

export const SITE_URL = resolveSiteUrl();
