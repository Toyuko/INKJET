"use client";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Field, Problem } from "@/components/ui";

export function EnquiryForm({ code, products }: { code: string; products: string[] }) {
  const [f, setF] = useState({ name: "", businessName: "", email: "", phone: "", product: "", message: "", privacyConsent: false, marketing: false, website: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  // "Ask about this" buttons pre-fill the product.
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const p = (e.target as HTMLElement | null)?.closest?.("[data-product]")?.getAttribute("data-product");
      if (p) setF((x) => ({ ...x, product: p }));
    };
    document.addEventListener("click", on);
    return () => document.removeEventListener("click", on);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.privacyConsent) return setError(new Error("Tick the box to agree to the privacy policy."));
    setBusy(true);
    setError(null);
    try {
      const r = await api.websiteKit.enquire(code, { ...f, privacyConsent: true, phone: f.phone || undefined, product: f.product || undefined, message: f.message || undefined, website: f.website || undefined });
      setDone(r.ref);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <div className="note">Thanks — we've got it (ref {done}). Your enquiry is attributed to this agent&rsquo;s showcase. We&rsquo;ll be in touch within one business day. Urgent? Call 0402 028 140.</div>;
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
      <div className="grid2">
        <Field label="Your name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Business"><input required value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} /></Field>
        <Field label="Email"><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Phone"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      </div>
      <Field label="Product">
        <select value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })}>
          <option value="">Not sure yet</option>
          {products.map((p) => <option key={p}>{p}</option>)}
        </select>
      </Field>
      <Field label="What do you need to print on, and how fast is the line?"><textarea value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
      <label className="check"><input type="checkbox" checked={f.privacyConsent} onChange={(e) => setF({ ...f, privacyConsent: e.target.checked })} /> I agree to the <a href="/privacy" target="_blank" rel="noreferrer">privacy summary</a> (<a href="https://inkjetprint.com.au/privacy" target="_blank" rel="noreferrer">company site</a>) and to my enquiry being shared with the agent.</label>
      <label className="check"><input type="checkbox" checked={f.marketing} onChange={(e) => setF({ ...f, marketing: e.target.checked })} /> Email me INKJETPRINT news and special offers (optional).</label>
      <Problem error={error} />
      <button className="btn primary" disabled={busy}>{busy ? "Sending…" : "Send enquiry"}</button>
    </form>
  );
}
