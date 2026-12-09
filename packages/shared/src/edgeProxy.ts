/**
 * Trusted client-IP contract between the website (Vercel) and the API (Cloudflare Worker).
 *
 * Why: the website proxies /v1/* and /api/auth/* to the Worker, so the Worker's CF-Connecting-IP is a
 * Vercel egress IP shared by many visitors (confirmed on staging 2026-12-09, audit item O1). The website
 * proxy therefore forwards the visitor IP that Vercel itself set, plus a shared secret. The Worker trusts
 * that IP ONLY when the secret matches; anyone calling the Worker directly can't spoof it.
 *
 * Pure TS: used by apps/web/proxy.ts (edge/node) and apps/api/src/lib/security.ts (Workers/node).
 */

/** Visitor IP as seen by the website's edge (Vercel). */
export const EDGE_CLIENT_IP_HEADER = "x-ijp-client-ip";
/** Shared secret (EDGE_PROXY_SECRET) proving the request came through the website proxy. */
export const EDGE_PROXY_KEY_HEADER = "x-ijp-edge-key";

/** Minimum secret length accepted on either side; shorter values are treated as "not configured". */
export const EDGE_PROXY_SECRET_MIN_LENGTH = 32;

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6 = /^[0-9a-f:]+(%[0-9a-z]+)?$|^[0-9a-f:]+:(\d{1,3}\.){3}\d{1,3}$/i;

/** A single IPv4 or IPv6 literal (no ports, lists or hostnames). Used as a rate-limit key, so stay strict. */
export function isPlausibleClientIp(value: string | null | undefined): value is string {
  if (!value) return false;
  const v = value.trim();
  if (v.length < 2 || v.length > 45) return false;
  if (IPV4.test(v)) return true;
  return v.includes(":") && IPV6.test(v);
}

/** True when a secret is set and long enough to be trusted. */
export function edgeSecretConfigured(secret: string | null | undefined): secret is string {
  return typeof secret === "string" && secret.length >= EDGE_PROXY_SECRET_MIN_LENGTH;
}

/** Constant-time string comparison (no early exit on the first differing character). */
export function constantTimeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/**
 * The visitor IP from the website edge's own headers. On Vercel, `x-real-ip` and `x-forwarded-for`
 * are set by the platform (a client-sent value is overwritten), so the first XFF hop is the visitor.
 */
export function visitorIpFromEdgeHeaders(get: (name: string) => string | null | undefined): string | null {
  const real = get("x-real-ip")?.trim();
  if (isPlausibleClientIp(real)) return real;
  const first = get("x-forwarded-for")?.split(",")[0]?.trim();
  return isPlausibleClientIp(first) ? first : null;
}
