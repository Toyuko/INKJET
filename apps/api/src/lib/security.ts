/**
 * Security helpers shared by routes: trusted client IP, admin-only settings keys.
 */
import type { Context } from "hono";
import { constantTimeEqual, EDGE_CLIENT_IP_HEADER, EDGE_PROXY_KEY_HEADER, edgeSecretConfigured, isPlausibleClientIp } from "@ijp/shared";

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
  /** EDGE_PROXY_SECRET. When set and matched, the website proxy's visitor IP header is trusted (audit O1). */
  edgeSecret?: string;
}

/**
 * Rate-limit identity. Never trust client-supplied X-Forwarded-For unless the
 * platform/edge is configured to overwrite it (TRUST_PROXY=true). Prefer
 * platform headers (CF-Connecting-IP, Fly-Client-IP, X-Real-IP).
 */
export function clientIpFromHeaders(opts: ClientIpOptions): string {
  const h = opts.headers;
  // Requests proxied by the website arrive from Vercel egress IPs; the real visitor IP is forwarded with a
  // shared secret. Trusted only on an exact secret match — a direct caller can't spoof it.
  if (edgeSecretConfigured(opts.edgeSecret)) {
    const key = h[EDGE_PROXY_KEY_HEADER];
    const forwarded = h[EDGE_CLIENT_IP_HEADER]?.trim();
    if (key && constantTimeEqual(key, opts.edgeSecret) && isPlausibleClientIp(forwarded)) return forwarded;
  }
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
    edgeSecret: process.env.EDGE_PROXY_SECRET,
    headers: {
      [EDGE_PROXY_KEY_HEADER]: c.req.header(EDGE_PROXY_KEY_HEADER),
      [EDGE_CLIENT_IP_HEADER]: c.req.header(EDGE_CLIENT_IP_HEADER),
      "cf-connecting-ip": c.req.header("cf-connecting-ip"),
      "fly-client-ip": c.req.header("fly-client-ip"),
      "x-real-ip": c.req.header("x-real-ip"),
      "x-forwarded-for": c.req.header("x-forwarded-for"),
    },
  });
}

/**
 * Quote fields that are staff-internal and must never reach a customer or agent:
 * `routeReasons` holds the pricing router's staff reasons (area check / allocation hits,
 * missing prices, freight gaps); `assignedStaffUserId` is internal workload data.
 */
export const STAFF_ONLY_QUOTE_FIELDS = ["routeReasons", "assignedStaffUserId"] as const;

export function withoutStaffQuoteFields<T extends Record<string, unknown>>(q: T): Omit<T, (typeof STAFF_ONLY_QUOTE_FIELDS)[number]> {
  const out: Record<string, unknown> = { ...q };
  for (const k of STAFF_ONLY_QUOTE_FIELDS) delete out[k];
  return out as Omit<T, (typeof STAFF_ONLY_QUOTE_FIELDS)[number]>;
}

/** Quote statuses that staff may still edit (lines / prices). Accepted or later quotes are locked. */
export const QUOTE_EDITABLE_STATUSES = ["requested", "draft", "sent", "viewed"] as const;

export function isQuoteEditableStatus(status: string): boolean {
  return (QUOTE_EDITABLE_STATUSES as readonly string[]).includes(status);
}

/** Quote statuses that may still be accepted or declined by the customer. */
export const QUOTE_OPEN_STATUSES = ["sent", "viewed"] as const;
export type QuoteOpenStatus = (typeof QUOTE_OPEN_STATUSES)[number];

export function isQuoteOpenStatus(status: string): status is QuoteOpenStatus {
  return (QUOTE_OPEN_STATUSES as readonly string[]).includes(status);
}
