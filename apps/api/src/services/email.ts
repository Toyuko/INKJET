import nodemailer from "nodemailer";
import { env } from "../env";

const transport = nodemailer.createTransport(env.SMTP_URL);

/** All email goes from an @inkjetprint.com.au address (SPF, DKIM and DMARC set on the domain). */
export async function sendEmail(m: { to: string; subject: string; text: string; html?: string; attachments?: { filename: string; content: Buffer }[] }) {
  await transport.sendMail({
    from: env.EMAIL_FROM,
    to: m.to,
    subject: m.subject,
    text: `${m.text}\n\n—\nINKJETPRINT Pty Ltd · Lane Cove West NSW · 0402 028 140 · inkjetprint.com.au`,
    html: m.html,
    attachments: m.attachments,
  });
}
