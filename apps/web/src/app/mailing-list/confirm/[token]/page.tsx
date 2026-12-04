"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

export default function MailingListConfirm({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  // POST, not GET: link scanners in mail systems only do GETs, so they can't confirm or unsubscribe someone.
  useEffect(() => {
    api.mailingList
      .confirm(token)
      .then((r) => setState({ ok: true, text: `${r.email} is on the list. Thanks!` }))
      .catch((e: Error) => setState({ ok: false, text: e.message }));
  }, [token]);
  return (
    <div className="narrow">
      <div className="card">
        <div className="logo" style={{ color: "var(--black)" }}>INKJET<span>PRINT</span></div>
        <h1 style={{ fontSize: 22 }}>Confirm email updates</h1>
        <p className={state && !state.ok ? "err" : undefined}>{state?.text ?? "Confirming your double opt-in…"}</p>
        {state?.ok ? <p className="small muted">You&apos;re confirmed. You can unsubscribe from any marketing email in one tap.</p> : null}
        <Link className="btn" href="/">Back to INKJETPRINT</Link>
      </div>
    </div>
  );
}
