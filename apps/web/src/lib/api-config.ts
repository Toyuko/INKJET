/**
 * API base URL resolution for Vercel preview ↔ staging API.
 * Never put secrets here — only public HTTPS API origins.
 */

const FRIENDLY_PREVIEW = "https://inkjetprint.vercel.app";
const BRANCH_PREVIEW = "https://web-git-cursor-master-architecture-prompt-00-toyukos-projects.vercel.app";

export const PREVIEW_ORIGINS = [FRIENDLY_PREVIEW, BRANCH_PREVIEW] as const;

export type ApiConnection = {
  configured: boolean;
  baseUrl: string | null;
  onVercel: boolean;
  mode: "local" | "staging-ready" | "vercel-without-api" | "unset";
  rewriteEnabled: boolean;
  trustedOriginsHint: string[];
};

type EnvLike = Record<string, string | undefined>;

/** Resolve the upstream API URL the same way `next.config.ts` does. */
export function resolveApiBaseUrl(env: EnvLike = process.env): ApiConnection {
  const rawApi = (env.API_URL ?? "").trim();
  const onVercel = Boolean(env.VERCEL);
  const looksLocal = !rawApi || /localhost|127\.0\.0\.1/i.test(rawApi);
  const baseUrl = looksLocal ? (onVercel ? null : rawApi || "http://localhost:8787") : rawApi;

  let mode: ApiConnection["mode"] = "unset";
  if (baseUrl && !looksLocal) mode = "staging-ready";
  else if (baseUrl && looksLocal) mode = "local";
  else if (onVercel) mode = "vercel-without-api";

  return {
    configured: Boolean(baseUrl),
    baseUrl,
    onVercel,
    mode,
    rewriteEnabled: Boolean(baseUrl),
    trustedOriginsHint: [...PREVIEW_ORIGINS],
  };
}

export async function probeApiHealth(baseUrl: string | null): Promise<{ ok: boolean; status?: number; body?: unknown; error?: string }> {
  if (!baseUrl) return { ok: false, error: "API_URL not configured" };
  try {
    const res = await fetch(`${baseUrl}/health`, { headers: { accept: "application/json" }, cache: "no-store" });
    const body = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "health probe failed" };
  }
}
