import type { NextConfig } from "next";

/**
 * The browser only ever talks to this site. /v1/* and /api/auth/* are passed through to the API, so
 * Better Auth's session cookie is first-party and there is no CORS to manage.
 */
const API_URL = process.env.API_URL ?? "http://localhost:8787";

const config: NextConfig = {
  transpilePackages: ["@ijp/shared", "@ijp/api-client"],
  poweredByHeader: false,
  async rewrites() {
    return [
      { source: "/v1/:path*", destination: `${API_URL}/v1/:path*` },
      { source: "/api/auth/:path*", destination: `${API_URL}/api/auth/:path*` },
    ];
  },
  async headers() {
    return [
      {
        // Everything except the agent showcase (/embed/…) refuses to be framed.
        source: "/((?!embed/).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }],
      },
      { source: "/embed/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }] },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/.well-known/apple-app-site-association", headers: [{ key: "Content-Type", value: "application/json" }] },
    ];
  },
};

export default config;
