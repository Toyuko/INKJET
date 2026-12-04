import { useState, type FormEvent } from "react";
import { CONTACT } from "@ijp/shared";
import { signIn, verifyTotp, WEB_URL } from "../lib/api";
import { Field, Problem } from "../components/ui";

export function SignIn({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = needCode ? await verifyTotp(code.trim()) : await signIn(email.trim(), password);
    setBusy(false);
    if (r.ok) return onDone();
    if ("twoFactor" in r) return setNeedCode(true);
    setError(r.error);
  }

  return (
    <div className="center">
      <form className="card signin" onSubmit={submit}>
        <div className="logo">
          INKJET<span>PRINT</span>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>Sign in with the same account you use on your phone.</p>
        <div style={{ display: "grid", gap: 12 }}>
          {!needCode ? (
            <>
              <Field label="Email">
                <input type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} required />
              </Field>
              <Field label="Password">
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </Field>
            </>
          ) : (
            <Field label="6-digit code from your authenticator app">
              <input inputMode="numeric" autoFocus maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required />
            </Field>
          )}
          <Problem error={error} />
          <button className="btn primary" disabled={busy}>
            {busy ? "Signing in…" : needCode ? "Verify" : "Sign in"}
          </button>
          <p className="small muted" style={{ margin: 0 }}>
            New to INKJETPRINT? Create your account on <a href={WEB_URL}>{WEB_URL.replace("https://", "")}</a> or in the phone app. Help: {CONTACT.supportPhone}
          </p>
        </div>
      </form>
    </div>
  );
}
