"use client";
/** One support ticket on the web account portal. */
import Link from "next/link";
import { use, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, setBusinessId } from "@/lib/api";
import { date } from "@/lib/format";
import { Card, Pill, Problem } from "@/components/ui";

export default function SupportTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
  }, [me.data]);
  const ticket = useQuery({
    queryKey: ["support-ticket", id],
    queryFn: () => api.support.get(id) as Promise<{
      ticketNo: string;
      status: string;
      problemType: string;
      urgency: string;
      description: string;
      errorCode: string | null;
      createdAt: string;
      returnInstructions: string[] | null;
    }>,
    enabled: Boolean(me.data?.business?.approved),
  });

  const t = ticket.data;

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/account" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            <Link href="/account/support">Support</Link>
          </nav>
        </div>
      </header>
      <div className="wrap" style={{ padding: "28px 20px 60px", maxWidth: 720 }}>
        <p className="small muted" style={{ marginTop: 0 }}>
          <Link href="/account/support">← Support</Link>
        </p>
        <Problem error={ticket.error} />
        {!t ? (
          <p className="muted">Loading…</p>
        ) : (
          <>
            <div className="row between" style={{ alignItems: "center", gap: 12 }}>
              <h1 style={{ margin: 0 }}>{t.ticketNo}</h1>
              <Pill value={t.status} />
            </div>
            <p className="muted">{t.problemType.replace(/_/g, " ")} · {t.urgency.replace(/_/g, " ")} · opened {date(t.createdAt)}</p>
            <Card title="What you reported">
              <p style={{ whiteSpace: "pre-wrap" }}>{t.description}</p>
              {t.errorCode ? <p className="small muted">Error / light: {t.errorCode}</p> : null}
            </Card>
            {t.returnInstructions ? (
              <Card title="Return approved">
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {t.returnInstructions.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </Card>
            ) : null}
            <div className="note">
              Chat replies are in the INKJETPRINT phone app for now. We&apos;ll also email you when the status changes.
            </div>
          </>
        )}
      </div>
    </div>
  );
}
