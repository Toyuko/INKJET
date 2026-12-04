"use client";
/** Signed-in customer view on the web: quotes, printers and gateways. Ordering and team chat live in the app. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONTACT, deriveStatus, STATUS_LABEL } from "@ijp/shared";
import { api, authClient, setBusinessId } from "@/lib/api";
import { ago, aud, date, label } from "@/lib/format";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function Account() {
  const router = useRouter();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
  }, [me.data]);
  const ready = !!me.data?.business?.approved;
  const quotes = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: ready });
  const consoleList = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), enabled: ready });

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            {me.data?.staff.isStaff && <Link href="/admin">Admin</Link>}
            <button className="btn sm" onClick={async () => (await authClient.signOut(), router.replace("/"))}>Sign out</button>
          </nav>
        </div>
      </header>
      <div className="wrap" style={{ padding: "28px 20px 60px" }}>
        <Problem error={me.error} />
        <h1 style={{ marginTop: 0 }}>{me.data?.business?.name ?? "Your account"}</h1>
        {me.data && !me.data.business && (
          <Card title="Add your business">
            <p>Open the INKJETPRINT app and add your business with its ABN. We approve new businesses within one business day.</p>
          </Card>
        )}
        {me.data?.business && !me.data.business.approved && (
          <div className="note">Thanks — we're checking your account. You'll get a notification when it's approved. Questions? {CONTACT.supportPhone}</div>
        )}
        {ready && (
          <div style={{ display: "grid", gap: 16 }}>
            <Card title="Quotes" right={<span className="small muted">Accept quotes in the app or from the Xero email.</span>}>
              <Table
                rows={quotes.data}
                empty="No quotes yet."
                cols={[
                  { key: "no", label: "Request", render: (q) => <><b>{q.requestNo}</b>{q.xeroNumber && <div className="small muted">{q.xeroNumber}</div>}</> },
                  { key: "items", label: "Items", render: (q) => q.itemsLabel },
                  { key: "status", label: "Status", render: (q) => <Pill value={q.status} /> },
                  { key: "date", label: "Requested", render: (q) => date(q.createdAt) },
                  { key: "total", label: "Total inc GST", num: true, render: (q) => (q.totalCents == null ? <span className="muted">—</span> : aud(q.totalCents)) },
                ]}
              />
            </Card>
            <Card title="Printers" right={<span className="small muted">Checked by phone, tablet, PC or Site Gateway</span>}>
              <Table
                rows={consoleList.data?.printers}
                empty="No printers saved yet. Add them in the app or the desktop app."
                cols={[
                  { key: "n", label: "Printer", render: (p) => <><b>{p.name}</b><div className="small muted mono">{p.mac}</div></> },
                  { key: "site", label: "Site / line", render: (p) => [p.siteName, p.line].filter(Boolean).join(" / ") || "—" },
                  { key: "s", label: "Status", render: (p) => <Pill value={p.status === "idle" ? "in_progress" : p.status}>{STATUS_LABEL[p.lastSnapshot ? deriveStatus(p.lastSnapshot) : p.status]}</Pill> },
                  { key: "a", label: "Alarm", render: (p) => p.alarmText ?? "—" },
                  { key: "t", label: "Last checked", render: (p) => <>{ago(p.lastCheckedAt)}{p.checkedBy && <div className="small muted">by {label(p.checkedBy)}</div>}</> },
                ]}
              />
              {(consoleList.data?.gateways.length ?? 0) > 0 && (
                <p className="small muted">
                  Site Gateways: {consoleList.data!.gateways.map((g) => `${g.name} (${g.online ? "online" : `offline, last seen ${ago(g.lastSeenAt)}`})`).join(" · ")}
                </p>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
