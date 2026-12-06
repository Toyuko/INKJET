/**
 * Next.js 16 proxy (formerly middleware). A quick gate only: no session cookie → sign in.
 * The API checks every request properly (staff/admin roles, business access), so this is about UX, not security.
 *
 * Coordinate with Agent 01: keep matchers limited to /admin, /account and /agent/portal so public catalogue,
 * /embed (agent website kit framing), auth rewrites (/api/auth/*, /v1/*) and marketing pages stay open.
 */
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

export function proxy(request: NextRequest) {
  const has = SESSION_COOKIES.some((n) => request.cookies.get(n)?.value);
  if (has) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/sign-in";
  url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/admin/:path*", "/account/:path*", "/agent/portal/:path*"] };
