"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CONTACT } from "@ijp/shared";

export function ContactForm({ product, topic }: { product?: string; topic?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState(
    [topic ? `Topic: ${topic}` : "", product ? `Product interest: ${product}` : ""].filter(Boolean).join("\n"),
  );
  const [sent, setSent] = useState(false);

  const mailto = useMemo(() => {
    const subject = encodeURIComponent(
      product ? `INKJETPRINT enquiry — ${product}` : topic ? `INKJETPRINT enquiry — ${topic}` : "INKJETPRINT enquiry",
    );
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\nCompany: ${company}\nPhone: ${phone}\n\n${message}`,
    );
    return `mailto:${CONTACT.salesEmail}?subject=${subject}&body=${body}`;
  }, [name, email, company, phone, message, product, topic]);

  function submit(e: FormEvent) {
    e.preventDefault();
    window.location.href = mailto;
    setSent(true);
  }

  return (
    <form className="card" onSubmit={submit} style={{ display: "grid", gap: 12 }}>
      <h2 style={{ margin: 0 }}>Send an enquiry</h2>
      <p className="small muted" style={{ margin: 0 }}>
        Opens your email app to {CONTACT.salesEmail}. For account pricing and Xero quotes, <a href="/sign-in">sign in</a> instead.
      </p>
      <label className="field">Name
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label className="field">Work email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="field">Company
        <input value={company} onChange={(e) => setCompany(e.target.value)} />
      </label>
      <label className="field">Phone
        <input value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
      <label className="field">Message
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} required />
      </label>
      <button className="btn primary" type="submit">Continue in email</button>
      {sent ? <p className="small muted">If your email app did not open, write to {CONTACT.salesEmail} or call {CONTACT.supportPhone}.</p> : null}
    </form>
  );
}
