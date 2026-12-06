"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CONTACT } from "@ijp/shared";
import { authClient } from "@/lib/api";
import { Field, Problem } from "@/components/ui";

const COOLDOWN_SEC = 60;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || cooldown > 0) return;
    setBusy(true);
    setError(null);
    try {
      const r = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: `${window.location.origin}/reset-password` });
      if (r.error && /rate|too many|limit/i.test(r.error.message ?? "")) {
        setError("Please wait a minute before asking for another email.");
      } else {
        // Same message whether or not the address has an account (enumeration-safe).
        setSent(true);
        setCooldown(COOLDOWN_SEC);
      }
    } catch {
      setSent(true);
      setCooldown(COOLDOWN_SEC);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--black)", padding: "48px 20px" }}>
      <div style={{ maxWidth: 420, margin: "0 auto" }}>
        <Link href="/" className="logo" style={{ display: "block", marginBottom: 18 }}>
          INKJET<span>PRINT</span>
        </Link>
        <form className="card" onSubmit={submit} style={{ display: "grid", gap: 12 }}>
          <h2 style={{ margin: 0 }}>Forgot your password?</h2>
          {sent ? (
            <>
              <p style={{ margin: 0 }}>If that email has an INKJETPRINT account, we&apos;ve sent a link to choose a new password. It can take a few minutes — check spam too.</p>
              <button className="btn" disabled={busy || cooldown > 0}>{cooldown > 0 ? `Send again in ${cooldown}s` : "Send the link again"}</button>
            </>
          ) : (
            <>
              <p className="muted" style={{ margin: 0 }}>Enter the email you sign in with and we&apos;ll send you a reset link.</p>
              <Field label="Work email">
                <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
              </Field>
              <Problem error={error} />
              <button className="btn primary" disabled={busy || !email.trim()}>{busy ? "…" : "Send reset link"}</button>
            </>
          )}
          <p className="small muted" style={{ margin: 0 }}>
            <Link href="/sign-in">Back to sign in</Link> · Trouble? Call {CONTACT.supportPhone}.
          </p>
        </form>
      </div>
    </div>
  );
}
