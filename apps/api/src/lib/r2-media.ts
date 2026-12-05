/**
 * Public catalogue media from the Worker R2 binding.
 * Only keys under catalogue/ are served. Private prefixes (uploads/, generated/, etc.) are refused.
 */
const PUBLIC_PREFIX = "catalogue/";
const MAX_KEY_LEN = 512;

export type R2ObjectBody = {
  body: ReadableStream | null;
  httpMetadata?: { contentType?: string; cacheControl?: string };
  size?: number;
};

export type MediaBucket = {
  get: (key: string) => Promise<R2ObjectBody | null>;
};

export function sanitizeCatalogueKey(raw: string): string | null {
  const key = decodeURIComponent(raw).replace(/^\/+/, "");
  if (!key || key.length > MAX_KEY_LEN) return null;
  if (!key.startsWith(PUBLIC_PREFIX)) return null;
  if (key.includes("..") || key.includes("\\") || key.includes("\0")) return null;
  if (!/^catalogue\/[A-Za-z0-9._\-/]+$/.test(key)) return null;
  return key;
}

const EXT_TYPE: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export function guessContentType(key: string): string {
  const lower = key.toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot < 0) return "application/octet-stream";
  return EXT_TYPE[lower.slice(dot)] ?? "application/octet-stream";
}

/** Serve a public catalogue object or return a locked-down error Response. */
export async function serveCatalogueMedia(bucket: MediaBucket | undefined, pathname: string): Promise<Response> {
  if (!pathname.startsWith("/media/")) {
    return new Response("Not found", { status: 404 });
  }
  const key = sanitizeCatalogueKey(pathname.slice("/media/".length));
  if (!key) {
    return new Response(JSON.stringify({ message: "Public media is limited to catalogue/ keys." }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }
  if (!bucket?.get) {
    return new Response(JSON.stringify({ message: "MEDIA_BUCKET binding missing" }), {
      status: 503,
      headers: { "content-type": "application/json" },
    });
  }
  const obj = await bucket.get(key);
  if (!obj?.body) {
    return new Response(JSON.stringify({ message: "Not found" }), {
      status: 404,
      headers: { "content-type": "application/json" },
    });
  }
  const contentType = obj.httpMetadata?.contentType || guessContentType(key);
  return new Response(obj.body, {
    status: 200,
    headers: {
      "content-type": contentType,
      "cache-control": obj.httpMetadata?.cacheControl || "public, max-age=86400, stale-while-revalidate=604800",
      "x-content-type-options": "nosniff",
    },
  });
}
