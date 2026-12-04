"use client";
/** Signed-in customer view on the web: quotes, printers, care guide, support and mailing list. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CONTACT, deriveStatus, MAILING_CONSENT, STATUS_LABEL } from "@ijp/shared";
import { api, authClient, setBusinessId } from "@/lib/api";
import { ago, aud, date, label } from "@/lib/format";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function Account() {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
  }, [me.data]);
  const ready = !!me.data?.business?.approved;
  const careDue = Boolean(me.data?.member && !me.data.member.careGuideAckAt);
  const quotes = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: ready });
  const consoleList = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), enabled: ready });
  const mail = useQuery({ queryKey: ["mailing-list"], queryFn: () => api.mailingList.get(), enabled: Boolean(me.data?.user) });
  const setMail = useMutation({
    mutationFn: (subscribed: boolean) => api.mailingList.set(subscribed, "website"),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["mailing-list"] }),
  });

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            {ready && <Link href="/account/support">Support</Link>}
            {ready && <Link href="/account/care-guide">Care guide</Link>}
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
        {careDue ? (
          <div className="warn" style={{ marginBottom: 16 }}>
            <b>Read the Cartridge Care Guide</b>
            <p style={{ margin: "6px 0 10px" }}>Operators on the line need this before the first cartridge claim. No alcohol on the printhead — ANSER wiper cloths only.</p>
            <Link className="btn primary" href="/account/care-guide">Open care guide</Link>
          </div>
        ) : null}
        {ready && (
          <div style={{ display: "grid", gap: 16 }}>
            <Card
              title="Support"
              right={<Link className="btn sm primary" href="/account/support/new">New request</Link>}
            >
              <p className="muted" style={{ marginTop: 0 }}>
                Report a cartridge or printer problem, or open your tickets. Line stopped? Call {CONTACT.supportPhone}.
              </p>
              <div className="row" style={{ gap: 8 }}>
                <Link className="btn" href="/account/support">My tickets</Link>
                <Link className="btn" href="/account/care-guide">Care guide</Link>
              </div>
            </Card>
            <Card title="Offers and updates">
              <label className="check">
                <input
                  type="checkbox"
                  checked={mail.data?.subscribed ?? false}
                  disabled={setMail.isPending || mail.isLoading}
                  onChange={(e) => setMail.mutate(e.target.checked)}
                />
                {mail.data?.consentText ?? MAILING_CONSENT}
              </label>
              <p className="small muted" style={{ marginBottom: 0 }}>
                {mail.data?.pending
                  ? "Check your email and tap the confirm link before we send offers. Order and support emails always come through."
                  : "Signed-in users with a verified email are confirmed straight away. Website visitors always get a confirm email (double opt-in)."}
              </p>
              <Problem error={setMail.error} />
            </Card>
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
