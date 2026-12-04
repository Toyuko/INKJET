"use client";
/** Signed-in customer view on the web: quotes, printers, rewards and gateways. Ordering and team chat live in the app. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONTACT, deriveStatus, STATUS_LABEL } from "@ijp/shared";
import { ApiError, api, authClient, setBusinessId } from "@/lib/api";
import { ago, aud, date, label } from "@/lib/format";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function Account() {
  const router = useRouter();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });

  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
  }, [me.data]);

  useEffect(() => {
    if (!me.isError) return;
    const status = me.error instanceof ApiError ? me.error.status : 0;
    if (status === 401 || status === 403) router.replace("/sign-in?next=/account");
  }, [me.isError, me.error, router]);

  const ready = !!me.data?.business?.approved;
  const canSeeMoney = !!me.data?.member && (me.data.member.role === "owner" || me.data.member.role === "purchaser" || me.data.member.role === "distributor" || me.data.member.role === "agent" || me.data.member.settings.pricePermission);

  const quotes = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: ready });
  const consoleList = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), enabled: ready });
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list(), enabled: ready });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get(), enabled: ready });

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            {me.data?.staff.isStaff && <Link href="/admin">Admin</Link>}
            <a className="hide-sm" href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>
            <button className="btn sm" onClick={async () => (await authClient.signOut(), router.replace("/"))}>Sign out</button>
          </nav>
        </div>
      </header>
      <div className="wrap" style={{ padding: "28px 20px 60px" }}>
        <Problem error={me.error} />
        {me.isLoading && <p className="muted">Loading your account…</p>}
        <div className="row between" style={{ alignItems: "flex-start", marginBottom: 8 }}>
          <div>
            <h1 style={{ marginTop: 0, marginBottom: 6 }}>{me.data?.business?.name ?? "Your account"}</h1>
            {me.data?.user && (
              <p className="small muted" style={{ margin: 0 }}>
                {me.data.user.name} · {me.data.user.email}
                {me.data.member && <> · <Pill value={me.data.member.role}>{label(me.data.member.role)}</Pill></>}
                {me.data.business?.abn && <> · ABN {me.data.business.abn}</>}
              </p>
            )}
          </div>
          <div className="row">
            <a className="btn sm" href="inkjetprint://home">Open the app</a>
          </div>
        </div>

        {me.data && !me.data.business && (
          <Card title="Add your business">
            <p>Open the INKJETPRINT app and add your business with its ABN. We approve new businesses within one business day.</p>
            <div className="row" style={{ marginTop: 12 }}>
              <a className="btn primary" href="inkjetprint://onboarding">Continue in the app</a>
            </div>
          </Card>
        )}
        {me.data?.business && !me.data.business.approved && (
          <div className="note">Thanks — we're checking your account. You'll get a notification when it's approved. Questions? {CONTACT.supportPhone}</div>
        )}

        {ready && (
          <div style={{ display: "grid", gap: 16 }}>
            <div className="note">
              Order ink, request quotes and manage your team in the INKJETPRINT app. This page shows your quotes, registered printers and loyalty progress.
            </div>

            <Card title="Quotes" right={<span className="small muted">Accept quotes in the app or from the Xero email.</span>}>
              <Table
                rows={quotes.data}
                empty="No quotes yet. Request one from the app shop."
                cols={[
                  { key: "no", label: "Request", render: (q) => <><b>{q.requestNo}</b>{q.xeroNumber && <div className="small muted">{q.xeroNumber}</div>}</> },
                  { key: "items", label: "Items", render: (q) => q.itemsLabel },
                  { key: "status", label: "Status", render: (q) => <Pill value={q.status} /> },
                  { key: "date", label: "Requested", render: (q) => date(q.createdAt) },
                  {
                    key: "total",
                    label: "Total inc GST",
                    num: true,
                    // API already nulls totals without price permission; UI still refuses to format when the member can't see money.
                    render: (q) => (!canSeeMoney || q.totalCents == null ? <span className="muted">—</span> : aud(q.totalCents)),
                  },
                ]}
              />
            </Card>

            <Card title="Registered printers" right={<span className="small muted">Warranty and serials from your account</span>}>
              <Table
                rows={printers.data}
                empty="No printers registered yet. Add them in the app with the serial label photo."
                cols={[
                  { key: "m", label: "Model", render: (p) => <><b>{p.model}</b><div className="small muted mono">{p.serial}</div></> },
                  { key: "site", label: "Site / line", render: (p) => [p.site, p.line].filter(Boolean).join(" / ") || "—" },
                  { key: "w", label: "Warranty ends", render: (p) => (p.warrantyEndsOn ? date(p.warrantyEndsOn) : "—") },
                  { key: "s", label: "Console", render: (p) => (p.consoleStatus ? <Pill value={p.consoleStatus} /> : <span className="muted">Not linked</span>) },
                ]}
              />
            </Card>

            <Card title="Printer Console" right={<span className="small muted">Checked by phone, tablet, PC or Site Gateway</span>}>
              <Table
                rows={consoleList.data?.printers}
                empty="No printers saved in Console yet. Add them in the app or the desktop app."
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

            <Card title="Rewards" right={<span className="small muted">Loyalty and vouchers — amounts only for your account</span>}>
              {rewards.isLoading && <p className="muted">Loading…</p>}
              {rewards.data && (
                <div style={{ display: "grid", gap: 12 }}>
                  <p style={{ margin: 0 }}>
                    <b>{rewards.data.loyalty.label}</b>
                    <span className="muted"> — {rewards.data.loyalty.into} of {rewards.data.loyalty.threshold} toward the next reward ({rewards.data.loyalty.remaining} to go).</span>
                  </p>
                  {canSeeMoney && rewards.data.creditCents > 0 && (
                    <p className="small" style={{ margin: 0 }}>Account credit: {aud(rewards.data.creditCents)}</p>
                  )}
                  {rewards.data.vouchers.length > 0 ? (
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {rewards.data.vouchers.map((v) => (
                        <li key={v.id}>{v.label}{v.expiresAt ? ` · expires ${date(v.expiresAt)}` : ""}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="small muted" style={{ margin: 0 }}>No vouchers yet.</p>
                  )}
                  {rewards.data.referral?.url && (
                    <p className="small muted" style={{ margin: 0 }}>
                      Your referral link: <a href={rewards.data.referral.url}>{rewards.data.referral.code}</a>
                      {rewards.data.referral.signups > 0 ? ` · ${rewards.data.referral.signups} signup${rewards.data.referral.signups === 1 ? "" : "s"}` : ""}
                    </p>
                  )}
                </div>
              )}
              <Problem error={rewards.error} />
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
