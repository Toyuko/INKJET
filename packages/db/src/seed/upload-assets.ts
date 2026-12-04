/**
 * Upload the pack folders to S3-compatible storage with keys equal to their path inside the pack,
 * so the seeded image, brochure, video and download keys resolve straight away.
 *   PACK_DIR="…/ANSER New Application 2026" pnpm assets:upload
 * Folder 07 (staff only) is uploaded under the same key — access is enforced by the API, never by obscurity.
 */
import { createReadStream, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { S3Client, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import mime from "mime";

const PACK = process.env.PACK_DIR;
if (!PACK) throw new Error("Set PACK_DIR to the 'ANSER New Application 2026' folder");
const FOLDERS = ["03 Brand, Images and Gallery", "04 Videos", "05 Downloads - Customers and Agents", "06 Downloads - Agents Only", "07 INKJETPRINT Internal - Staff Only"];

const s3 = new S3Client({
  region: process.env.S3_REGION ?? "ap-southeast-2",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: Boolean(process.env.S3_ENDPOINT),
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
});
const Bucket = process.env.S3_BUCKET ?? "ijp-files";

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".") || name === "desktop.ini" || name.startsWith("._")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

async function exists(Key: string, size: number) {
  try {
    const h = await s3.send(new HeadObjectCommand({ Bucket, Key }));
    return h.ContentLength === size;
  } catch {
    return false;
  }
}

async function main() {
  let up = 0;
  let skip = 0;
  for (const f of FOLDERS) {
    const root = join(PACK!, f);
    for (const file of walk(root)) {
      const Key = relative(PACK!, file).split(sep).join("/");
      const size = statSync(file).size;
      if (await exists(Key, size)) {
        skip++;
        continue;
      }
      await s3.send(new PutObjectCommand({ Bucket, Key, Body: createReadStream(file), ContentLength: size, ContentType: mime.getType(file) ?? "application/octet-stream" }));
      up++;
      if (up % 25 === 0) console.log(`${up} uploaded…`);
    }
  }
  console.log(`Done: ${up} uploaded, ${skip} already there.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
