"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

export default function MailingListUnsubscribe({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  // POST, not GET: link scanners in mail systems only do GETs, so they can't confirm or unsubscribe someone.
  useEffect(() => {
    api.mailingList
      .unsubscribe(token)
      .then((r) => setState({ ok: true, text: "unsubscribe" === "confirm" ? `${r.email} is on the list. Thanks!` : `${r.email} won't get any more marketing emails. Order and account emails still come through.` }))
      .catch((e: Error) => setState({ ok: false, text: e.message }));
  }, [token]);
  return (
    <div className="narrow">
      <div className="card">
        <div className="logo" style={{ color: "var(--black)" }}>INKJET<span>PRINT</span></div>
        <h1 style={{ fontSize: 22 }}>{"unsubscribe" === "confirm" ? "Email updates" : "Unsubscribe"}</h1>
        <p className={state && !state.ok ? "err" : undefined}>{state?.text ?? "One moment…"}</p>
        <Link className="btn" href="/">INKJETPRINT app</Link>
      </div>
    </div>
  );
}
