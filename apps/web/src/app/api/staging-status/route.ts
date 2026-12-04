import { NextResponse } from "next/server";
import { probeApiHealth, resolveApiBaseUrl } from "@/lib/api-config";

/**
 * Readiness probe for operators. Does not expose secrets.
 * Preview remains noindex via global headers.
 */
export async function GET() {
  const connection = resolveApiBaseUrl();
  const health = await probeApiHealth(connection.baseUrl);
  return NextResponse.json(
    {
      web: {
        webUrl: process.env.WEB_URL ?? null,
        vercelEnv: process.env.VERCEL_ENV ?? null,
        noindex: process.env.VERCEL_ENV !== "production",
      },
      api: {
        mode: connection.mode,
        configured: connection.configured,
        rewriteEnabled: connection.rewriteEnabled,
        baseUrlHost: connection.baseUrl ? new URL(connection.baseUrl).host : null,
        health,
        trustedOriginsHint: connection.trustedOriginsHint,
      },
      note:
        connection.mode === "vercel-without-api"
          ? "Set Vercel Preview API_URL to the staging ALB HTTPS origin after AWS approval."
          : connection.mode === "staging-ready"
            ? "API_URL is set. Confirm CORS/TRUSTED_ORIGINS on the API include inkjetprint.vercel.app."
            : "Local or unset API. Seed catalogue remains the public fallback.",
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow",
      },
    },
  );
}
