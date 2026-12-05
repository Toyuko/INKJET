/**
 * Upload verified Prompt-17 catalogue + brand assets to R2 staging.
 * Safe to re-run: records each put; does not invent missing product images.
 *
 * Usage (repo root):
 *   node scripts/upload-catalogue-r2.mjs
 *   DRY_RUN=1 node scripts/upload-catalogue-r2.mjs
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const bucket = process.env.R2_BUCKET || "ijp-inkjetprint-staging-media";
const dryRun = process.env.DRY_RUN === "1" || process.argv.includes("--dry-run");
const map = JSON.parse(readFileSync(join(root, "apps/web/src/data/product-image-map.json"), "utf8"));
const brandDir = join(root, "apps/web/public/catalogue/brand");
const outDir = join(root, "infra/zero-cost");
const manifestPath = join(outDir, "r2-upload-manifest.json");

const CONTENT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

function contentType(file) {
  return CONTENT[extname(file).toLowerCase()] || "application/octet-stream";
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function q(s) {
  // Quote for cmd.exe when paths contain spaces.
  if (!/[\s"]/g.test(s)) return s;
  return `"${String(s).replace(/"/g, '\\"')}"`;
}

function wrangler(args) {
  // PowerShell/cmd on Windows: shell + single command line is reliable for npx.
  const line = ["npx", "wrangler", ...args.map(q)].join(" ");
  const r = spawnSync(line, {
    cwd: join(root, "apps/api"),
    encoding: "utf8",
    shell: true,
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024,
  });
  return { code: r.status ?? 1, out: `${r.stdout || ""}${r.stderr || ""}`, spawnError: r.error?.message };
}

/** @type {object[]} */
const entries = [];

function planFile(localAbs, key) {
  const original = relative(root, localAbs).replace(/\\/g, "/");
  if (!existsSync(localAbs)) {
    entries.push({
      original,
      key,
      contentType: contentType(localAbs),
      size: 0,
      sha256: "",
      result: "missing_local",
      verified: false,
      error: "local file not found",
    });
    return;
  }
  const st = statSync(localAbs);
  const buf = readFileSync(localAbs);
  const hash = sha256(buf);
  const ct = contentType(localAbs);
  if (!ct.startsWith("image/")) {
    entries.push({
      original,
      key,
      contentType: ct,
      size: st.size,
      sha256: hash,
      result: "rejected_type",
      verified: false,
      error: "not an image",
    });
    return;
  }
  if (dryRun) {
    entries.push({
      original,
      key,
      contentType: ct,
      size: st.size,
      sha256: hash,
      result: "dry_run",
      verified: false,
    });
    return;
  }

  const put = wrangler([
    "r2",
    "object",
    "put",
    `${bucket}/${key}`,
    `--file=${localAbs}`,
    `--content-type=${ct}`,
    "--remote",
  ]);
  const ok = put.code === 0 && /Upload complete/i.test(put.out);
  entries.push({
    original,
    key,
    contentType: ct,
    size: st.size,
    sha256: hash,
    result: ok ? "uploaded" : "failed",
    verified: ok,
    error: ok ? undefined : (put.spawnError || put.out || `exit ${put.code}`).slice(0, 500),
  });
}

for (const m of map.matched) {
  const rel = String(m.publicPath).replace(/^\//, "");
  planFile(join(root, "apps/web/public", rel), `catalogue/products/${basename(rel)}`);
}

if (existsSync(brandDir)) {
  for (const name of readdirSync(brandDir)) {
    if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(name)) continue;
    // Product duplicates parked under brand/ are not separate brand assets.
    if (/^ANSER-SPH-/i.test(name)) continue;
    planFile(join(brandDir, name), `catalogue/brand/${name}`);
  }
}

mkdirSync(outDir, { recursive: true });
const manifest = {
  bucket,
  generatedAt: new Date().toISOString(),
  dryRun,
  productMatched: map.matchedCount,
  productMissing: map.missingCount,
  uploadedOrPlanned: entries.length,
  ok: entries.filter((e) => e.result === "uploaded" || e.result === "dry_run").length,
  failed: entries.filter((e) => e.result === "failed" || e.result === "missing_local").length,
  entries,
};
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({ bucket, dryRun, ok: manifest.ok, failed: manifest.failed, manifestPath: relative(root, manifestPath) }, null, 2));
if (manifest.failed && !dryRun) process.exitCode = 1;
