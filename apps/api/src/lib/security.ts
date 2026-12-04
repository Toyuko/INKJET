/**
 * Security helpers shared by routes: trusted client IP, admin-only settings keys.
 */
import type { Context } from "hono";

/** Settings keys that expose credentials or tokens — admin only for GET/PUT. */
export const ADMIN_SECRET_SETTINGS = new Set([
  "xero_tokens",
  "xero_oauth_state",
  "stripe_secrets",
  "smtp_secrets",
]);

export function isAdminSecretSetting(key: string): boolean {
  return ADMIN_SECRET_SETTINGS.has(key) || key.endsWith("_tokens") || key.endsWith("_secret") || key.endsWith("_secrets");
}

export interface ClientIpOptions {
  trustProxy: boolean;
  headers: Record<string, string | undefined>;
}

/**
 * Rate-limit identity. Never trust client-supplied X-Forwarded-For unless the
 * platform/edge is configured to overwrite it (TRUST_PROXY=true). Prefer
 * platform headers (CF-Connecting-IP, Fly-Client-IP, X-Real-IP).
 */
export function clientIpFromHeaders(opts: ClientIpOptions): string {
  const h = opts.headers;
  const cf = h["cf-connecting-ip"]?.trim();
  if (cf) return cf;
  const fly = h["fly-client-ip"]?.trim();
  if (fly) return fly;
  if (opts.trustProxy) {
    const real = h["x-real-ip"]?.trim();
    if (real) return real;
    const xff = h["x-forwarded-for"];
    if (xff) {
      // After a trusted edge rewrite, XFF should be a single platform-known hop.
      const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
      if (parts.length) return parts[parts.length - 1]!;
    }
  }
  return "local";
}

function trustProxyEnabled(): boolean {
  return ["1", "true", "yes", "on"].includes((process.env.TRUST_PROXY ?? "false").toLowerCase());
}

export function clientIp(c: Context): string {
  return clientIpFromHeaders({
    trustProxy: trustProxyEnabled(),
    headers: {
      "cf-connecting-ip": c.req.header("cf-connecting-ip"),
      "fly-client-ip": c.req.header("fly-client-ip"),
      "x-real-ip": c.req.header("x-real-ip"),
      "x-forwarded-for": c.req.header("x-forwarded-for"),
    },
  });
}

/** Quote statuses that may still be accepted or declined by the customer. */
export const QUOTE_OPEN_STATUSES = ["sent", "viewed"] as const;
export type QuoteOpenStatus = (typeof QUOTE_OPEN_STATUSES)[number];

export function isQuoteOpenStatus(status: string): status is QuoteOpenStatus {
  return (QUOTE_OPEN_STATUSES as readonly string[]).includes(status);
}
