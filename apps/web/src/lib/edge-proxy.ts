/**
 * Website → API proxy headers (audit item O1). See packages/shared/src/edgeProxy.ts for the contract.
 * Pure functions so they can be unit-tested without a Next runtime; used by ../proxy.ts.
 */
import { EDGE_CLIENT_IP_HEADER, EDGE_PROXY_KEY_HEADER, edgeSecretConfigured, visitorIpFromEdgeHeaders } from "@ijp/shared";

/** Paths the website passes through to the API (same as the next.config.ts rewrites). */
export function isApiPassthroughPath(pathname: string): boolean {
  return pathname === "/v1" || pathname.startsWith("/v1/") || pathname === "/api/auth" || pathname.startsWith("/api/auth/");
}

/**
 * Request headers for the upstream API call. Client-sent copies of our trust headers are always removed,
 * so a visitor can never smuggle their own value through; the real ones are added only when the secret is set.
 */
export function upstreamHeaders(incoming: Headers, secret: string | undefined): Headers {
  const out = new Headers(incoming);
  out.delete(EDGE_CLIENT_IP_HEADER);
  out.delete(EDGE_PROXY_KEY_HEADER);
  if (!edgeSecretConfigured(secret)) return out;
  const ip = visitorIpFromEdgeHeaders((n) => incoming.get(n));
  if (!ip) return out;
  out.set(EDGE_CLIENT_IP_HEADER, ip);
  out.set(EDGE_PROXY_KEY_HEADER, secret);
  return out;
}

/** Absolute upstream URL for a passthrough request, or null when no API is configured. */
export function upstreamUrl(apiBase: string | null, pathname: string, search: string): URL | null {
  if (!apiBase) return null;
  return new URL(`${pathname}${search}`, apiBase.replace(/\/$/, "") + "/");
}
