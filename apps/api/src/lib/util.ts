import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { HTTPException } from "hono/http-exception";
import { sql } from "drizzle-orm";
import { db, t } from "../db";
import { env } from "../env";

/** URL-safe random token (gateway tokens, QR codes, invites, share links). */
export function token(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Short human code (no 0/O/1/I) for referral links and request numbers. */
export function shortCode(len = 7): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(len);
  return Array.from(b, (x) => abc[x % abc.length]).join("");
}

function dataKey(): Buffer {
  if (!env.DATA_KEY) throw new HTTPException(500, { message: "DATA_KEY is not configured" });
  const k = Buffer.from(env.DATA_KEY, "base64");
  if (k.length !== 32) throw new HTTPException(500, { message: "DATA_KEY must be 32 bytes (base64)" });
  return k;
}

/** AES-256-GCM for printer Wi-Fi passwords at rest. */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", dataKey(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(blob: string): string {
  const [iv, tag, enc] = blob.split(".").map((s) => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", dataKey(), iv!);
  d.setAuthTag(tag!);
  return Buffer.concat([d.update(enc!), d.final()]).toString("utf8");
}

/** Next sequential number like APP-000123 or TK-000045 (Postgres sequence created on first use). */
export async function nextNumber(prefix: "APP" | "TK"): Promise<string> {
  const seq = prefix === "APP" ? "quote_request_no_seq" : "ticket_no_seq";
  await db.execute(sql.raw(`create sequence if not exists ${seq} start 1001`));
  const res = await db.execute(sql.raw(`select nextval('${seq}') as n`));
  const n = Number((res.rows[0] as { n: string }).n);
  return `${prefix}-${String(n).padStart(6, "0")}`;
}

export async function audit(actorUserId: string | null, action: string, objectType: string, objectId: string | null, before?: unknown, after?: unknown) {
  await db.insert(t.auditLog).values({ actorUserId, action, objectType, objectId, before: before ?? null, after: after ?? null });
}

export function notFound(what = "Not found"): never {
  throw new HTTPException(404, { message: what });
}

/** 400 with a message the app shows as-is, and an optional machine code (e.g. "needs_test_print"). */
export function bad(message: string, code?: string): never {
  throw new HTTPException(400, { message, cause: code });
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await db.query.settings.findFirst({ where: (s, { eq }) => eq(s.key, key) });
  return (r?.value as T) ?? fallback;
}
