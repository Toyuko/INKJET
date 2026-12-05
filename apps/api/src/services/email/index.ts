import { env } from "../../env";
import { hit } from "../../lib/queue";
import { createResendProvider } from "./providers/resend";
import { createSmtpProvider } from "./providers/smtp";
import type { EmailMessage, EmailSendResult } from "./types";

export type { EmailMessage, EmailSendResult } from "./types";
export { verifyAccountEmail, resetPasswordEmail } from "./templates/verify-account";

function isWorkersRuntime(): boolean {
  const q = (process.env.QUEUE_BACKEND ?? env.QUEUE_BACKEND ?? "").toLowerCase();
  if (q.includes("cloudflare") || q === "cf-queues") return true;
  return Boolean((globalThis as { WebSocketPair?: unknown }).WebSocketPair && !(process as { versions?: { node?: string } }).versions?.node);
}

function resolveProvider() {
  const explicit = (process.env.EMAIL_PROVIDER || env.EMAIL_PROVIDER || "").toLowerCase();
  const from = process.env.EMAIL_FROM || env.EMAIL_FROM;
  const resendKey = process.env.RESEND_API_KEY || env.RESEND_API_KEY;
  if (explicit === "none") return null;
  if (explicit === "resend" || (isWorkersRuntime() && Boolean(resendKey))) {
    return createResendProvider({ apiKey: resendKey, from });
  }
  if (explicit === "smtp" || (!isWorkersRuntime() && env.SMTP_URL)) {
    return createSmtpProvider({ smtpUrl: env.SMTP_URL, from });
  }
  if (resendKey) {
    return createResendProvider({ apiKey: resendKey, from });
  }
  return null;
}

/**
 * Unified send. Local → SMTP/Mailpit; Workers → Resend HTTP.
 * Never logs message body, recipient address, or verification URLs/tokens.
 */
export async function sendEmail(message: EmailMessage): Promise<EmailSendResult> {
  const kind = message.subject.slice(0, 48);
  const provider = resolveProvider();
  if (!provider) {
    console.warn(`[email] BLOCKED provider_unavailable kind=${JSON.stringify(kind)}`);
    return { ok: false, provider: "none", error: "provider_unavailable" };
  }

  const bucketKey = `email:${simpleHash(message.to.toLowerCase())}`;
  if (!(await hit(bucketKey, 8, 3600))) {
    console.warn(`[email] rate_limited kind=${JSON.stringify(kind)} provider=${provider.name}`);
    return { ok: false, provider: provider.name, error: "rate_limited" };
  }

  const result = await provider.send({
    ...message,
    text: ensureFooter(message.text),
  });
  if (result.ok) {
    console.info(`[email] sent provider=${result.provider} kind=${JSON.stringify(kind)} id=${result.id ?? "n/a"}`);
  } else {
    console.warn(`[email] failed provider=${result.provider} kind=${JSON.stringify(kind)} error=${result.error ?? "unknown"}`);
  }
  return result;
}

function ensureFooter(text: string): string {
  if (/INKJETPRINT Pty Ltd/i.test(text)) return text;
  return `${text}\n\n—\nINKJETPRINT Pty Ltd · Lane Cove West NSW · 0402 028 140 · inkjetprint.com.au`;
}

function simpleHash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}
