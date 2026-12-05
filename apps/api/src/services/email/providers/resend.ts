import type { EmailMessage, EmailProvider, EmailSendResult } from "../types";

const ENDPOINT = "https://api.resend.com/emails";
const TIMEOUT_MS = 12_000;

/**
 * Resend HTTPS transactional API (Workers-safe).
 * Free tier (checked Dec 2026): 3,000/mo, 100/day UTC; no paid overage on Free.
 */
export function createResendProvider(opts: { apiKey: string; from: string }): EmailProvider {
  return {
    name: "resend",
    async send(message: EmailMessage): Promise<EmailSendResult> {
      if (!opts.apiKey) {
        return { ok: false, provider: "resend", error: "RESEND_API_KEY missing" };
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const body: Record<string, unknown> = {
          from: opts.from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
        };
        if (message.html) body.html = message.html;
        // Attachments supported by Resend; skip on Workers if Buffer not transferable as expected.
        if (message.attachments?.length) {
          body.attachments = message.attachments.map((a) => ({
            filename: a.filename,
            content: Buffer.from(a.content).toString("base64"),
          }));
        }
        const res = await fetch(ENDPOINT, {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${opts.apiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        });
        const raw = await res.text();
        let parsed: { id?: string; message?: string; name?: string } = {};
        try {
          parsed = JSON.parse(raw) as typeof parsed;
        } catch {
          /* non-JSON error body */
        }
        if (!res.ok) {
          // Do not echo recipient or body; surface provider error class only.
          const err = parsed.message || parsed.name || `HTTP ${res.status}`;
          return { ok: false, provider: "resend", error: err };
        }
        return { ok: true, provider: "resend", id: parsed.id };
      } catch (e) {
        const name = e instanceof Error ? e.name : "Error";
        return { ok: false, provider: "resend", error: name === "AbortError" ? "timeout" : "network_error" };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
