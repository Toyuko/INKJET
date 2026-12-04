"use client";
/** Website mailing list sign-up. Double opt-in: we email a confirm link. Consent box is unticked by default. */
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Problem } from "@/components/ui";

export function MailingListForm({ dark = false }: { dark?: boolean }) {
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
      const r = await api.mailingList.subscribe({ email, name: name || undefined, consent: true, source: "website" });
      setState(r.status);
    } catch (err) {
      setError(err);
      setState("idle");
    }
  }
  if (state === "check_email") return <div className="note" style={{ color: "var(--ink)" }}>Check your email and tap the link to confirm.</div>;
  if (state === "already_subscribed") return <div className="note" style={{ color: "var(--ink)" }}>You're already on the list. Thanks!</div>;
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 8, maxWidth: 520 }}>
      <div className="row">
        <input className="btn" style={{ flex: 1, minWidth: 160, cursor: "text", textAlign: "left" }} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="btn" style={{ flex: 2, minWidth: 200, cursor: "text", textAlign: "left" }} type="email" required placeholder="Work email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn primary" disabled={state === "busy"}>Subscribe</button>
      </div>
      <label className="check small" style={{ color: dark ? "#ccc" : "var(--grey)" }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Yes, email me INKJETPRINT news, special offers and product updates. Unsubscribe any time.
      </label>
      <Problem error={error} />
    </form>
  );
}
