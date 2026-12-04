"use client";
/** Support tickets list on the web account portal (plan 10.2). */
import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONTACT } from "@ijp/shared";
import { api, setBusinessId } from "@/lib/api";
import { date } from "@/lib/format";
import { Card, Pill, Problem, Table } from "@/components/ui";

type Ticket = {
  id: string;
  ticketNo: string;
  status: string;
  problemType: string;
  urgency: string;
  description: string;
  createdAt: string;
};

export default function SupportListPage() {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
  }, [me.data]);
  const ready = Boolean(me.data?.business?.approved);
  const tickets = useQuery({ queryKey: ["support-tickets"], queryFn: () => api.support.list() as Promise<Ticket[]>, enabled: ready });

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/account" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            <Link href="/account">Account</Link>
            <Link href="/account/care-guide">Care guide</Link>
          </nav>
        </div>
      </header>
      <div className="wrap" style={{ padding: "28px 20px 60px" }}>
        <p className="small muted" style={{ marginTop: 0 }}>
          <Link href="/account">← Account</Link>
        </p>
        <div className="row between" style={{ alignItems: "flex-end", gap: 12, marginBottom: 16 }}>
          <div>
            <h1 style={{ margin: 0 }}>Support</h1>
            <p className="muted" style={{ margin: "6px 0 0" }}>Report a cartridge or printer problem. Call {CONTACT.supportPhone} if the line is stopped.</p>
          </div>
          {ready ? <Link className="btn primary" href="/account/support/new">New request</Link> : null}
        </div>
        <Problem error={me.error ?? tickets.error} />
        {!ready ? (
          <div className="note">Support tickets are available once your business account is approved.</div>
        ) : (
          <Card>
            <Table
              rows={tickets.data}
              empty="No support requests yet."
              onRow={(t) => {
                window.location.href = `/account/support/${t.id}`;
              }}
              cols={[
                { key: "no", label: "Ticket", render: (t) => <b>{t.ticketNo}</b> },
                { key: "type", label: "Type", render: (t) => t.problemType.replace(/_/g, " ") },
                { key: "urgency", label: "Urgency", render: (t) => <Pill value={t.urgency}>{t.urgency.replace(/_/g, " ")}</Pill> },
                { key: "status", label: "Status", render: (t) => <Pill value={t.status} /> },
                { key: "when", label: "Opened", render: (t) => date(t.createdAt) },
              ]}
            />
          </Card>
        )}
      </div>
    </div>
  );
}
