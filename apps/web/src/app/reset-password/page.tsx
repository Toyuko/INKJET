"use client";
import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CONTACT } from "@ijp/shared";
import { authClient } from "@/lib/api";
import { Field, Problem } from "@/components/ui";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const linkError = params.get("error");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 10) return setError("Use at least 10 characters.");
    if (password !== confirm) return setError("Those passwords don't match.");
    setBusy(true);
    try {
      const r = await authClient.resetPassword({ newPassword: password, token });
      if (r.error) throw new Error(r.error.message ?? "That reset link didn't work. Ask for a new one.");
      setDone(true);
      setTimeout(() => router.replace("/sign-in"), 2500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <div className="card" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0 }}>Password updated</h2>
        <p style={{ margin: 0 }}>Sign in with your new password.</p>
        <Link className="btn primary" href="/sign-in">Sign in</Link>
      </div>
    );

  if (!token || linkError)
    return (
      <div className="card" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0 }}>This reset link isn&apos;t valid</h2>
        <p style={{ margin: 0 }}>The link may have expired or already been used. Ask for a new one.</p>
        <Link className="btn primary" href="/forgot-password">Send a new link</Link>
        <p className="small muted" style={{ margin: 0 }}>Trouble? Call {CONTACT.supportPhone}.</p>
      </div>
    );

  return (
    <form className="card" onSubmit={submit} style={{ display: "grid", gap: 12 }}>
      <h2 style={{ margin: 0 }}>Choose a new password</h2>
      <Field label="New password" hint="At least 10 characters.">
        <input type="password" autoComplete="new-password" minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
      </Field>
      <Field label="Confirm new password">
        <input type="password" autoComplete="new-password" minLength={10} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </Field>
      <Problem error={error} />
      <button className="btn primary" disabled={busy}>{busy ? "…" : "Update password"}</button>
      <p className="small muted" style={{ margin: 0 }}>
        <Link href="/sign-in">Back to sign in</Link>
      </p>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--black)", padding: "48px 20px" }}>
      <div style={{ maxWidth: 420, margin: "0 auto" }}>
        <Link href="/" className="logo" style={{ display: "block", marginBottom: 18 }}>
          INKJET<span>PRINT</span>
        </Link>
        <Suspense>
          <ResetForm />
        </Suspense>
      </div>
    </div>
  );
}
