"use client";
import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CONTACT } from "@ijp/shared";
import { authClient } from "@/lib/api";
import { Field, Problem } from "@/components/ui";

function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/account";
  const initialMode = params.get("mode") === "up" ? "up" : "in";
  const [mode, setMode] = useState<"in" | "up">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [need2fa, setNeed2fa] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (need2fa) {
        const r = await authClient.twoFactor.verifyTotp({ code: code.trim(), trustDevice: true });
        if (r.error) throw new Error(r.error.message ?? "That code didn't work.");
        router.replace(next);
        return;
      }
      if (mode === "up") {
        const r = await authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL: "/account" });
        if (r.error) throw new Error(r.error.message ?? "Couldn't create the account.");
        setSent(true);
        return;
      }
      const r = await authClient.signIn.email({ email: email.trim(), password });
      if (r.error) throw new Error(r.error.message ?? "Email or password is wrong.");
      if ((r.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        setNeed2fa(true);
        return;
      }
      router.replace(next);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <div className="card">
        <h2>Check your email</h2>
        <p>We sent a link to {email}. Open it to verify your email, then sign in and add your business with its ABN.</p>
      </div>
    );

  return (
    <form className="card" onSubmit={submit} style={{ display: "grid", gap: 12 }}>
      <h2 style={{ margin: 0 }}>{need2fa ? "Enter your code" : mode === "in" ? "Sign in" : "Create your account"}</h2>
      {need2fa ? (
        <Field label="6-digit code from your authenticator app">
          <input inputMode="numeric" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value)} required />
        </Field>
      ) : (
        <>
          {mode === "up" && (
            <Field label="Your name">
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
          )}
          <Field label="Work email">
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Password" hint={mode === "up" ? "At least 10 characters." : undefined}>
            <input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={mode === "up" ? 10 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
        </>
      )}
      <Problem error={error} />
      <button className="btn primary" disabled={busy}>{busy ? "…" : need2fa ? "Verify" : mode === "in" ? "Sign in" : "Create account"}</button>
      {!need2fa && (
        <p className="small muted" style={{ margin: 0 }}>
          {mode === "in" ? (
            <>New here? <button type="button" className="btn sm" onClick={() => setMode("up")}>Create an account</button></>
          ) : (
            <>Have an account? <button type="button" className="btn sm" onClick={() => setMode("in")}>Sign in</button></>
          )}
        </p>
      )}
      <p className="small muted" style={{ margin: 0 }}>Trouble signing in? Call {CONTACT.supportPhone}.</p>
    </form>
  );
}

export default function SignInPage() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--black)", padding: "48px 20px" }}>
      <div style={{ maxWidth: 420, margin: "0 auto" }}>
        <Link href="/" className="logo" style={{ display: "block", marginBottom: 18 }}>
          INKJET<span>PRINT</span>
        </Link>
        <Suspense>
          <SignInForm />
        </Suspense>
      </div>
    </div>
  );
}
