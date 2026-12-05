import type { EmailMessage, EmailProvider, EmailSendResult } from "../types";

/** Local/Node Mailpit or real SMTP via nodemailer (never used on Workers). */
export function createSmtpProvider(opts: { smtpUrl: string; from: string }): EmailProvider {
  return {
    name: "smtp",
    async send(message: EmailMessage): Promise<EmailSendResult> {
      if (!opts.smtpUrl) return { ok: false, provider: "smtp", error: "SMTP_URL missing" };
      const nodemailer = await import("nodemailer");
      const transport = nodemailer.createTransport(opts.smtpUrl);
      const info = await transport.sendMail({
        from: opts.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
        attachments: message.attachments,
      });
      return { ok: true, provider: "smtp", id: typeof info.messageId === "string" ? info.messageId : undefined };
    },
  };
}
