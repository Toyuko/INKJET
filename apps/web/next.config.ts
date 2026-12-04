import type { NextConfig } from "next";

/**
 * The browser only ever talks to this site. /v1/* and /api/auth/* are passed through to the API, so
 * Better Auth's session cookie is first-party and there is no CORS to manage.
 *
 * On Vercel preview/staging, never rewrite to localhost — that hangs browser fetches.
 * Set API_URL to a reachable HTTPS API when staging exists.
 */
const rawApi = (process.env.API_URL ?? "").trim();
const onVercel = Boolean(process.env.VERCEL);
const looksLocal = !rawApi || /localhost|127\.0\.0\.1/i.test(rawApi);
const API_URL = looksLocal ? (onVercel ? "" : rawApi || "http://localhost:8787") : rawApi;

const config: NextConfig = {
  transpilePackages: ["@ijp/shared", "@ijp/api-client"],
  poweredByHeader: false,
  async rewrites() {
    if (!API_URL) return [];
    return [
      { source: "/v1/:path*", destination: `${API_URL}/v1/:path*` },
      { source: "/api/auth/:path*", destination: `${API_URL}/api/auth/:path*` },
    ];
  },
  async headers() {
    return [
      {
        // Everything except the agent showcase (/embed/…) refuses to be framed.
        // Keep this negative look-ahead in sync with Agent 01 auth rewrite expectations —
        // /embed must stay publicly frameable; /account and /admin stay first-party only.
        source: "/((?!embed/).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }],
      },
      {
        // Agent website kit (v3 decision 55): allow any parent site to iframe the showcase.
        // Do not set X-Frame-Options here — CSP frame-ancestors is the modern allow signal.
        source: "/embed/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer-when-downgrade" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Preview deployments are never the official site — reinforce robots metadata.
          ...(process.env.VERCEL_ENV === "production"
            ? []
            : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
        ],
      },
      { source: "/.well-known/apple-app-site-association", headers: [{ key: "Content-Type", value: "application/json" }] },
    ];
  },
};

export default config;
