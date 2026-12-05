import { env } from "../env";

/**
 * Email delivery.
 * - Local/Node: nodemailer via SMTP_URL (Mailpit/SMTP).
 * - Cloudflare Workers: SMTP/nodemailer is unavailable — log and no-op (verification emails BLOCKED until HTTP provider).
 */
export async function sendEmail(m: { to: string; subject: string; text: string; html?: string; attachments?: { filename: string; content: Buffer }[] }) {
  const onWorkers = (process.env.QUEUE_BACKEND ?? "").toLowerCase().includes("cloudflare") || Boolean((globalThis as { WebSocketPair?: unknown }).WebSocketPair && !(process as { versions?: { node?: string } }).versions?.node);

  if (onWorkers || !env.SMTP_URL || /localhost|127\.0\.0\.1/i.test(env.SMTP_URL)) {
    console.warn(
      `[email] BLOCKED (no Workers SMTP): to=${m.to} subject=${JSON.stringify(m.subject)}. Configure a free HTTP email provider (e.g. Resend) before claiming email verification.`,
    );
    return;
  }

  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport(env.SMTP_URL);
  await transport.sendMail({
    from: env.EMAIL_FROM,
    to: m.to,
    subject: m.subject,
    text: `${m.text}\n\n—\nINKJETPRINT Pty Ltd · Lane Cove West NSW · 0402 028 140 · inkjetprint.com.au`,
    html: m.html,
    attachments: m.attachments,
  });
}
