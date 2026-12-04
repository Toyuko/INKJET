/** S3-compatible storage (Sydney region). Every file is served through a short-lived signed link. */
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../env";
import { token } from "./util";

export const s3 = new S3Client({
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  forcePathStyle: Boolean(env.S3_ENDPOINT),
  credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
});

export async function signedGet(key: string, opts: { seconds?: number; downloadName?: string } = {}): Promise<string> {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ResponseContentDisposition: opts.downloadName ? `attachment; filename="${opts.downloadName.replace(/"/g, "")}"` : undefined,
    }),
    { expiresIn: opts.seconds ?? env.SIGNED_URL_SECONDS },
  );
}

/** Public images (catalogue, logos, banners) — long-lived signed URL so CDNs can cache. */
export async function imageUrl(key: string | null | undefined): Promise<string | null> {
  if (!key) return null;
  return signedGet(key, { seconds: 60 * 60 * 24 });
}

export type UploadPurpose = "po" | "rfq" | "ticket" | "video" | "trade_in" | "trial" | "registration" | "chat" | "lead" | "admin";

/** Direct-to-storage upload: the phone PUTs the file to this URL. Large videos use the video host's resumable upload instead. */
export async function presignUpload(purpose: UploadPurpose, ownerId: string, fileName: string, contentType: string) {
  const safe = fileName.replace(/[^A-Za-z0-9._-]/g, "_").slice(-80);
  const key = `uploads/${purpose}/${ownerId}/${new Date().toISOString().slice(0, 10)}/${token(8)}-${safe}`;
  const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, ContentType: contentType }), { expiresIn: 900 });
  return { key, url };
}

export function ownsUploadKey(key: string, ownerId: string): boolean {
  return key.startsWith("uploads/") && key.split("/")[2] === ownerId;
}
