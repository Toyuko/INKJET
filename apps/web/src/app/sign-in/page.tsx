"use client";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CONTACT } from "@ijp/shared";
import { authClient } from "@/lib/api";
import { Field, Problem } from "@/components/ui";

const RESEND_COOLDOWN_SEC = 60;

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "your inbox";
  const keep = user.length <= 2 ? "*" : `${user[0]}***${user[user.length - 1]}`;
  return `${keep}@${domain}`;
}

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
  const [needVerify, setNeedVerify] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function resendVerification() {
    if (cooldown > 0 || busy) return;
    setBusy(true);
    setResendMsg(null);
    setError(null);
    try {
      const callbackURL = `${window.location.origin}/verify-email`;
      const r = await authClient.sendVerificationEmail({ email: email.trim(), callbackURL });
      // Same success copy whether or not the address exists (enumeration-safe).
      if (r.error && /rate|too many|limit/i.test(r.error.message ?? "")) {
        setError("Please wait before requesting another email.");
      } else {
        setResendMsg("If that email can receive a link, we sent one. Check inbox and spam.");
        setCooldown(RESEND_COOLDOWN_SEC);
      }
    } catch {
      setResendMsg("If that email can receive a link, we sent one. Check inbox and spam.");
      setCooldown(RESEND_COOLDOWN_SEC);
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResendMsg(null);
    try {
      if (need2fa) {
        const r = await authClient.twoFactor.verifyTotp({ code: code.trim(), trustDevice: true });
        if (r.error) throw new Error(r.error.message ?? "That code didn't work.");
        router.replace(next);
        return;
      }
      const callbackURL = `${window.location.origin}/verify-email`;
      if (mode === "up") {
        const r = await authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL });
        if (r.error) throw new Error(r.error.message ?? "Couldn't create the account.");
        setSent(true);
        setCooldown(RESEND_COOLDOWN_SEC);
        return;
      }
      const r = await authClient.signIn.email({ email: email.trim(), password });
      if (r.error) {
        const msg = r.error.message ?? "Email or password is wrong.";
        if (r.error.status === 403 || /verif/i.test(msg)) {
          setNeedVerify(true);
          setError("Please verify your email before signing in.");
          return;
        }
        throw new Error(msg);
      }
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
        <h2 style={{ marginTop: 0 }}>Check your email</h2>
        <p>
          Account created. We sent a verification link{email ? ` toward ${maskEmail(email)}` : ""}. Open it to verify, then sign in and
          add your business with its ABN.
        </p>
        <p className="small muted">Check spam if you do not see it within a few minutes. Business approval is a separate step after email verification.</p>
        <Problem error={error} />
        {resendMsg && <p className="small">{resendMsg}</p>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <button type="button" className="btn primary" disabled={busy || cooldown > 0} onClick={() => void resendVerification()}>
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend verification email"}
          </button>
          <Link className="btn sm" href="/sign-in">
            Sign in
          </Link>
        </div>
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
            <input
              type="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              minLength={mode === "up" ? 10 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
        </>
      )}
      <Problem error={error} />
      {needVerify && (
        <div style={{ display: "grid", gap: 8 }}>
          <p className="small muted" style={{ margin: 0 }}>
            Need a new link? We will email one if that address can receive mail.
          </p>
          {resendMsg && <p className="small">{resendMsg}</p>}
          <button type="button" className="btn sm" disabled={busy || cooldown > 0 || !email.trim()} onClick={() => void resendVerification()}>
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend verification email"}
          </button>
        </div>
      )}
      <button className="btn primary" disabled={busy}>
        {busy ? "…" : need2fa ? "Verify" : mode === "in" ? "Sign in" : "Create account"}
      </button>
      {!need2fa && mode === "in" && (
        <p className="small" style={{ margin: 0 }}>
          <Link href="/forgot-password">Forgot your password?</Link>
        </p>
      )}
      {!need2fa && (
        <p className="small muted" style={{ margin: 0 }}>
          {mode === "in" ? (
            <>
              New here?{" "}
              <button type="button" className="btn sm" onClick={() => setMode("up")}>
                Create an account
              </button>
            </>
          ) : (
            <>
              Have an account?{" "}
              <button type="button" className="btn sm" onClick={() => setMode("in")}>
                Sign in
              </button>
            </>
          )}
        </p>
      )}
      <p className="small muted" style={{ margin: 0 }}>
        Trouble signing in? Call {CONTACT.supportPhone}.
      </p>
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
