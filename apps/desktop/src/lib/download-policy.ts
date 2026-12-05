/**
 * Frontend download URL policy (Rust re-checks before writing).
 * Genuine installers and manuals arrive as HTTPS signed links from the API / R2.
 */
export function isAllowedDownloadUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) return true;
    return false;
  } catch {
    return false;
  }
}

/** Safe file name for Downloads folder (mirrors Rust sanitiser intent). */
export function safeDownloadName(name: string): string {
  return name.replace(/[^\w.\- #()]/g, "_").slice(0, 180) || "download.bin";
}
