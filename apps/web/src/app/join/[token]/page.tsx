"use client";
/** Team invite fallback (the app opens /join/<token> itself when installed). */
import { use, useState } from "react";
import Link from "next/link";
import { api, authClient } from "@/lib/api";
import { Problem } from "@/components/ui";

export default function Join({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const session = authClient.useSession();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<unknown>(null);

  return (
    <div style={{ minHeight: "100vh", background: "var(--soft)", padding: "48px 20px" }}>
      <div className="card" style={{ maxWidth: 460, margin: "0 auto" }}>
        <Link href="/" className="logo" style={{ color: "var(--black)" }}>INKJET<span>PRINT</span></Link>
        <h1 style={{ fontSize: 22 }}>You've been invited to join your team</h1>
        {done ? (
          <>
            <p>You're in. Get the app on your phone to see printers, requests and team chat.</p>
            <Link className="btn primary" href="/account">Go to your account</Link>
          </>
        ) : session.data ? (
          <>
            <p>Signed in as {session.data.user.email}.</p>
            <button
              className="btn primary"
              onClick={async () => {
                try {
                  await api.onboarding.join(token);
                  setDone(true);
                } catch (e) {
                  setError(e);
                }
              }}
            >
              Join the team
            </button>
          </>
        ) : (
          <>
            <p>Open this link on your phone with the INKJETPRINT app installed, or sign in here first.</p>
            <div className="row">
              <a className="btn primary" href={`inkjetprint://join/${token}`}>Open in the app</a>
              <Link className="btn" href={`/sign-in?next=/join/${token}`}>Sign in here</Link>
            </div>
          </>
        )}
        <Problem error={error} />
      </div>
    </div>
  );
}
