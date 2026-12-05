/**
 * S3-compatible storage.
 * - Local: MinIO via S3_ENDPOINT
 * - Zero-cost staging: Cloudflare R2 (S3 API) — set S3_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
 * Private objects always use short-lived signed URLs. Optional R2_PUBLIC_BASE_URL for approved public catalogue assets only.
 */
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../env";
import { token } from "./util";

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
  if (env.R2_PUBLIC_BASE_URL) {
    return `${env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key.replace(/^\//, "")}`;
  }
  if (key.startsWith("/catalogue/") || key.startsWith("catalogue/")) {
    return `${env.WEB_URL.replace(/\/$/, "")}/${key.replace(/^\//, "")}`;
  }
  // R2 not enabled yet — avoid bogus *.amazonaws.com signatures with placeholder credentials.
  if (!hasRealObjectStore()) return null;
  return signedGet(key, { seconds: 60 * 60 * 24 });
}

export type UploadPurpose = "po" | "rfq" | "ticket" | "video" | "trade_in" | "trial" | "registration" | "chat" | "lead" | "admin";

/** Direct-to-storage upload: the phone PUTs the file to this URL. Large videos use the video host's resumable upload instead. */
export async function presignUpload(purpose: UploadPurpose, ownerId: string, fileName: string, contentType: string) {
  const safe = fileName.replace(/[^A-Za-z0-9._-]/g, "_").slice(-80);
  const key = `uploads/${purpose}/${ownerId}/${new Date().toISOString().slice(0, 10)}/${token(8)}-${safe}`;
  const url = await getSignedUrl(client(), new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, ContentType: contentType }), { expiresIn: 900 });
  return { key, url };
}

export function ownsUploadKey(key: string, ownerId: string): boolean {
  return key.startsWith("uploads/") && key.split("/")[2] === ownerId;
}
