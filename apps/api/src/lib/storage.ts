/**
 * S3-compatible storage.
 * - Local: MinIO via S3_ENDPOINT
 * - Zero-cost staging: Cloudflare R2 (S3 API) — set S3_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
 * Private objects always use short-lived signed URLs. Optional R2_PUBLIC_BASE_URL for approved public catalogue assets only.
 */
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../env";
import { bad, token } from "./util";

let _s3: S3Client | null = null;

function client(): S3Client {
  if (_s3) return _s3;
  const r2Endpoint =
    env.S3_ENDPOINT ||
    (env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : undefined);
  _s3 = new S3Client({
    region: env.S3_REGION || "auto",
    endpoint: r2Endpoint,
    forcePathStyle: Boolean(r2Endpoint),
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID || "local", secretAccessKey: env.S3_SECRET_ACCESS_KEY || "local" },
  });
  return _s3;
}

/** Lazy S3 client — prefer `client()`; export kept for workers/documents. */
export const s3 = new Proxy({} as S3Client, {
  get(_t, prop, receiver) {
    const c = client() as object;
    const value = Reflect.get(c, prop, receiver);
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(c) : value;
  },
});

export async function signedGet(key: string, opts: { seconds?: number; downloadName?: string } = {}): Promise<string> {
  return getSignedUrl(
    client(),
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ResponseContentDisposition: opts.downloadName ? `attachment; filename="${opts.downloadName.replace(/"/g, "")}"` : undefined,
    }),
    { expiresIn: opts.seconds ?? env.SIGNED_URL_SECONDS },
  );
}

function hasRealObjectStore(): boolean {
  const id = env.S3_ACCESS_KEY_ID;
  const secret = env.S3_SECRET_ACCESS_KEY;
  return Boolean(id && secret && id !== "local" && secret !== "local");
}

/** Public images (catalogue, logos, banners). Prefer R2/CDN; never emit fake local-credential signed URLs. */
export async function imageUrl(key: string | null | undefined): Promise<string | null> {
  if (!key) return null;
  const normalized = key.replace(/^\//, "");
  if (normalized.startsWith("catalogue/")) {
    if (env.R2_PUBLIC_BASE_URL) {
      return `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${normalized}`;
    }
    return `${env.WEB_URL.replace(/\/$/, "")}/${normalized}`;
  }
  if (env.R2_PUBLIC_BASE_URL && normalized.startsWith("catalogue/")) {
    return `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${normalized}`;
  }
  // Non-catalogue: signed only when real object-store credentials exist.
  if (!hasRealObjectStore()) return null;
  return signedGet(normalized, { seconds: 60 * 60 * 24 });
}

export type UploadPurpose = "po" | "rfq" | "ticket" | "video" | "trade_in" | "trial" | "registration" | "chat" | "lead" | "admin";

const ALLOWED_UPLOAD_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

/** Hard cap advertised on presigned PUTs (bytes). Clients must respect; Worker binding uploads should enforce too. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/** Direct-to-storage upload: the phone PUTs the file to this URL. Large videos use the video host's resumable upload instead. */
export async function presignUpload(purpose: UploadPurpose, ownerId: string, fileName: string, contentType: string) {
  const ct = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!ALLOWED_UPLOAD_TYPES.has(ct)) bad("That file type isn't allowed.");
  if (/\.(exe|bat|cmd|sh|js|mjs|cjs|php|html|htm|svg)$/i.test(fileName)) bad("That file type isn't allowed.");
  if (!hasRealObjectStore()) bad("File uploads are not configured on this environment yet.");
  const safe = fileName.replace(/[^A-Za-z0-9._-]/g, "_").slice(-80);
  if (!safe || safe.includes("..")) bad("Invalid file name.");
  const key = `uploads/${purpose}/${ownerId}/${new Date().toISOString().slice(0, 10)}/${token(8)}-${safe}`;
  if (key.includes("..") || !key.startsWith(`uploads/${purpose}/${ownerId}/`)) bad("Invalid upload key.");
  const url = await getSignedUrl(
    client(),
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ContentType: ct,
      ContentLength: undefined,
    }),
    { expiresIn: 900 },
  );
  return { key, url, maxBytes: MAX_UPLOAD_BYTES, contentType: ct };
}

export function ownsUploadKey(key: string, ownerId: string): boolean {
  if (!key.startsWith("uploads/") || key.includes("..")) return false;
  return key.split("/")[2] === ownerId;
}
