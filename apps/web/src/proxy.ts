/**
 * Next.js 16 proxy (formerly middleware). Two jobs:
 *
 * 1. A quick UX gate for /admin, /account and /agent/portal: no session cookie → sign in.
 *    The API checks every request properly (staff/admin roles, business access), so this is about UX, not security.
 *
 * 2. API passthrough (/v1/*, /api/auth/*) when EDGE_PROXY_SECRET is set: rewrite to API_URL with the visitor IP
 *    and the shared secret added, so the Worker rate-limits per visitor instead of per Vercel egress IP
 *    (audit item O1). Without the secret this does nothing and the next.config.ts rewrites proxy as before.
 *
 * Coordinate with Agent 01: public catalogue, /embed (agent website kit framing) and marketing pages stay unmatched.
 */
import { NextResponse, type NextRequest } from "next/server";
import { resolveApiBaseUrl } from "./lib/api-config";
import { isApiPassthroughPath, upstreamHeaders, upstreamUrl } from "./lib/edge-proxy";

const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isApiPassthroughPath(pathname)) {
    const secret = process.env.EDGE_PROXY_SECRET;
    const target = secret ? upstreamUrl(resolveApiBaseUrl().baseUrl, pathname, search) : null;
    // No secret / no API: the next.config.ts rewrite proxies as before, minus any client-sent trust headers.
    if (!target) return NextResponse.next({ request: { headers: upstreamHeaders(request.headers, undefined) } });
    return NextResponse.rewrite(target, { request: { headers: upstreamHeaders(request.headers, secret) } });
  }

  const has = SESSION_COOKIES.some((n) => request.cookies.get(n)?.value);
  if (has) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/sign-in";
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/admin/:path*", "/account/:path*", "/agent/portal/:path*", "/v1/:path*", "/api/auth/:path*"] };
