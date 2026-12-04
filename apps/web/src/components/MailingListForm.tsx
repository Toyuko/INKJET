"use client";
/**
 * Website mailing list sign-up (decision 54).
 * Double opt-in: we email a confirm link. Consent box is never pre-ticked.
 * Re-subscribe after unsubscribe also requires confirm once Agent 01's Spam Act fix lands.
 */
import { useState, type FormEvent } from "react";
import { MAILING_CONSENT } from "@ijp/shared";
import { api } from "@/lib/api";
import { Problem } from "@/components/ui";

export function MailingListForm({ dark = false, source = "website", agentCode }: { dark?: boolean; source?: "website" | "agent_site" | "event"; agentCode?: string }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "check_email" | "already_subscribed">("idle");
  const [error, setError] = useState<unknown>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!consent) return setError(new Error("Tick the box to say yes to emails."));
    setState("busy");
    setError(null);
    try {
      const r = await api.mailingList.subscribe({ email, name: name || undefined, consent: true, source, agentCode });
      setState(r.status);
    } catch (err) {
      setError(err);
      setState("idle");
    }
  }
  if (state === "check_email") {
    return (
      <div className="note" style={{ color: "var(--ink)" }}>
        <b>Check your email</b>
        <p style={{ margin: "6px 0 0" }}>Tap the confirm link we just sent. Until you confirm, you won&apos;t get marketing emails (Spam Act double opt-in). Order and support emails are separate.</p>
      </div>
    );
  }
  if (state === "already_subscribed") {
    return <div className="note" style={{ color: "var(--ink)" }}>You&apos;re already on the confirmed list. Thanks!</div>;
  }
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 8, maxWidth: 520 }}>
      <div className="row">
        <input className="btn" style={{ flex: 1, minWidth: 160, cursor: "text", textAlign: "left" }} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="btn" style={{ flex: 2, minWidth: 200, cursor: "text", textAlign: "left" }} type="email" required placeholder="Work email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn primary" disabled={state === "busy"}>Subscribe</button>
      </div>
      <label className="check small" style={{ color: dark ? "#ccc" : "var(--grey)" }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> {MAILING_CONSENT}
      </label>
      <p className="small muted" style={{ margin: 0, color: dark ? "#aaa" : undefined }}>
        We&apos;ll email a confirm link. No marketing until you tap it.
      </p>
      <Problem error={error} />
    </form>
  );
}
