/** Resolve a clean absolute origin for metadataBase / canonical URLs. */
import { BRAND } from "@ijp/shared";

export function cleanWebUrl(raw?: string | null): string {
  const fallback = BRAND.appUrl;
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

export const SITE_URL = cleanWebUrl(process.env.WEB_URL);
